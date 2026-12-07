import { Router } from "express";
import { authorize, protect } from "../middleware/auth.js";
import { leadService } from "../services/leadService.js";

export const settingsRouter = Router();

settingsRouter.use(protect);

settingsRouter.get("/", async (_req, res) => {
  try {
    const settings = await leadService.getSettings();
    res.json(settings || {});
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to fetch settings" });
  }
});

settingsRouter.post("/", authorize("admin"), async (req, res) => {
  try {
    const { section, values } = req.body;
    if (!section || !values) {
      return res.status(400).json({ error: "section and values are required" });
    }
    const updated = await leadService.updateSettings(section, values);
    res.json({ success: true, settings: updated });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to save settings" });
  }
});
