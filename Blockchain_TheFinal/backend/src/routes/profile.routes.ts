import { Router } from "express";
import { getAddress } from "ethers";
import { db } from "../db/database";
import { AuthedRequest, requireAuth } from "../middleware/auth.middleware";
import { getContracts, getWalletRoles } from "../services/blockchain.service";

const router = Router();

interface ProfileRow {
  address: string;
  display_name: string;
  contact_info: string;
  preferred_role: string;
  updated_at: number;
}

router.get("/:address/watchlist", (req, res) => {
  try {
    const addr = getAddress(req.params.address).toLowerCase();
    const rows = db
      .prepare("SELECT token_id FROM watchlist WHERE address = ? ORDER BY created_at DESC")
      .all(addr) as Array<{ token_id: number }>;
    res.json({ tokenIds: rows.map((r) => r.token_id) });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

router.post("/watchlist/:tokenId", requireAuth, (req: AuthedRequest, res) => {
  const tokenId = Number(req.params.tokenId);
  if (Number.isNaN(tokenId) || !req.user) {
    res.status(400).json({ error: "Invalid tokenId" });
    return;
  }

  const addr = req.user.address.toLowerCase();
  const exists = db.prepare("SELECT 1 FROM watchlist WHERE address = ? AND token_id = ?").get(addr, tokenId);

  let saved = false;
  if (exists) {
    db.prepare("DELETE FROM watchlist WHERE address = ? AND token_id = ?").run(addr, tokenId);
  } else {
    db.prepare("INSERT INTO watchlist (address, token_id, created_at) VALUES (?, ?, ?)").run(addr, tokenId, Date.now());
    saved = true;
  }

  const rows = db
    .prepare("SELECT token_id FROM watchlist WHERE address = ? ORDER BY created_at DESC")
    .all(addr) as Array<{ token_id: number }>;
  res.json({ saved, tokenIds: rows.map((r) => r.token_id) });
});

router.get("/:address", async (req, res) => {
  try {
    const addr = getAddress(req.params.address);
    const lower = addr.toLowerCase();

    const row = db.prepare("SELECT * FROM user_profiles WHERE address = ?").get(lower) as unknown as
      | ProfileRow
      | undefined;

    const roles = await getWalletRoles(addr);
    let completedOrders = 0;
    let disputesLost = 0;

    const bundle = getContracts();
    if (bundle) {
      try {
        const [comp, lost] = await Promise.all([
          bundle.escrow.completedOrders(addr),
          bundle.escrow.disputesLost(addr),
        ]);
        completedOrders = Number(comp);
        disputesLost = Number(lost);
      } catch {
        // ignore if chain offline
      }
    }

    const trustScore = Math.max(0, Math.min(100, 95 + completedOrders * 2 - disputesLost * 25));

    res.json({
      profile: row
        ? {
            address: row.address,
            displayName: row.display_name,
            contactInfo: row.contact_info,
            preferredRole: row.preferred_role,
            updatedAt: row.updated_at,
          }
        : {
            address: lower,
            displayName: "",
            contactInfo: "",
            preferredRole: "RENTER",
            updatedAt: 0,
          },
      reputation: { completedOrders, disputesLost, trustScore },
      roles,
    });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

router.put("/", requireAuth, (req: AuthedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { displayName = "", contactInfo = "", preferredRole = "RENTER" } = req.body as {
    displayName?: string;
    contactInfo?: string;
    preferredRole?: string;
  };

  const roleVal = preferredRole === "LESSOR" ? "LESSOR" : "RENTER";
  const now = Date.now();
  const addr = req.user.address.toLowerCase();

  db.prepare(
    "INSERT OR REPLACE INTO user_profiles (address, display_name, contact_info, preferred_role, updated_at) VALUES (?, ?, ?, ?, ?)"
  ).run(addr, displayName.trim().slice(0, 60), contactInfo.trim().slice(0, 120), roleVal, now);

  res.json({
    ok: true,
    profile: { address: addr, displayName: displayName.trim(), contactInfo: contactInfo.trim(), preferredRole: roleVal, updatedAt: now },
  });
});

export default router;
