import cors from "cors";
import express from "express";
import { formatEther } from "ethers";
import { ENV } from "./config/env";
import { db } from "./db/database";
import adminRoutes from "./routes/admin.routes";
import authRoutes from "./routes/auth.routes";
import devicesRoutes from "./routes/devices.routes";
import disputesRoutes from "./routes/disputes.routes";
import ipfsRoutes from "./routes/ipfs.routes";
import ordersRoutes from "./routes/orders.routes";
import profileRoutes from "./routes/profile.routes";
import { getContracts, getDeployedConfig, getEthUsdPrice, provider } from "./services/blockchain.service";
import { startIndexerLoop, syncAllFromChain } from "./services/indexer.service";
import { readCid } from "./services/ipfs.service";

const app = express();
app.use(cors({ origin: ENV.CORS_ORIGIN === "*" ? true : ENV.CORS_ORIGIN }));
app.use(express.json({ limit: "2mb" }));

app.get("/ipfs/:cid", (req, res) => {
  const entry = readCid(req.params.cid);
  if (!entry) {
    res.status(404).json({ error: "CID not found" });
    return;
  }
  res.setHeader("Content-Type", entry.contentType);
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.send(entry.buffer);
});

app.get("/api/health", async (_req, res) => {
  const cfg = getDeployedConfig();
  let blockNumber = 0;
  try {
    blockNumber = await provider.getBlockNumber();
  } catch {
    blockNumber = -1;
  }
  res.json({
    ok: blockNumber >= 0 && Boolean(cfg),
    chainId: cfg?.chainId ?? ENV.CHAIN_ID,
    network: cfg?.network ?? "unconfigured",
    blockNumber,
    contracts: cfg?.contracts ?? null,
  });
});

app.get("/api/stats/public", async (_req, res) => {
  const ethUsdPrice = await getEthUsdPrice();
  const bundle = getContracts();
  let totalRentalVolumeUsd = "0";
  let totalSaleVolumeUsd = "0";
  if (bundle) {
    try {
      const [rv, sv] = await Promise.all([bundle.escrow.totalRentalVolumeUsd(), bundle.escrow.totalSaleVolumeUsd()]);
      totalRentalVolumeUsd = formatEther(rv);
      totalSaleVolumeUsd = formatEther(sv);
    } catch {
      // ignore if node unreachable
    }
  }

  const verifiedDevices = (db.prepare("SELECT COUNT(*) AS c FROM devices WHERE status = 'Verified'").get() as { c: number }).c;
  const activeRentals = (db.prepare("SELECT COUNT(*) AS c FROM rentals WHERE status IN ('PendingHandover','Active','ReturnRequested')").get() as { c: number }).c;

  res.json({
    ethUsdPrice,
    verifiedDevices,
    activeRentals,
    totalVolumeUsd: (Number(totalRentalVolumeUsd) + Number(totalSaleVolumeUsd)).toFixed(2),
  });
});

app.post("/api/sync", async (_req, res) => {
  const result = await syncAllFromChain();
  res.json(result);
});

app.use("/api/auth", authRoutes);
app.use("/api/devices", devicesRoutes);
app.use("/api/ipfs", ipfsRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/disputes", disputesRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/profile", profileRoutes);

app.listen(ENV.PORT, "0.0.0.0", () => {
  console.log(`VoltVault Backend listening on http://127.0.0.1:${ENV.PORT}`);
  startIndexerLoop(2500);
});
