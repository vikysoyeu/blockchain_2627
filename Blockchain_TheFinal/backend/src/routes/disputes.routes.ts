import { Router } from "express";
import { db } from "../db/database";

const router = Router();

interface DisputeRow {
  dispute_id: number;
  target: string;
  order_id: number;
  initiator: string;
  evidence_cid: string;
  counter_evidence_cid: string;
  resolved: number;
  award_bps: number;
  resolved_by: string;
}

router.get("/", (_req, res) => {
  const rows = db.prepare("SELECT * FROM disputes ORDER BY resolved ASC, dispute_id DESC").all() as unknown as DisputeRow[];
  const items = rows.map((d) => {
    const order =
      d.target === "Rental"
        ? db
            .prepare(
              `SELECT r.*, d.name AS device_name, d.image_url AS device_image
               FROM rentals r LEFT JOIN devices d ON d.token_id = r.token_id WHERE r.order_id = ?`
            )
            .get(d.order_id)
        : db
            .prepare(
              `SELECT c.*, d.name AS device_name, d.image_url AS device_image
               FROM consignments c LEFT JOIN devices d ON d.token_id = c.token_id WHERE c.order_id = ?`
            )
            .get(d.order_id);

    return {
      disputeId: d.dispute_id,
      target: d.target,
      orderId: d.order_id,
      initiator: d.initiator,
      evidenceCid: d.evidence_cid,
      counterEvidenceCid: d.counter_evidence_cid,
      resolved: Boolean(d.resolved),
      awardBps: d.award_bps,
      resolvedBy: d.resolved_by,
      order: order ?? null,
    };
  });

  res.json({ items });
});

export default router;
