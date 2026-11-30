import { Router } from "express";
import { db } from "../db/database";

const router = Router();

router.get("/rentals", (req, res) => {
  const address = String(req.query.address || "").toLowerCase().trim();
  const role = String(req.query.role || "").toLowerCase().trim();

  let query = `
    SELECT r.*, d.name AS device_name, d.image_url AS device_image, d.category AS device_category
    FROM rentals r
    LEFT JOIN devices d ON d.token_id = r.token_id
  `;
  const params: string[] = [];

  if (address) {
    if (role === "renter") {
      query += " WHERE r.renter = ?";
      params.push(address);
    } else if (role === "lessor") {
      query += " WHERE r.lessor = ?";
      params.push(address);
    } else {
      query += " WHERE r.renter = ? OR r.lessor = ?";
      params.push(address, address);
    }
  }
  query += " ORDER BY r.order_id DESC";

  const items = db.prepare(query).all(...params);
  res.json({ items });
});

router.get("/consignments", (req, res) => {
  const address = String(req.query.address || "").toLowerCase().trim();
  const role = String(req.query.role || "").toLowerCase().trim();

  let query = `
    SELECT c.*, d.name AS device_name, d.image_url AS device_image, d.category AS device_category
    FROM consignments c
    LEFT JOIN devices d ON d.token_id = c.token_id
  `;
  const params: string[] = [];

  if (address) {
    if (role === "buyer") {
      query += " WHERE c.buyer = ?";
      params.push(address);
    } else if (role === "seller") {
      query += " WHERE c.seller = ?";
      params.push(address);
    } else {
      query += " WHERE c.buyer = ? OR c.seller = ?";
      params.push(address, address);
    }
  }
  query += " ORDER BY c.order_id DESC";

  const items = db.prepare(query).all(...params);
  res.json({ items });
});

router.get("/activity", (_req, res) => {
  const items = db.prepare("SELECT * FROM activity_logs ORDER BY block_number DESC, id DESC LIMIT 50").all();
  res.json({ items });
});

export default router;
