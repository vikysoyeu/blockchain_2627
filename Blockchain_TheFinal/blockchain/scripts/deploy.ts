import fs from "node:fs";
import path from "node:path";
import { artifacts, ethers, network } from "hardhat";

async function main() {
  const signers = await ethers.getSigners();
  const admin = signers[0];
  const lessor = signers[1] ?? admin;
  const renter = signers[2] ?? admin;
  const inspector = signers[3] ?? admin;

  const chainId = Number((await ethers.provider.getNetwork()).chainId);
  const initialEthUsd = 3000n * 10n ** 8n;

  const feed = await ethers.deployContract("MockEthUsdFeed", [initialEthUsd, admin.address], admin);
  await feed.waitForDeployment();

  const vusd = await ethers.deployContract("VaultUSD", [admin.address], admin);
  await vusd.waitForDeployment();

  const passport = await ethers.deployContract("DevicePassport", [admin.address], admin);
  await passport.waitForDeployment();

  const escrow = await ethers.deployContract(
    "VoltVaultEscrow",
    [await passport.getAddress(), await vusd.getAddress(), await feed.getAddress(), admin.address],
    admin
  );
  await escrow.waitForDeployment();

  const dex = await ethers.deployContract("VoltSwapDEX", [await vusd.getAddress()], admin);
  await dex.waitForDeployment();

  await (await passport.grantRole(await passport.ESCROW_ROLE(), await escrow.getAddress())).wait();
  await (await passport.grantRole(await passport.INSPECTOR_ROLE(), inspector.address)).wait();
  await (await escrow.grantRole(await escrow.INSPECTOR_ROLE(), inspector.address)).wait();
  await (await escrow.grantRole(await escrow.ARBITRATOR_ROLE(), inspector.address)).wait();

  if (chainId === 31337 || process.env.SEED_LIQUIDITY === "true") {
    const dexAddr = await dex.getAddress();
    await (await vusd.mint(admin.address, ethers.parseEther("100000"))).wait();
    await (await vusd.mint(lessor.address, ethers.parseEther("50000"))).wait();
    await (await vusd.mint(renter.address, ethers.parseEther("50000"))).wait();
    await (await vusd.mint(inspector.address, ethers.parseEther("10000"))).wait();
    await (await vusd.connect(admin).approve(dexAddr, ethers.parseEther("60000"))).wait();
    await (await dex.connect(admin).init(ethers.parseEther("60000"), { value: ethers.parseEther("20") })).wait();
  }

  const [passportArt, escrowArt, vusdArt, dexArt, feedArt] = await Promise.all([
    artifacts.readArtifact("DevicePassport"),
    artifacts.readArtifact("VoltVaultEscrow"),
    artifacts.readArtifact("VaultUSD"),
    artifacts.readArtifact("VoltSwapDEX"),
    artifacts.readArtifact("MockEthUsdFeed"),
  ]);

  const deployed = {
    network: network.name,
    chainId,
    demoAccounts: {
      admin: admin.address,
      lessor: lessor.address,
      renter: renter.address,
      inspector: inspector.address,
    },
    contracts: {
      DevicePassport: await passport.getAddress(),
      VoltVaultEscrow: await escrow.getAddress(),
      VaultUSD: await vusd.getAddress(),
      VoltSwapDEX: await dex.getAddress(),
      MockEthUsdFeed: await feed.getAddress(),
    },
    abis: {
      DevicePassport: passportArt.abi,
      VoltVaultEscrow: escrowArt.abi,
      VaultUSD: vusdArt.abi,
      VoltSwapDEX: dexArt.abi,
      MockEthUsdFeed: feedArt.abi,
    },
  };

  const targets = [
    path.join(__dirname, "..", "deployments", `${network.name}.json`),
    path.join(__dirname, "..", "..", "backend", "src", "config", "deployed.json"),
    path.join(__dirname, "..", "..", "frontend", "src", "config", "deployed.json"),
  ];

  for (const target of targets) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, JSON.stringify(deployed, null, 2));
  }

  console.log(`Deployed VoltVault on ${network.name} (chainId ${chainId}):`);
  console.log("  DevicePassport: ", deployed.contracts.DevicePassport);
  console.log("  VoltVaultEscrow:", deployed.contracts.VoltVaultEscrow);
  console.log("  VaultUSD:       ", deployed.contracts.VaultUSD);
  console.log("  VoltSwapDEX:    ", deployed.contracts.VoltSwapDEX);
  console.log("  MockEthUsdFeed: ", deployed.contracts.MockEthUsdFeed);
  console.log("  Roles -> Admin:", admin.address, "| Lessor:", lessor.address, "| Renter:", renter.address, "| Inspector:", inspector.address);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
