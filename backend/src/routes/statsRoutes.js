import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { leadService } from "../services/leadService.js";

export const statsRouter = Router();

statsRouter.use(protect);

statsRouter.get("/kpis", async (_req, res) => {
  try {
    const kpis = await leadService.getKpis();
    res.json(kpis);
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to fetch KPIs" });
  }
});
