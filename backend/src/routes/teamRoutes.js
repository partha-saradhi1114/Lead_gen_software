import { Router } from "express";
import { authorize, protect } from "../middleware/auth.js";
import { leadService } from "../services/leadService.js";
import {
  formatIndianPhone,
  normalizeRoleSlug,
  validateEmailFormat,
} from "../utils/teamHelpers.js";

export const teamRouter = Router();

teamRouter.use(protect);

teamRouter.get("/", async (req, res) => {
  try {
    const team = await leadService.getTeam();
    if (!["admin", "support_admin"].includes(req.user.role)) {
      const callerEmail = String(req.user.email || "").toLowerCase().trim();
      const filtered = team.map((m) => {
        const isSelf = callerEmail && String(m.email || "").toLowerCase().trim() === callerEmail;
        if (isSelf) return m;
        return {
          id: m.id,
          name: m.name,
          role: m.role,
          category: m.category,
          department: m.department,
          status: m.status,
          active: m.active,
        };
      });
      return res.json(filtered);
    }
    res.json(team);
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to fetch team" });
  }
});

teamRouter.post("/", authorize("admin", "support_admin"), async (req, res) => {
  try {
    const { name, email, role, phone, password, department, category, status, allowDownload } = req.body;
    if (!name || !email || !role) {
      return res.status(400).json({ error: "name, email, and role are required" });
    }

    const callerRole = req.user.role;
    const targetIsSupportAdmin = role.toLowerCase().includes("support");
    const targetIsAdmin =
      targetIsSupportAdmin || role.toLowerCase().includes("admin");
    if (targetIsAdmin && callerRole !== "admin") {
      return res.status(403).json({
        error: "Only Master Admin can create Support Admin accounts.",
      });
    }

    // Validate email format
    const emailRes = validateEmailFormat(email);
    if (!emailRes.valid) {
      return res.status(400).json({ error: emailRes.error });
    }

    // Validate mobile number if provided
    const phoneRes = formatIndianPhone(phone);
    if (!phoneRes.valid) {
      return res.status(400).json({ error: phoneRes.error });
    }
    const formattedPhone = phoneRes.formatted || phone;

    const finalCategory = category || department || "Student/Corporate training";
    const isMasterAdmin = callerRole === "admin";

    const member = await leadService.addTeamMember({
      name,
      email: emailRes.email,
      role,
      phone: formattedPhone,
      password,
      category: finalCategory,
      department: finalCategory,
      allowDownload: isMasterAdmin ? Boolean(allowDownload) : false,
      status,
    });

    res.status(201).json({
      message: "Team member added successfully",
      member,
    });
  } catch (err) {
    res
      .status(err.statusCode || 500)
      .json({ error: err.message || "Failed to add team member" });
  }
});

teamRouter.patch("/:id", authorize("admin", "support_admin"), async (req, res) => {
  try {
    const callerRole = req.user.role;

    const {
      name,
      email,
      originalEmail,
      role,
      phone,
      password,
      department,
      category,
      status,
      active,
      allowDownload,
    } = req.body || {};

    if (callerRole === "support_admin") {
      if (allowDownload !== undefined) {
        return res.status(403).json({
          error: "Only Master Admin can change lead download permissions.",
        });
      }
      if (role !== undefined && ["admin", "support_admin"].includes(normalizeRoleSlug(role))) {
        return res.status(403).json({
          error: "Support Admin can only manage BDE and Research Analyst roles.",
        });
      }
    }

    if (email !== undefined) {
      const emailRes = validateEmailFormat(email);
      if (!emailRes.valid) {
        return res.status(400).json({ error: emailRes.error });
      }
    }

    if (phone !== undefined && String(phone).trim()) {
      const phoneRes = formatIndianPhone(phone);
      if (!phoneRes.valid) {
        return res.status(400).json({ error: phoneRes.error });
      }
    }

    if (password !== undefined && String(password).trim() && String(password).trim().length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    if (role !== undefined && normalizeRoleSlug(role) === "admin" && callerRole !== "admin") {
      return res.status(403).json({ error: "Only Master Admin can assign admin roles." });
    }

    const member = await leadService.updateTeamMember(
      req.params.id,
      {
        ...(name !== undefined ? { name } : {}),
        ...(email !== undefined ? { email } : {}),
        ...(originalEmail !== undefined ? { originalEmail } : {}),
        ...(role !== undefined ? { role } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(password !== undefined && String(password).trim() ? { password } : {}),
        ...(category !== undefined || department !== undefined
          ? { category: category ?? department, department: department ?? category }
          : {}),
        ...(status !== undefined ? { status } : {}),
        ...(active !== undefined ? { active } : {}),
        ...(allowDownload !== undefined ? { allowDownload: Boolean(allowDownload) } : {}),
      },
      { callerRole },
    );

    res.json({
      message: "Team member updated successfully",
      member,
    });
  } catch (err) {
    res
      .status(err.statusCode || 500)
      .json({ error: err.message || "Failed to update team member" });
  }
});

teamRouter.patch("/:id/download-permission", authorize("admin"), async (req, res) => {
  try {
    const member = await leadService.updateMemberDownloadPermission(
      req.params.id,
      Boolean(req.body?.allowDownload),
    );
    res.json({
      message: "Download permission updated",
      member,
    });
  } catch (err) {
    res
      .status(err.statusCode || 500)
      .json({ error: err.message || "Failed to update download permission" });
  }
});

teamRouter.get("/bdes", async (_req, res) => {
  try {
    const bdes = await leadService.getBdes();
    res.json(bdes);
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to fetch BDEs" });
  }
});
