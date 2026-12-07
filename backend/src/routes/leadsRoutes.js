import { Router } from "express";
import { authorize, protect } from "../middleware/auth.js";
import { leadService } from "../services/leadService.js";
import {
  maskLeadForCaller,
  maskLeadsForCaller,
  matchesDownloadRequestOwner,
} from "../utils/teamHelpers.js";

export const leadsRouter = Router();

leadsRouter.use(protect);

// GET /api/leads - Filtered leads list
leadsRouter.get("/", async (req, res) => {
  try {
    const { status, source, category, researcher, assignedBde, search, limit, offset } = req.query;
    const data = await leadService.getLeads({
      status: status ? String(status) : undefined,
      source: source ? String(source) : undefined,
      category: category ? String(category) : undefined,
      researcher: researcher ? String(researcher) : undefined,
      assignedBde: assignedBde ? String(assignedBde) : undefined,
      search: search ? String(search) : undefined,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
    res.json({
      ...data,
      leads: maskLeadsForCaller(data.leads || [], req.user),
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to fetch leads" });
  }
});

// GET /api/leads/full-state - Initial frontend hydration
leadsRouter.get("/full-state", async (req, res) => {
  try {
    const state = await leadService.getFullState();
    const isMaster = req.user.role === "admin";
    const isAnyAdminRole = isMaster || req.user.role === "support_admin";
    const callerEmail = String(req.user.email || "").toLowerCase().trim();

    const scopedTeam = !isAnyAdminRole && Array.isArray(state.team)
      ? state.team.map((m) => {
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
        })
      : state.team;

    const scopedDownloadRequests = !isMaster && Array.isArray(state.downloadRequests)
      ? state.downloadRequests.filter((r) => matchesDownloadRequestOwner(r, req.user))
      : state.downloadRequests;

    res.json({
      ...state,
      leads: maskLeadsForCaller(state.leads || [], req.user),
      team: scopedTeam,
      downloadRequests: scopedDownloadRequests,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to fetch full state" });
  }
});

// GET /api/leads/batches - Upload batch history
leadsRouter.get("/batches", async (_req, res) => {
  try {
    const batches = await leadService.getBatches();
    res.json(batches);
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to fetch batches" });
  }
});

// GET /api/leads/credits - BDE credits overview
leadsRouter.get("/credits", async (_req, res) => {
  try {
    const credits = await leadService.getCredits();
    res.json(credits);
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to fetch credits" });
  }
});

// POST /api/leads/credits/request - BDE requests credit top-up (MUST BE BEFORE /:id)
leadsRouter.post("/credits/request", authorize("bde", "admin", "support_admin"), async (req, res) => {
  try {
    const { bde, amount, reason } = req.body;
    const resolvedBde = req.user.role === "bde" ? (req.user.name || bde) : bde;
    if (!resolvedBde) return res.status(400).json({ error: "bde name is required" });
    if (!amount || amount <= 0) return res.status(400).json({ error: "positive amount required" });
    const result = await leadService.requestCredits(resolvedBde, amount, reason);
    res.json({ message: "Credit request submitted successfully", request: result });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to request credits" });
  }
});

// Download Permission Requests (MUST BE BEFORE /:id)
leadsRouter.get("/download-requests", async (req, res) => {
  try {
    const list = await leadService.getDownloadRequests();
    if (req.user.role === "admin") {
      return res.json(list);
    }
    res.json(list.filter((r) => matchesDownloadRequestOwner(r, req.user)));
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to fetch download requests" });
  }
});

leadsRouter.post("/download-requests", async (req, res) => {
  try {
    const {
      requestedBy,
      requestedByEmail,
      requestedByRole,
      sourcePage,
      recordCount,
      filterSummary,
      reason,
    } = req.body;
    const isAdminCaller = req.user.role === "admin";
    const resolvedName = isAdminCaller ? (requestedBy || req.user.name) : (req.user.name || requestedBy);
    const resolvedEmail = isAdminCaller ? (requestedByEmail ?? req.user.email ?? "") : (req.user.email || requestedByEmail || "");
    const resolvedRole = isAdminCaller ? (requestedByRole || req.user.role) : req.user.role;
    if (!resolvedName) {
      return res.status(400).json({ error: "requestedBy is required" });
    }
    const created = await leadService.createDownloadRequest({
      requestedBy: resolvedName,
      requestedByEmail: resolvedEmail,
      requestedByRole: resolvedRole,
      sourcePage,
      recordCount,
      filterSummary,
      reason,
    });
    res.status(201).json({
      message: "Download permission request sent to Master Admin",
      request: created,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to create download request" });
  }
});

leadsRouter.post("/download-requests/:requestId/approve", authorize("admin"), async (req, res) => {
  try {
    const updated = await leadService.approveDownloadRequest(
      req.params.requestId,
      req.user.name || req.body?.reviewedBy || "Master Admin",
    );
    res.json({ message: "Download request approved", request: updated });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message || "Failed to approve download request",
    });
  }
});

leadsRouter.post("/download-requests/:requestId/reject", authorize("admin"), async (req, res) => {
  try {
    const updated = await leadService.rejectDownloadRequest(
      req.params.requestId,
      req.user.name || req.body?.reviewedBy || "Master Admin",
      req.body?.rejectionReason || "Declined by Master Admin",
    );
    res.json({ message: "Download request rejected", request: updated });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message || "Failed to reject download request",
    });
  }
});

leadsRouter.post("/download-requests/:requestId/consume", async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      const list = await leadService.getDownloadRequests();
      const target = list.find((r) => String(r.id) === String(req.params.requestId));
      if (target && !matchesDownloadRequestOwner(target, req.user)) {
        return res.status(403).json({
          error: "You can only consume your own approved download permission.",
        });
      }
    }
    const updated = await leadService.consumeDownloadRequest(req.params.requestId);
    res.json({ message: "Download permission consumed", request: updated });
  } catch (err) {
    res.status(err.statusCode || 500).json({
      error: err.message || "Failed to consume download permission",
    });
  }
});

// POST /api/leads/approve - Approve leads in bulk
leadsRouter.post("/approve", authorize("admin", "support_admin"), async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: "ids array is required" });
    }
    const reviewedBy =
      req.user?.name ||
      req.body?.reviewedBy?.trim() ||
      (req.user.role === "support_admin" ? "Support Admin" : "Master Admin");
    const result = await leadService.approveLeads(ids, reviewedBy);
    res.json({ message: "Leads approved successfully", ...result });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to approve leads" });
  }
});

// POST /api/leads/reject - Reject leads with admin reason
leadsRouter.post("/reject", authorize("admin", "support_admin"), async (req, res) => {
  try {
    const { ids, reason } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: "ids array is required" });
    }
    if (!reason || !reason.trim()) {
      return res.status(400).json({ error: "Rejection reason is required" });
    }
    const reviewedBy =
      req.user?.name ||
      req.body?.reviewedBy?.trim() ||
      (req.user.role === "support_admin" ? "Support Admin" : "Master Admin");
    const result = await leadService.rejectLeads(ids, reason, reviewedBy);
    res.json({ message: "Leads rejected successfully", ...result });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to reject leads" });
  }
});

// POST /api/leads/allocate - Allocate credits to a BDE
leadsRouter.post("/allocate", authorize("admin", "support_admin"), async (req, res) => {
  try {
    const { bde, amount } = req.body;
    if (!bde) return res.status(400).json({ error: "bde name or id is required" });
    if (!amount || amount <= 0) return res.status(400).json({ error: "positive amount required" });
    const result = await leadService.allocateCredits(bde, amount);
    res.json({ message: "Credits allocated successfully", ...result });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to allocate credits" });
  }
});

// POST /api/leads/assign - Assign approved leads to a BDE
leadsRouter.post("/assign", authorize("admin", "support_admin"), async (req, res) => {
  try {
    const { leadIds, bde, assignedBy } = req.body;
    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return res.status(400).json({ error: "leadIds array is required" });
    }
    if (!bde) {
      return res.status(400).json({ error: "bde name is required" });
    }
    const resolvedAssignedBy =
      req.user.role === "support_admin"
        ? req.user.name || "Support Admin"
        : assignedBy || req.user.name || "Master Admin";
    const result = await leadService.assignLeads(leadIds, bde, resolvedAssignedBy);
    res.json({ message: "Leads assigned successfully", ...result });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to assign leads" });
  }
});

// POST /api/leads/upload - Save an uploaded Excel batch
leadsRouter.post("/upload", authorize("ra", "admin", "support_admin"), async (req, res) => {
  try {
    const { batch, rows } = req.body;
    if (!batch || !Array.isArray(rows)) {
      return res.status(400).json({ error: "batch and rows array are required" });
    }
    const disabledCategories = new Set([
      "student/corporate training",
      "health insurance",
    ]);
    for (const row of rows) {
      const category = String(
        row.category || batch.category || "",
      ).trim().toLowerCase();
      if (disabledCategories.has(category)) continue;
      if (!String(row.company ?? "").trim()) {
        return res.status(400).json({ error: "Company name is required" });
      }
      if (!String(row.country ?? "").trim()) {
        return res.status(400).json({ error: "Country is required" });
      }
    }
    const scopedBatch =
      req.user.role === "ra" && req.user.name
        ? { ...batch, uploadedBy: req.user.name, uploaderName: req.user.name }
        : batch;
    const result = await leadService.uploadBatch(scopedBatch, rows);
    res.status(201).json({ message: "Batch uploaded successfully", ...result });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to upload batch" });
  }
});

// GET /api/leads/:id - Single lead detail
leadsRouter.get("/:id", async (req, res) => {
  try {
    const lead = await leadService.getLeadById(req.params.id);
    if (!lead) return res.status(404).json({ error: "Lead not found" });
    res.json(maskLeadForCaller(lead, req.user));
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to fetch lead" });
  }
});

// POST /api/leads/:id/unlock - BDE unlocks contact details
leadsRouter.post("/:id/unlock", authorize("bde", "admin", "support_admin"), async (req, res) => {
  try {
    const { bde } = req.body;
    const resolvedBde = req.user.role === "bde" ? (req.user.name || bde) : bde;
    if (!resolvedBde) return res.status(400).json({ error: "bde name is required" });
    const result = await leadService.unlockLead(req.params.id, resolvedBde);
    res.json({ message: "Lead unlocked successfully", lead: result });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message || "Failed to unlock lead" });
  }
});

// PATCH /api/leads/:id - Update stage, notes, follow-up date (BDE/Admin) or resubmit rejected lead (RA)
leadsRouter.patch("/:id", authorize("bde", "ra", "admin", "support_admin"), async (req, res) => {
  try {
    const callerRole = req.user.role;
    let payload = req.body || {};

    if (callerRole === "bde") {
      const allowedKeys = [
        "stage",
        "notes",
        "note",
        "followUpDate",
        "followUpOn",
        "followUpDone",
        "adminReminded",
        "followUp",
      ];
      payload = Object.fromEntries(
        Object.entries(payload).filter(([k]) => allowedKeys.includes(k)),
      );
      if (Object.keys(payload).length === 0) {
        return res.status(403).json({
          error: "BDEs can only update pipeline stage, notes, and follow-up details.",
        });
      }
    } else if (callerRole === "ra") {
      const existing = await leadService.getLeadById(req.params.id);
      if (!existing) {
        return res.status(404).json({ error: "Lead not found" });
      }
      if (existing.status !== "rejected") {
        return res.status(403).json({
          error: "Research Analysts can only resubmit rejected leads.",
        });
      }
      if (payload.status !== undefined && payload.status !== "pending") {
        return res.status(403).json({
          error: "Research Analysts cannot directly approve leads.",
        });
      }
    }

    const result = await leadService.updateLead(req.params.id, payload);
    res.json({ message: "Lead updated successfully", lead: result });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message || "Failed to update lead" });
  }
});
