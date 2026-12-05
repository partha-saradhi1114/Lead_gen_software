import { Router } from "express";
import jwt from "jsonwebtoken";
import { leadService } from "../services/leadService.js";

export const teamRouter = Router();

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

teamRouter.get("/", async (_req, res) => {
  try {
    const team = await leadService.getTeam();
    res.json(team);
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to fetch team" });
  }
});

teamRouter.post("/", async (req, res) => {
  try {
    const { name, email, role, phone, password, department, category, status, allowDownload } = req.body;
    if (!name || !email || !role) {
      return res.status(400).json({ error: "name, email, and role are required" });
    }

    const callerRole = getJwtRole(req);
    const targetIsSupportAdmin = role.toLowerCase().includes("support");
    const targetIsAdmin =
      targetIsSupportAdmin || role.toLowerCase().includes("admin");
    if (targetIsAdmin && callerRole && callerRole !== "admin") {
      return res.status(403).json({
        error: "Only Master Admin can create Support Admin accounts.",
      });
    }

    // Validate email format
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email.trim()) || email.includes("..") || email.includes(" ")) {
      return res.status(400).json({ error: "Please enter a valid email address in proper format" });
    }

    // Validate mobile number if provided
    let formattedPhone = phone;
    if (phone && phone.trim()) {
      const cleanPhone = phone.trim();
      if (/[a-zA-Z]/.test(cleanPhone)) {
        return res.status(400).json({ error: "Mobile number cannot contain alphabets" });
      }
      let digits = cleanPhone.replace(/\D/g, "");
      if (digits.startsWith("91") && digits.length === 12) digits = digits.slice(2);
      else if (digits.startsWith("0") && digits.length === 11) digits = digits.slice(1);
      if (digits.length !== 10) {
        return res.status(400).json({ error: `Mobile number must consist of exactly 10 digits (currently ${digits.length})` });
      }
      if (!/^[6-9]/.test(digits)) {
        return res.status(400).json({ error: "Mobile number must start with 6, 7, 8, or 9" });
      }
      formattedPhone = `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
    }

    const finalCategory = category || department || "Student/Corporate training";

    const member = await leadService.addTeamMember({
      name,
      email,
      role,
      phone: formattedPhone,
      password,
      category: finalCategory,
      department: finalCategory,
      allowDownload:
        targetIsSupportAdmin && (!callerRole || callerRole === "admin")
          ? Boolean(allowDownload)
          : false,
      status,
    });

    res.status(201).json({
      message: "Team member added successfully",
      member,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to add team member" });
  }
});

teamRouter.patch("/:id/download-permission", async (req, res) => {
  try {
    const callerRole = getJwtRole(req);
    if (callerRole && callerRole !== "admin") {
      return res.status(403).json({
        error: "Only Master Admin can update download permissions.",
      });
    }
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
