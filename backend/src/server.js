import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

import cors from "cors";
import express from "express";
import { connectDB, getDbStatus } from "./config/db.js";
import { apiRouter } from "./routes/index.js";

const app = express();
const PORT = process.env.PORT || 5005;

const allowedOrigins = String(process.env.CORS_ORIGIN || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.length > 0) {
        return callback(null, allowedOrigins.includes(origin));
      }
      if (process.env.NODE_ENV !== "production") {
        return callback(
          null,
          /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin),
        );
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  }),
);

app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

const loginAttempts = new Map();
app.use("/api/auth/login", (req, res, next) => {
  if (req.method !== "POST") return next();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = Number(
    process.env.LOGIN_RATE_LIMIT_MAX || (process.env.NODE_ENV === "test" ? 100 : 25),
  );
  const ip = req.ip || req.socket?.remoteAddress || "unknown";
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.windowStart > windowMs) {
    loginAttempts.set(ip, { windowStart: now, count: 1 });
    return next();
  }
  entry.count += 1;
  if (entry.count > maxAttempts) {
    return res.status(429).json({
      success: false,
      message: "Too many login attempts. Please wait a few minutes before retrying.",
    });
  }
  return next();
});

app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));

app.use("/api", apiRouter);

// Start server and handle DB connection gracefully
async function startServer() {
  if (process.env.NODE_ENV !== "test") {
    try {
      await connectDB();
    } catch (err) {
      console.warn("[Server] DB connection note:", err.message);
    }
  }

  const server = app.listen(PORT, () => {
    const mode = getDbStatus() ? "MongoDB Atlas" : "High-Performance Persistent Store";
    console.log(`[Backend] Server listening on http://localhost:${PORT}`);
    console.log(`[Backend] Storage engine: ${mode}`);
    console.log(`[Backend] Healthcheck: http://localhost:${PORT}/api/health`);
  });

  return server;
}

// Start automatically only when run directly as main entry point
const isMain = process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("/server.js");
if (isMain && process.env.NODE_ENV !== "test") {
  startServer();
}

export { startServer, app };
export default app;
