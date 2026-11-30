import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";

describe("VoltVault Platform", () => {
  const INITIAL_ETH_USD = 3000n * 10n ** 8n;
  const SERIAL_1 = ethers.keccak256(ethers.toUtf8Bytes("SN-MBP16-0001"));
  const SERIAL_2 = ethers.keccak256(ethers.toUtf8Bytes("SN-A7RV-0002"));
  const SERIAL_3 = ethers.keccak256(ethers.toUtf8Bytes("SN-AVP-0003"));
  const URI = "ipfs://bafkdevice0001metadata";

  async function deployFixture() {
    const [admin, lessor, renter, inspector, outsider] = await ethers.getSigners();

    const feed = await ethers.deployContract("MockEthUsdFeed", [INITIAL_ETH_USD, admin.address]);
    const vusd = await ethers.deployContract("VaultUSD", [admin.address]);
    const passport = await ethers.deployContract("DevicePassport", [admin.address]);
    const escrow = await ethers.deployContract("VoltVaultEscrow", [
      await passport.getAddress(),
      await vusd.getAddress(),
      await feed.getAddress(),
      admin.address,
    ]);
    const dex = await ethers.deployContract("VoltSwapDEX", [await vusd.getAddress()]);

    const ESCROW_ROLE = await passport.ESCROW_ROLE();
    const INSPECTOR_ROLE = await passport.INSPECTOR_ROLE();
    const ARBITRATOR_ROLE = await escrow.ARBITRATOR_ROLE();

    await passport.grantRole(ESCROW_ROLE, await escrow.getAddress());
    await passport.grantRole(INSPECTOR_ROLE, inspector.address);
    await escrow.grantRole(INSPECTOR_ROLE, inspector.address);
    await escrow.grantRole(ARBITRATOR_ROLE, inspector.address);

    await vusd.mint(renter.address, ethers.parseEther("50000"));
    await vusd.mint(admin.address, ethers.parseEther("100000"));
    await vusd.connect(renter).approve(await escrow.getAddress(), ethers.MaxUint256);

    return { admin, lessor, renter, inspector, outsider, feed, vusd, passport, escrow, dex };
  }

  it("enforces roles on verification, arbitration, and admin actions", async () => {
    const { lessor, renter, inspector, outsider, passport, escrow } = await deployFixture();
    await passport.connect(lessor).registerDevice(SERIAL_1, "Laptop", URI);

    await expect(passport.connect(outsider).verifyDevice(0, "cid-ok")).to.be.reverted;
    await expect(passport.connect(lessor).verifyDevice(0, "cid-ok")).to.be.reverted;
    await passport.connect(inspector).verifyDevice(0, "cid-ok");
    expect(await passport.isVerified(0)).to.equal(true);

    await expect(escrow.connect(renter).setFees(100, 100)).to.be.reverted;
    await expect(escrow.connect(inspector).setFees(100, 100)).to.be.reverted;
  });

  it("rejects duplicate serial hashes and allows rejecting devices", async () => {
    const { lessor, inspector, passport } = await deployFixture();
    await passport.connect(lessor).registerDevice(SERIAL_1, "Laptop", URI);
    await expect(passport.connect(lessor).registerDevice(SERIAL_1, "Laptop", URI)).to.be.revertedWithCustomError(
      passport,
      "SerialAlreadyRegistered"
    );

    await passport.connect(inspector).rejectDevice(0, "cid-bad");
    const meta = await passport.getDevice(0);
    expect(meta.status).to.equal(2n);
  });

  it("completes full VUSD rental with lock, ERC-4907 user, fee split, and pull-payment", async () => {
    const { lessor, renter, inspector, vusd, passport, escrow } = await deployFixture();
    await passport.connect(lessor).registerDevice(SERIAL_1, "Laptop", URI);
    await passport.connect(inspector).verifyDevice(0, "cid-qa");
    await passport.connect(lessor).setApprovalForAll(await escrow.getAddress(), true);

    await escrow.connect(lessor).createListing(
      0,
      3,
      ethers.parseEther("40"),
      ethers.parseEther("1000"),
      ethers.parseEther("80"),
      ethers.parseEther("2500"),
      1,
      30
    );

    await escrow.connect(renter).startRental(0, 5, false);
    expect(await passport.locked(0)).to.equal(true);
    await expect(passport.connect(lessor).transferFrom(lessor.address, renter.address, 0)).to.be.revertedWithCustomError(
      passport,
      "DeviceLocked"
    );

    await escrow.connect(lessor).confirmHandover(1, "cid-handover");
    expect(await passport.userOf(0)).to.equal(renter.address);

    await escrow.connect(renter).requestReturn(1, "cid-return");
    await escrow.connect(lessor).completeReturn(1);

    expect(await passport.locked(0)).to.equal(false);
    expect(await passport.userOf(0)).to.equal(ethers.ZeroAddress);

    const vusdAddr = await vusd.getAddress();
    expect(await escrow.claimable(lessor.address, vusdAddr)).to.equal(ethers.parseEther("190"));
    expect(await escrow.claimable(renter.address, vusdAddr)).to.equal(ethers.parseEther("1000"));
    expect(await escrow.treasuryFees(vusdAddr)).to.equal(ethers.parseEther("10"));

    await expect(() => escrow.connect(lessor).withdraw(vusdAddr)).to.changeTokenBalance(
      vusd,
      lessor,
      ethers.parseEther("190")
    );
    await expect(() => escrow.connect(renter).withdraw(vusdAddr)).to.changeTokenBalance(
      vusd,
      renter,
      ethers.parseEther("1000")
    );
  });

  it("supports ETH rental via Chainlink oracle and refunds excess ETH", async () => {
    const { lessor, renter, inspector, passport, escrow } = await deployFixture();
    await passport.connect(lessor).registerDevice(SERIAL_2, "Camera", URI);
    await passport.connect(inspector).verifyDevice(0, "cid-qa");
    await passport.connect(lessor).setApprovalForAll(await escrow.getAddress(), true);

    await escrow.connect(lessor).createListing(
      0,
      1,
      ethers.parseEther("60"),
      ethers.parseEther("1500"),
      ethers.parseEther("100"),
      0,
      1,
      14
    );

    const requiredEth = await escrow.usdToEth(ethers.parseEther("1620"));
    expect(requiredEth).to.equal(ethers.parseEther("0.54"));

    await expect(
      escrow.connect(renter).startRental(0, 2, true, { value: ethers.parseEther("1") })
    ).to.changeEtherBalances([renter, escrow], [-requiredEth, requiredEth]);
  });

  it("applies late fee penalty from security deposit on overdue return", async () => {
    const { lessor, renter, inspector, vusd, passport, escrow } = await deployFixture();
    await passport.connect(lessor).registerDevice(SERIAL_1, "Laptop", URI);
    await passport.connect(inspector).verifyDevice(0, "cid-qa");
    await passport.connect(lessor).setApprovalForAll(await escrow.getAddress(), true);

    await escrow.connect(lessor).createListing(
      0,
      1,
      ethers.parseEther("50"),
      ethers.parseEther("500"),
      ethers.parseEther("100"),
      0,
      1,
      10
    );

    await escrow.connect(renter).startRental(0, 2, false);
    await escrow.connect(lessor).confirmHandover(1, "cid-hand");
    await time.increase(3 * 24 * 60 * 60 + 3600);
    await escrow.connect(renter).requestReturn(1, "cid-ret");
    await escrow.connect(lessor).completeReturn(1);

    const vusdAddr = await vusd.getAddress();
    expect(await escrow.claimable(lessor.address, vusdAddr)).to.equal(ethers.parseEther("295"));
    expect(await escrow.claimable(renter.address, vusdAddr)).to.equal(ethers.parseEther("300"));
  });

  it("allows cancelling pending rental before handover with 100% refund", async () => {
    const { lessor, renter, inspector, vusd, passport, escrow } = await deployFixture();
    await passport.connect(lessor).registerDevice(SERIAL_1, "Laptop", URI);
    await passport.connect(inspector).verifyDevice(0, "cid-qa");
    await passport.connect(lessor).setApprovalForAll(await escrow.getAddress(), true);

    await escrow.connect(lessor).createListing(
      0,
      1,
      ethers.parseEther("50"),
      ethers.parseEther("500"),
      ethers.parseEther("100"),
      0,
      1,
      10
    );

    await escrow.connect(renter).startRental(0, 2, false);
    await escrow.connect(renter).cancelPendingRental(1);
    expect(await passport.locked(0)).to.equal(false);
    expect(await escrow.claimable(renter.address, await vusd.getAddress())).to.equal(ethers.parseEther("600"));
  });

  it("completes consignment buyout, transfers ownership, and credits 97.5% to seller", async () => {
    const { lessor, renter, inspector, vusd, passport, escrow } = await deployFixture();
    await passport.connect(lessor).registerDevice(SERIAL_3, "XR", URI);
    await passport.connect(inspector).verifyDevice(0, "cid-qa");
    await passport.connect(lessor).setApprovalForAll(await escrow.getAddress(), true);

    await escrow.connect(lessor).createListing(0, 2, 0, 0, 0, ethers.parseEther("2000"), 0, 0);
    await escrow.connect(renter).buyConsignment(0, false);
    await escrow.connect(renter).confirmConsignmentDelivery(1);

    expect(await passport.ownerOf(0)).to.equal(renter.address);
    expect(await passport.locked(0)).to.equal(false);
    const vusdAddr = await vusd.getAddress();
    expect(await escrow.claimable(lessor.address, vusdAddr)).to.equal(ethers.parseEther("1950"));
    expect(await escrow.treasuryFees(vusdAddr)).to.equal(ethers.parseEther("50"));
  });

  it("resolves rental and consignment disputes via Arbitrator role", async () => {
    const { lessor, renter, inspector, vusd, passport, escrow } = await deployFixture();
    const vusdAddr = await vusd.getAddress();

    await passport.connect(lessor).registerDevice(SERIAL_1, "Laptop", URI);
    await passport.connect(inspector).verifyDevice(0, "cid-qa");
    await passport.connect(lessor).setApprovalForAll(await escrow.getAddress(), true);
    await escrow.connect(lessor).createListing(
      0,
      3,
      ethers.parseEther("100"),
      ethers.parseEther("1000"),
      ethers.parseEther("100"),
      ethers.parseEther("2000"),
      1,
      10
    );

    await escrow.connect(renter).startRental(0, 1, false);
    await escrow.connect(lessor).confirmHandover(1, "cid-hand");
    await escrow.connect(lessor).raiseDispute(0, 1, "cid-damage");
    await escrow.connect(renter).submitCounterEvidence(1, "cid-counter");
    await escrow.connect(inspector).resolveDispute(1, 3000);

    expect(await escrow.claimable(renter.address, vusdAddr)).to.equal(ethers.parseEther("300"));
    expect(await escrow.claimable(lessor.address, vusdAddr)).to.equal(ethers.parseEther("795"));
    expect(await escrow.disputesLost(renter.address)).to.equal(1n);
    expect(await passport.locked(0)).to.equal(false);

    await escrow.connect(renter).buyConsignment(0, false);
    await escrow.connect(renter).raiseDispute(1, 1, "cid-defect");
    await escrow.connect(inspector).resolveDispute(2, 10000);
    expect(await passport.ownerOf(0)).to.equal(lessor.address);
    expect(await escrow.claimable(renter.address, vusdAddr)).to.equal(ethers.parseEther("2300"));
  });

  it("blocks self-trading and unverified device listing", async () => {
    const { lessor, inspector, passport, escrow } = await deployFixture();
    await passport.connect(lessor).registerDevice(SERIAL_1, "Laptop", URI);
    await passport.connect(lessor).setApprovalForAll(await escrow.getAddress(), true);

    await expect(
      escrow.connect(lessor).createListing(0, 1, ethers.parseEther("10"), ethers.parseEther("100"), 0, 0, 1, 5)
    ).to.be.revertedWithCustomError(escrow, "DeviceNotVerified");

    await passport.connect(inspector).verifyDevice(0, "cid-qa");
    await escrow.connect(lessor).createListing(0, 1, ethers.parseEther("10"), ethers.parseEther("100"), 0, 0, 1, 5);
    await expect(escrow.connect(lessor).startRental(0, 1, false)).to.be.revertedWithCustomError(
      escrow,
      "SelfTradeForbidden"
    );
  });

  it("swaps ETH <-> VUSD on VoltSwapDEX", async () => {
    const { admin, renter, vusd, dex } = await deployFixture();
    await vusd.connect(admin).approve(await dex.getAddress(), ethers.MaxUint256);
    await dex.connect(admin).init(ethers.parseEther("30000"), { value: ethers.parseEther("10") });

    const quoteVusd = await dex.getEthToVusdQuote(ethers.parseEther("1"));
    expect(quoteVusd).to.be.gt(0n);

    await expect(dex.connect(renter).ethToVusd({ value: ethers.parseEther("1") })).to.changeTokenBalance(
      vusd,
      renter,
      quoteVusd
    );

    await vusd.connect(renter).approve(await dex.getAddress(), ethers.MaxUint256);
    const quoteEth = await dex.getVusdToEthQuote(ethers.parseEther("1000"));
    await expect(dex.connect(renter).vusdToEth(ethers.parseEther("1000"))).to.changeEtherBalance(renter, quoteEth);
  });
});
