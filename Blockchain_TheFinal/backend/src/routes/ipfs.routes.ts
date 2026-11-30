import { Router } from "express";
import multer from "multer";
import { requireAuth } from "../middleware/auth.middleware";
import { pinBytes, pinJson } from "../services/ipfs.service";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.post("/upload", requireAuth, upload.single("file"), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded" });
    return;
  }
  const result = await pinBytes(req.file.buffer, req.file.mimetype || "application/octet-stream", req.file.originalname);
  res.json(result);
});

router.post("/metadata", requireAuth, async (req, res) => {
  if (!req.body || typeof req.body !== "object") {
    res.status(400).json({ error: "JSON metadata body required" });
    return;
  }
  const result = await pinJson(req.body);
  res.json(result);
});

export default router;
