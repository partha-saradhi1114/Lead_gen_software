import { Router } from "express";
import jwt from "jsonwebtoken";
import { leadStore } from "../models/store.js";

export const settingsRouter = Router();

function getJwtRole(req) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) return null;
  try {
    const decoded = jwt.verify(
      auth.split(" ")[1],
      process.env.JWT_SECRET || "leadgen_pro_jwt_secret_key_change_me",
    );
    return decoded?.role || null;
  } catch {
    return null;
  }
}

settingsRouter.get("/", (_req, res) => {
  res.json(leadStore.getSettings() || {});
});

settingsRouter.post("/", (req, res) => {
  const callerRole = getJwtRole(req);
  if (callerRole && callerRole !== "admin") {
    return res.status(403).json({
      error: "Only Master Admin can update workspace settings.",
    });
  }
  const { section, values } = req.body;
  if (!section || !values) {
    return res.status(400).json({ error: "section and values are required" });
  }
  const updated = leadStore.updateSettings(section, values);
  res.json({ success: true, settings: updated });
});
