import { Router } from "express";
import { formatEther, ZeroAddress } from "ethers";
import { db } from "../db/database";
import { requireAuth, requireRole } from "../middleware/auth.middleware";
import { getContracts, getEthUsdPrice, provider } from "../services/blockchain.service";
import { syncAllFromChain } from "../services/indexer.service";

const router = Router();

router.get("/overview", requireAuth, requireRole("admin"), async (_req, res) => {
  const bundle = getContracts();
  if (!bundle) {
    res.status(503).json({ error: "Contracts not deployed yet" });
    return;
  }

  const { escrow, cfg } = bundle;
  const [rentalFeeBps, saleFeeBps, ethTreasury, vusdTreasury, paused, ethUsdPrice, rentalVol, saleVol] =
    await Promise.all([
      escrow.rentalFeeBps(),
      escrow.saleFeeBps(),
      escrow.treasuryFees(ZeroAddress),
      escrow.treasuryFees(cfg.contracts.VaultUSD),
      escrow.paused(),
      getEthUsdPrice(),
      escrow.totalRentalVolumeUsd(),
      escrow.totalSaleVolumeUsd(),
    ]);

  const counts = {
    devices: (db.prepare("SELECT COUNT(*) AS c FROM devices").get() as { c: number }).c,
    rentals: (db.prepare("SELECT COUNT(*) AS c FROM rentals").get() as { c: number }).c,
    consignments: (db.prepare("SELECT COUNT(*) AS c FROM consignments").get() as { c: number }).c,
    openDisputes: (db.prepare("SELECT COUNT(*) AS c FROM disputes WHERE resolved = 0").get() as { c: number }).c,
  };

  res.json({
    rentalFeeBps: Number(rentalFeeBps),
    saleFeeBps: Number(saleFeeBps),
    treasuryEth: formatEther(ethTreasury),
    treasuryVusd: formatEther(vusdTreasury),
    paused: Boolean(paused),
    ethUsdPrice,
    totalRentalVolumeUsd: formatEther(rentalVol),
    totalSaleVolumeUsd: formatEther(saleVol),
    demoAccounts: cfg.demoAccounts,
    counts,
  });
});

router.post("/evm-time", requireAuth, requireRole("admin"), async (req, res) => {
  const bundle = getContracts();
  if (!bundle || bundle.cfg.chainId !== 31337) {
    res.status(400).json({ error: "EVM time travel is only available on Hardhat localhost (chainId 31337)" });
    return;
  }

  const days = Number((req.body as { days?: number }).days || 1);
  if (Number.isNaN(days) || days < 1 || days > 30) {
    res.status(400).json({ error: "days must be between 1 and 30" });
    return;
  }

  await provider.send("evm_increaseTime", [Math.round(days * 86400)]);
  await provider.send("evm_mine", []);
  await syncAllFromChain();
  const block = await provider.getBlock("latest");
  res.json({ ok: true, blockTimestamp: block?.timestamp ?? 0 });
});

export default router;
