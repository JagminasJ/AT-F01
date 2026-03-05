import { Router } from "express";
import { getAllResources } from "../db/dao.js";

const router = Router();

router.get("/", (_req, res) => {
  const resources = getAllResources();
  res.json(resources);
});

export default router;
