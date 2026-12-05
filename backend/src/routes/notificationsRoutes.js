import { Router } from "express";
import jwt from "jsonwebtoken";
import { leadService } from "../services/leadService.js";

export const notificationsRouter = Router();

function getJwtUser(req) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) return null;
  try {
    return jwt.verify(
      auth.split(" ")[1],
      process.env.JWT_SECRET || "leadgen_pro_jwt_secret_key_change_me",
    );
  } catch {
    return null;
  }
}

// GET /api/notifications - List persisted notifications
notificationsRouter.get("/", async (_req, res) => {
  try {
    const notifications = await leadService.getNotifications();
    res.json({ notifications });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to fetch notifications" });
  }
});

// POST /api/notifications - Create or upsert a notification (e.g. admin reminder)
notificationsRouter.post("/", async (req, res) => {
  try {
    const payload = req.body;
    if (!payload || !payload.title || !payload.role) {
      return res.status(400).json({ error: "role and title are required" });
    }
    const created = await leadService.createNotification(payload);
    res.status(201).json({ notification: created });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to create notification" });
  }
});

// POST /api/notifications/read - Mark notifications as read for current user
notificationsRouter.post("/read", async (req, res) => {
  try {
    const { ids, userKey } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: "ids array is required" });
    }
    const jwtUser = getJwtUser(req);
    const resolvedUserKey =
      String(userKey || jwtUser?.email || jwtUser?.name || "user")
        .trim()
        .toLowerCase();
    const updatedCount = await leadService.markNotificationsRead(
      ids,
      resolvedUserKey,
    );
    res.json({ message: "Notifications marked as read", updatedCount });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to mark notifications read" });
  }
});
