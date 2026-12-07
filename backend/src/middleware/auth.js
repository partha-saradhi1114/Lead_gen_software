import mongoose from "mongoose";
import { User } from "../models/User.js";
import { getDbStatus } from "../config/db.js";
import { leadStore } from "../models/store.js";
import { verifyToken } from "../utils/jwt.js";
import { normalizeRoleSlug } from "../utils/teamHelpers.js";

// Verify JWT token from Authorization header (Bearer <token>)
export const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer ")
  ) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Access denied. No authorization token provided.",
    });
  }

  try {
    const decoded = verifyToken(token);

    let user = null;

    if (getDbStatus()) {
      try {
        if (mongoose.Types.ObjectId.isValid(decoded.id)) {
          user = await User.findById(decoded.id).select("-password");
        } else if (decoded.email || (decoded.id && String(decoded.id).includes("@"))) {
          const emailLookup = String(decoded.email || decoded.id).toLowerCase().trim();
          user = await User.findOne({ email: emailLookup }).select("-password");
        }
      } catch {
        // Fall back below
      }
    }

    if (!user) {
      const team = leadStore.getTeam();
      const idStr = String(decoded.id || "").toLowerCase().trim();
      const emailStr = String(decoded.email || (idStr.includes("@") ? idStr : "")).toLowerCase().trim();
      const match = team.find(
        (m) =>
          (idStr && String(m.id ?? "").toLowerCase() === idStr) ||
          (emailStr && String(m.email ?? "").toLowerCase() === emailStr),
      );

      if (match) {
        const normRole = normalizeRoleSlug(match.role || decoded.role);
        user = {
          _id: match.id || match.email,
          id: match.id || match.email,
          name: match.name,
          email: match.email,
          role: normRole,
          allowDownload: Boolean(match.allowDownload),
          credits: match.credits ?? 0,
          creditsUsed: match.creditsUsed ?? 0,
          status: match.status || (match.active === false ? "Inactive" : "Active"),
          active:
            match.active !== false &&
            String(match.status || "Active").toLowerCase() !== "inactive",
        };
      }
    }

    if (!user) {
      const idLower = String(decoded.id || "").toLowerCase().trim();
      const isSeededDemoAdmin =
        process.env.NODE_ENV !== "production" &&
        decoded.role === "admin" &&
        (idLower === "sriram@leadgen.pro" || String(decoded.name || "").toLowerCase() === "sriram");

      if (!isSeededDemoAdmin) {
        return res.status(401).json({
          success: false,
          message: "Session is no longer valid. Please sign in again.",
        });
      }

      user = {
        _id: decoded.id,
        id: decoded.id,
        role: "admin",
        name: decoded.name || "Sriram",
        email: "sriram@leadgen.pro",
        allowDownload: true,
        active: true,
        status: "Active",
      };
    }

    if (
      user.active === false ||
      String(user.status || "Active").toLowerCase() === "inactive"
    ) {
      return res.status(403).json({
        success: false,
        message: "This account is deactivated",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired authorization token.",
      error: error.message,
    });
  }
};

// Restrict access to specific roles (e.g. authorize("admin"), authorize("admin", "ra"))
export const authorize = (...roles) => {
  return (req, res, next) => {
    const callerRole = req.user?.role;
    if (!callerRole || !roles.includes(callerRole)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Role '${callerRole || "none"}' is not authorized to access this resource.`,
      });
    }
    next();
  };
};
