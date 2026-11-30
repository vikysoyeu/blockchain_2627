import { Router } from "express";
import { db } from "../db/database";
import { getContracts } from "../services/blockchain.service";
import { readIpfsJson } from "../services/ipfs.service";

const router = Router();

interface DeviceRow {
  token_id: number;
  owner: string;
  serial_hash: string;
  category: string;
  token_uri: string;
  name: string;
  description: string;
  image_url: string;
  specs_json: string;
  status: string;
  inspection_report_cid: string;
  active_user: string;
  user_expires: number;
  locked: number;
  listing_json: string;
  registered_at: number;
  updated_at: number;
}

function formatDevice(row: DeviceRow) {
  return {
    tokenId: row.token_id,
    owner: row.owner,
    serialHash: row.serial_hash,
    category: row.category,
    tokenUri: row.token_uri,
    name: row.name,
    description: row.description,
    imageUrl: row.image_url,
    specs: JSON.parse(row.specs_json || "{}") as Record<string, string>,
    status: row.status,
    inspectionReportCid: row.inspection_report_cid,
    activeUser: row.active_user,
    userExpires: row.user_expires,
    locked: Boolean(row.locked),
    listing: JSON.parse(row.listing_json || "{}"),
    registeredAt: row.registered_at,
    updatedAt: row.updated_at,
  };
}

router.get("/", (req, res) => {
  const search = String(req.query.search || "").toLowerCase().trim();
  const category = String(req.query.category || "").trim();
  const mode = String(req.query.mode || "").trim();
  const status = String(req.query.status || "").trim();
  const owner = String(req.query.owner || "").toLowerCase().trim();
  const sort = String(req.query.sort || "newest");

  const rows = db.prepare("SELECT * FROM devices ORDER BY token_id DESC").all() as unknown as DeviceRow[];
  let items = rows.map(formatDevice);

  if (search) {
    items = items.filter(
      (d) =>
        d.name.toLowerCase().includes(search) ||
        d.category.toLowerCase().includes(search) ||
        d.description.toLowerCase().includes(search)
    );
  }
  if (category && category !== "All") {
    items = items.filter((d) => d.category.toLowerCase() === category.toLowerCase());
  }
  if (status && status !== "All") {
    items = items.filter((d) => d.status.toLowerCase() === status.toLowerCase());
  }
  if (owner) {
    items = items.filter((d) => d.owner === owner);
  }
  if (mode === "rent") {
    items = items.filter((d) => d.listing.active && (d.listing.mode === "RentOnly" || d.listing.mode === "RentAndSale"));
  } else if (mode === "sale") {
    items = items.filter((d) => d.listing.active && (d.listing.mode === "SaleOnly" || d.listing.mode === "RentAndSale"));
  } else if (mode === "listed") {
    items = items.filter((d) => d.listing.active);
  }

  if (sort === "rent_asc") {
    items.sort((a, b) => Number(a.listing.dailyRentUsd || 999999) - Number(b.listing.dailyRentUsd || 999999));
  } else if (sort === "rent_desc") {
    items.sort((a, b) => Number(b.listing.dailyRentUsd || 0) - Number(a.listing.dailyRentUsd || 0));
  } else if (sort === "sale_asc") {
    items.sort((a, b) => Number(a.listing.salePriceUsd || 999999) - Number(b.listing.salePriceUsd || 999999));
  }

  res.json({ items, total: items.length });
});

router.get("/:tokenId", async (req, res) => {
  const tokenId = Number(req.params.tokenId);
  if (Number.isNaN(tokenId)) {
    res.status(400).json({ error: "Invalid tokenId" });
    return;
  }

  const row = db.prepare("SELECT * FROM devices WHERE token_id = ?").get(tokenId) as unknown as DeviceRow | undefined;
  if (!row) {
    res.status(404).json({ error: "Device not found" });
    return;
  }

  const device = formatDevice(row);
  const rentals = db.prepare("SELECT * FROM rentals WHERE token_id = ? ORDER BY order_id DESC").all(tokenId);
  const consignments = db.prepare("SELECT * FROM consignments WHERE token_id = ? ORDER BY order_id DESC").all(tokenId);
  const activity = db
    .prepare("SELECT * FROM activity_logs WHERE token_id = ? ORDER BY block_number DESC, id DESC LIMIT 30")
    .all(tokenId);

  let reputation = { completedOrders: 0, disputesLost: 0 };
  const bundle = getContracts();
  if (bundle) {
    try {
      const [completed, lost] = await Promise.all([
        bundle.escrow.completedOrders(device.owner),
        bundle.escrow.disputesLost(device.owner),
      ]);
      reputation = { completedOrders: Number(completed), disputesLost: Number(lost) };
    } catch {
      // ignore
    }
  }

  const inspectionReport = device.inspectionReportCid
    ? readIpfsJson(device.inspectionReportCid)
    : null;

  res.json({ device, rentals, consignments, activity, reputation, inspectionReport });
});

export default router;
