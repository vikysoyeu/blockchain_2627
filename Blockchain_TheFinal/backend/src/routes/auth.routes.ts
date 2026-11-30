import { Router } from "express";
import { requireAuth, AuthedRequest } from "../middleware/auth.middleware";
import { createNonceMessage, verifySignatureAndIssueJwt } from "../services/auth.service";
import { getWalletRoles } from "../services/blockchain.service";

const router = Router();

router.get("/nonce", (req, res) => {
  const address = String(req.query.address || "");
  if (!address) {
    res.status(400).json({ error: "address query parameter is required" });
    return;
  }
  try {
    res.json(createNonceMessage(address));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

router.post("/verify", async (req, res) => {
  const { address, signature } = req.body as { address?: string; signature?: string };
  if (!address || !signature) {
    res.status(400).json({ error: "address and signature are required" });
    return;
  }
  try {
    const result = await verifySignatureAndIssueJwt(address, signature);
    res.json(result);
  } catch (err) {
    res.status(401).json({ error: (err as Error).message });
  }
});

router.get("/me", requireAuth, async (req: AuthedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const freshRoles = await getWalletRoles(req.user.address);
  res.json(freshRoles);
});

router.get("/roles/:address", async (req, res) => {
  try {
    const roles = await getWalletRoles(req.params.address);
    res.json(roles);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

export default router;
