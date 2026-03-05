import { Router } from "express";
import { runSync } from "../jobs/sync.js";
import { getSyncStatus } from "../db/dao.js";

const router = Router();

router.get("/status", (_req, res) => {
  const status = getSyncStatus();
  res.json(status);
});

router.post("/trigger", async (_req, res) => {
  try {
    const result = await runSync();
    res.json({ success: true, ticketCount: result.ticketCount });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ success: false, error: msg });
  }
});

export default router;
