import mongoose from "mongoose";
import { getDbStatus } from "../config/db.js";
import { leadStore } from "../models/store.js";
import { Lead } from "../models/Lead.js";
import { Batch } from "../models/Batch.js";
import { User } from "../models/User.js";
import { CreditTransaction } from "../models/CreditTransaction.js";
import { DownloadRequest } from "../models/DownloadRequest.js";
import { Notification } from "../models/Notification.js";

function buildReviewNotifications(leads = [], outcome, reviewedBy = "Master Admin", reason = "") {
  const byUploader = new Map();
  for (const l of leads) {
    const uploader = l?.uploaderName || (typeof l?.uploadedBy === "string" ? l.uploadedBy : l?.uploadedBy?.name) || "";
    if (!uploader || uploader.toLowerCase() === "research analyst") continue;
    const arr = byUploader.get(uploader) || [];
    arr.push(l);
    byUploader.set(uploader, arr);
  }
  const now = Date.now();
  const notifs = [];
  for (const [uploader, items] of byUploader.entries()) {
    const sample = items[0]?.company || items[0]?.contact || "Lead";
    const key = uploader.toLowerCase().replace(/\s+/g, "_");
    if (outcome === "approved") {
      notifs.push({
        id: `approve_${now}_${key}`,
        type: "lead_approved",
        role: "ra",
        targetUser: uploader,
        leadId: items.length === 1 ? (items[0]._id?.toString() || items[0].id) : undefined,
        company: sample,
        title:
          items.length === 1
            ? `Lead approved by ${reviewedBy}: ${sample}`
            : `${items.length} leads approved by ${reviewedBy}`,
        message:
          items.length === 1
            ? `${sample} passed verification and is ready for BDE allocation.`
            : `${items.length} submitted leads passed verification and are ready for BDE allocation.`,
        tone: "green",
        actionUrl: "/ra/status?tab=approved",
        actionLabel: "Approval Status",
      });
    } else if (outcome === "rejected") {
      notifs.push({
        id: `reject_${now}_${key}`,
        type: "lead_rejected",
        role: "ra",
        targetUser: uploader,
        leadId: items.length === 1 ? (items[0]._id?.toString() || items[0].id) : undefined,
        company: sample,
        urgent: true,
        title:
          items.length === 1
            ? `Lead rejected by ${reviewedBy}: ${sample}`
            : `${items.length} leads rejected by ${reviewedBy}`,
        message: `Reason: ${reason || "Needs correction"}. Open Rejected Leads to correct and resubmit.`,
        tone: "red",
        actionUrl: "/ra/rejected",
        actionLabel: "Review Rejected",
      });
    }
  }
  return notifs;
}

async function saveMongoNotifications(list = []) {
  const valid = (Array.isArray(list) ? list : [list]).filter((n) => n && n.title && n.role);
  if (valid.length === 0) return [];
  const normalized = leadStore.addNotifications(valid);
  if (getDbStatus()) {
    try {
      await Notification.bulkWrite(
        normalized.map((n) => ({
          updateOne: {
            filter: { id: String(n.id) },
            update: { $set: n },
            upsert: true,
          },
        })),
      );
    } catch (err) {
      console.warn("[leadService.saveMongoNotifications] Mongo error:", err.message);
    }
  }
  return normalized;
}

// Helper to convert Mongo document into standard frontend shape
function mapLead(l) {
  const obj = l.toObject ? l.toObject() : l;
  const populatedUploader =
    obj.uploadedBy && typeof obj.uploadedBy === "object" && obj.uploadedBy.name
      ? obj.uploadedBy.name
      : null;
  const rawUploaderName =
    obj.uploaderName &&
    obj.uploaderName.trim().toLowerCase() !== "research analyst"
      ? obj.uploaderName.trim()
      : null;
  const uploaderName = rawUploaderName || populatedUploader || obj.uploaderName;
  return {
    ...obj,
    id: obj._id ? obj._id.toString() : obj.id,
    uploadedBy: populatedUploader || (typeof obj.uploadedBy === "string" ? obj.uploadedBy : uploaderName),
    uploaderName,
    category: obj.category || "Students / Education",
    country: obj.country || "India",
    stateCity: obj.stateCity || obj.location || "",
    companyAddress: obj.companyAddress || "",
    website: obj.website || "",
    linkedin: obj.linkedin || "",
    description: obj.description || obj.notes || "",
    uploadedOn: obj.uploadedOn ? new Date(obj.uploadedOn).toISOString().split("T")[0] : "",
    reviewedOn: obj.reviewedOn ? new Date(obj.reviewedOn).toISOString().split("T")[0] : null,
    approvedAt: obj.approvedAt
      ? new Date(obj.approvedAt).toISOString()
      : obj.status === "approved" && obj.reviewedOn
        ? new Date(obj.reviewedOn).toISOString()
        : undefined,
    approvedBy: obj.approvedBy || undefined,
    rejectedAt: obj.rejectedAt
      ? new Date(obj.rejectedAt).toISOString()
      : obj.status === "rejected" && obj.reviewedOn
        ? new Date(obj.reviewedOn).toISOString()
        : undefined,
    rejectedBy: obj.rejectedBy || undefined,

    followUpDate: obj.followUpDate ? new Date(obj.followUpDate).toISOString().split("T")[0] : undefined,
    followUpDone: Boolean(obj.followUpDone),
    adminReminded: Boolean(obj.adminReminded),
    adminRemindNote: obj.adminRemindNote || undefined,
    assignedOn: obj.assignedOn ? new Date(obj.assignedOn).toISOString().split("T")[0] : undefined,
    assignedBy: obj.assignedBy || undefined,
    unlockedAt: obj.unlockedAt
      ? new Date(obj.unlockedAt).toISOString()
      : Array.isArray(obj.unlockHistory) && obj.unlockHistory[0]?.unlockedAt
        ? new Date(obj.unlockHistory[0].unlockedAt).toISOString()
        : undefined,
    unlockHistory: Array.isArray(obj.unlockHistory)
      ? obj.unlockHistory.map((h) => ({
          bdeName: h?.bdeName || "",
          unlockedAt: h?.unlockedAt ? new Date(h.unlockedAt).toISOString() : undefined,
        }))
      : [],
    unlockedBy: Array.isArray(obj.unlockedBy)
      ? obj.unlockedBy.map((u) => {
          if (u && typeof u === "object") {
            return u.name || u._id?.toString() || String(u);
          }
          return String(u);
        })
      : [],
    assignedBdes: (() => {
      const seen = new Set();
      const out = [];
      for (const name of [
        obj.assignedName,
        ...(Array.isArray(obj.assignedBdes) ? obj.assignedBdes : []),
      ]) {
        const clean = typeof name === "string" ? name.trim() : "";
        if (!clean) continue;
        const key = clean.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          out.push(clean);
        }
      }
      return out;
    })(),

  };
}

/**
 * Backfill missing unlockHistory / unlockedAt timestamps on mapped leads from
 * immutable CreditTransaction ("unlock") records so legacy unlocked leads preserve
 * the exact timestamp when the original BDE unlocked/viewed them.
 */
async function attachUnlockHistoryFromTransactions(mappedLeads) {
  if (!Array.isArray(mappedLeads) || mappedLeads.length === 0 || !getDbStatus()) {
    return mappedLeads;
  }

  const missingIds = [];
  for (const lead of mappedLeads) {
    if (!lead || !Array.isArray(lead.unlockedBy) || lead.unlockedBy.length === 0) {
      continue;
    }
    const existingNames = new Set(
      (Array.isArray(lead.unlockHistory) ? lead.unlockHistory : [])
        .filter((h) => h?.bdeName && h?.unlockedAt)
        .map((h) => String(h.bdeName).trim().toLowerCase()),
    );
    const missingViewer = lead.unlockedBy.some(
      (name) => name && !existingNames.has(String(name).trim().toLowerCase()),
    );
    if ((!lead.unlockedAt || missingViewer) && mongoose.Types.ObjectId.isValid(lead.id)) {
      missingIds.push(lead.id);
    }
  }

  if (missingIds.length === 0) return mappedLeads;

  try {
    const txDocs = await CreditTransaction.find({
      type: "unlock",
      leadId: { $in: missingIds },
    })
      .sort({ createdAt: 1 })
      .lean();

    const txByLeadId = new Map();
    for (const tx of txDocs) {
      if (!tx?.leadId || !tx?.createdAt) continue;
      const key = String(tx.leadId);
      const list = txByLeadId.get(key) || [];
      list.push(tx);
      txByLeadId.set(key, list);
    }

    return mappedLeads.map((lead) => {
      const txList = txByLeadId.get(String(lead.id));
      if (!txList || txList.length === 0) return lead;

      const history = Array.isArray(lead.unlockHistory)
        ? lead.unlockHistory.filter((h) => h && (h.bdeName || h.unlockedAt))
        : [];
      const seenNames = new Set(
        history
          .filter((h) => h.bdeName && h.unlockedAt)
          .map((h) => String(h.bdeName).trim().toLowerCase()),
      );

      for (const tx of txList) {
        const bdeName = String(tx.bdeName || "").trim();
        const key = bdeName.toLowerCase();
        if (!bdeName || seenNames.has(key)) continue;
        seenNames.add(key);
        history.push({
          bdeName,
          unlockedAt: new Date(tx.createdAt).toISOString(),
        });
      }

      history.sort(
        (a, b) =>
          new Date(a.unlockedAt || 0).getTime() -
          new Date(b.unlockedAt || 0).getTime(),
      );

      return {
        ...lead,
        unlockedAt: lead.unlockedAt || history[0]?.unlockedAt,
        unlockHistory: history,
      };
    });
  } catch (err) {
    console.warn("[leadService.attachUnlockHistory] Query note:", err.message);
    return mappedLeads;
  }
}

export const leadService = {
  async getLeads(query = {}) {
    if (!getDbStatus()) {
      const res = leadStore.getLeads(query);
      return {
        total: res.total,
        leads: res.items,
        limit: res.limit,
        offset: res.offset,
      };
    }

    try {
      const filter = {};
      if (query.status && query.status !== "all") filter.status = query.status;
      if (query.source && query.source !== "all") filter.source = query.source;
      if (query.category && query.category !== "all") filter.category = query.category;
      if (query.researcher && query.researcher !== "all") {
        filter.$or = [{ uploaderName: query.researcher }, { uploadedBy: query.researcher }];
      }
      if (query.assignedBde && query.assignedBde !== "all") {
        const bdeReg = new RegExp(`^${query.assignedBde}$`, "i");
        filter.$or = [
          { assignedName: bdeReg },
          { assignedTo: query.assignedBde },
          { assignedBdes: bdeReg },
        ];
      }
      if (query.search) {
        const reg = new RegExp(query.search, "i");
        filter.$or = [{ company: reg }, { contact: reg }, { phone: reg }, { email: reg }];
      }

      const limit = query.limit || 50;
      const offset = query.offset || 0;

      const [total, leads] = await Promise.all([
        Lead.countDocuments(filter),
        Lead.find(filter)
          .populate("unlockedBy", "name email")
          .populate("uploadedBy", "name email")
          .sort({ createdAt: -1 })
          .skip(offset)
          .limit(limit),
      ]);

      const mappedLeads = await attachUnlockHistoryFromTransactions(
        leads.map(mapLead),
      );

      return {
        total,
        leads: mappedLeads,
        limit,
        offset,
      };
    } catch (err) {
      console.warn("[leadService.getLeads] Falling back to store:", err.message);
      const res = leadStore.getLeads(query);
      return { total: res.total, leads: res.items, limit: res.limit, offset: res.offset };
    }
  },

  async getLeadById(id) {
    if (!getDbStatus()) {
      return leadStore.getLeadById(id);
    }

    try {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return leadStore.getLeadById(id);
      }
      const lead = await Lead.findById(id)
        .populate("unlockedBy", "name email")
        .populate("uploadedBy", "name email");
      if (!lead) return leadStore.getLeadById(id);
      const [enriched] = await attachUnlockHistoryFromTransactions([mapLead(lead)]);
      return enriched;
    } catch (err) {
      return leadStore.getLeadById(id);
    }
  },

  async approveLeads(ids, reviewedBy = "Master Admin") {
    // Always update store
    const storeRes = leadStore.approveLeads(ids, reviewedBy);
    const now = new Date();

    if (getDbStatus()) {
      try {
        const objectIds = ids.filter((id) => mongoose.Types.ObjectId.isValid(id));
        if (objectIds.length > 0) {
          const matchedLeads = await Lead.find({ _id: { $in: objectIds } })
            .populate("uploadedBy", "name")
            .lean();
          const newlyApproved = matchedLeads.filter((l) => l.status !== "approved");
          const result = await Lead.updateMany(
            { _id: { $in: objectIds } },
            {
              $set: {
                status: "approved",
                reviewedOn: now,
                approvedAt: now,
                approvedBy: reviewedBy,
              },
              $unset: {
                rejectionReason: 1,
                rejectedAt: 1,
                rejectedBy: 1,
              },
            }
          );
          if (newlyApproved.length > 0) {
            await saveMongoNotifications(
              buildReviewNotifications(newlyApproved, "approved", reviewedBy),
            );
          }
          return {
            modifiedCount: result.modifiedCount,
            approvedIds: ids,
            approvedAt: now.toISOString(),
            approvedBy: reviewedBy,
          };
        }
      } catch (err) {
        console.warn("[leadService.approveLeads] Mongo error:", err.message);
      }
    }

    return storeRes;
  },

  async rejectLeads(ids, reason, reviewedBy = "Master Admin") {
    const storeRes = leadStore.rejectLeads(ids, reason, reviewedBy);
    const now = new Date();

    if (getDbStatus()) {
      try {
        const objectIds = ids.filter((id) => mongoose.Types.ObjectId.isValid(id));
        if (objectIds.length > 0) {
          const matchedLeads = await Lead.find({ _id: { $in: objectIds } })
            .populate("uploadedBy", "name")
            .lean();
          const newlyRejected = matchedLeads.filter((l) => l.status !== "rejected");
          const result = await Lead.updateMany(
            { _id: { $in: objectIds } },
            {
              $set: {
                status: "rejected",
                rejectionReason: reason,
                reviewedOn: now,
                rejectedAt: now,
                rejectedBy: reviewedBy,
              },
              $unset: {
                approvedAt: 1,
                approvedBy: 1,
              },
              $push: { rejectionHistory: { reason, rejectedOn: now } },
            }
          );
          if (newlyRejected.length > 0) {
            await saveMongoNotifications(
              buildReviewNotifications(newlyRejected, "rejected", reviewedBy, reason),
            );
          }
          return {
            modifiedCount: result.modifiedCount,
            rejectedIds: ids,
            reason,
            rejectedAt: now.toISOString(),
            rejectedBy: reviewedBy,
          };
        }
      } catch (err) {
        console.warn("[leadService.rejectLeads] Mongo error:", err.message);
      }
    }

    return storeRes;
  },

  async allocateCredits(bdeIdentifier, amount) {
    const numAmount = Number(amount);
    const storeRes = leadStore.allocateCredits(bdeIdentifier, numAmount);

    if (getDbStatus()) {
      try {
        let user;
        if (mongoose.Types.ObjectId.isValid(bdeIdentifier)) {
          user = await User.findById(bdeIdentifier);
        } else {
          user = await User.findOne({ name: bdeIdentifier, role: "bde" });
        }

        if (user) {
          user.credits = (user.credits || 0) + numAmount;
          await user.save();

          await CreditTransaction.updateMany(
            { bdeName: user.name, type: "request", status: "pending" },
            { $set: { status: "approved" } },
          );
          await CreditTransaction.create({
            bdeId: user._id,
            bdeName: user.name,
            amount: numAmount,
            type: "allocation",
            status: "completed",
            balanceAfter: user.credits,
            description: `Manual allocation of ${numAmount} credits by Admin`,
          });
          await saveMongoNotifications([
            {
              id: `credit_alloc_${Date.now()}_${user.name.toLowerCase().replace(/\s+/g, "_")}`,
              type: "credits_allocated",
              role: "bde",
              targetUser: user.name,
              targetEmail: user.email,
              title: `${numAmount} credits allocated to your account`,
              message: `Master Admin added ${numAmount} credits for unlocking lead contacts.`,
              tone: "green",
              actionUrl: "/bde/credits",
              actionLabel: "Credit Usage",
            },
          ]);
        }
      } catch (err) {
        console.warn("[leadService.allocateCredits] Mongo error:", err.message);
      }
    }

    return storeRes;
  },

  async assignLeads(leadIds, bdeName, assignedBy = "Master Admin") {
    const storeRes = leadStore.assignLeads(leadIds, bdeName, assignedBy);

    if (getDbStatus()) {
      try {
        const user = await User.findOne({ name: bdeName, role: "bde" });
        const objectIds = leadIds.filter((id) => mongoose.Types.ObjectId.isValid(id));
        if (objectIds.length > 0) {
          // Ensure existing assignedName is preserved in assignedBdes before adding the new BDE
          const existingDocs = await Lead.find({ _id: { $in: objectIds } })
            .select("_id assignedName")
            .lean();
          const backfillOps = existingDocs
            .filter((d) => d.assignedName && String(d.assignedName).trim())
            .map((d) => ({
              updateOne: {
                filter: { _id: d._id },
                update: { $addToSet: { assignedBdes: String(d.assignedName).trim() } },
              },
            }));
          if (backfillOps.length > 0) {
            await Lead.bulkWrite(backfillOps);
          }
          // Add BDE to assignedBdes for all matching leads, update assignedOn & assignedBy
          await Lead.updateMany(
            { _id: { $in: objectIds } },
            {
              $set: { assignedOn: new Date(), assignedBy },
              $addToSet: { assignedBdes: bdeName },
            }
          );
          // Only set assignedName/assignedTo if the lead is not yet assigned to anyone
          const result = await Lead.updateMany(
            {
              _id: { $in: objectIds },
              $or: [{ assignedName: { $exists: false } }, { assignedName: null }, { assignedName: "" }],
            },
            {
              $set: {
                assignedTo: user ? user._id : null,
                assignedName: bdeName,
              },
            }
          );
          const assignedLeads = await Lead.find({ _id: { $in: objectIds } }).lean();
          const bdeLower = String(bdeName).toLowerCase();
          await saveMongoNotifications(
            assignedLeads.map((l) => {
              const companyName = l.company || l.contact || "Lead";
              const contactInfo = l.company && l.contact ? ` (${l.contact})` : "";
              return {
                id: `alloc_${l._id.toString()}_${bdeLower}`,
                type: "lead_allocated",
                role: "bde",
                targetUser: bdeName,
                targetEmail: user?.email || "",
                leadId: l._id.toString(),
                company: companyName,
                title: `New lead assigned by ${assignedBy}: ${companyName}`,
                message: `${assignedBy} allocated ${companyName}${contactInfo} to you. Open My Leads to unlock and follow up.`,
                tone: "blue",
                actionUrl: "/bde/leads",
                actionLabel: "My Leads",
              };
            }),
          );
          return {
            modifiedCount: result.modifiedCount,
            bde: bdeName,
            leadIds,
          };
        }
      } catch (err) {
        console.warn("[leadService.assignLeads] Mongo error:", err.message);
      }
    }

    return storeRes;
  },

  async uploadBatch(batchInfo, rows = []) {
    const storeRes = leadStore.addBatch(batchInfo, rows);

    if (getDbStatus()) {
      try {
        const batchId = batchInfo.id || `BATCH-${Date.now()}`;
        const category = batchInfo.category || "Students / Education";
        const rawUploader =
          batchInfo.uploadedBy ||
          batchInfo.uploaderName ||
          batchInfo.researcher ||
          "";
        const uploaderName =
          rawUploader.trim() &&
          rawUploader.trim().toLowerCase() !== "research analyst"
            ? rawUploader.trim()
            : "Research Analyst";
        const batch = await Batch.create({
          batchId,
          fileName: batchInfo.fileName || "leads_upload.xlsx",
          uploaderName,
          category,
          totalRows: rows.length,
          pendingCount: rows.length,
          status: "pending",
        });

        const leadsToInsert = rows.map((r) => ({
            company: ["Student/Corporate training", "Health insurance"].includes(
              r.category || category,
            )
              ? null
              : r.company || "Unknown Company",
          contact: r.contact || "Unknown Contact",
          designation: r.designation || "Decision Maker",
          email: r.email || "",
          phone: r.phone || "",
          country: ["Student/Corporate training", "Health insurance"].includes(
            r.category || category,
          )
            ? null
            : r.country || "India",
          stateCity: r.stateCity || r.location || "",
          companyAddress: r.companyAddress || "",
          website: r.website || "",
          linkedin: r.linkedin || "",
          description: r.description || r.notes || "",
          location: r.stateCity || r.location || "Hyderabad",
          industry: r.industry || "Information Technology",
          source: r.source || "Excel Upload",
          category: r.category || category,
          batchId,
          uploaderName,
          status: "pending",
          stage: "new",
        }));

        let insertedLeads = [];
        if (leadsToInsert.length > 0) {
          const insertedDocs = await Lead.insertMany(leadsToInsert);
          insertedLeads = insertedDocs.map(mapLead);
          await saveMongoNotifications([
            {
              id: `batch_${batchId}`,
              type: "batch_uploaded",
              role: "admin",
              batchId,
              title:
                leadsToInsert.length === 1
                  ? `1 lead uploaded by ${uploaderName} awaiting review`
                  : `${leadsToInsert.length} leads uploaded by ${uploaderName} awaiting review`,
              message: `${batchInfo.fileName || "Upload"} · Category: ${category}. Open Leads Review to approve or reject.`,
              tone: "blue",
              actionUrl: "/leads-review",
              actionLabel: "Review Leads",
            },
          ]);
        }

        return {
          batch: batch.toObject(),
          insertedCount: leadsToInsert.length,
          leads: insertedLeads,
        };
      } catch (err) {
        console.warn("[leadService.uploadBatch] Mongo error:", err.message);
      }
    }

    return storeRes;
  },

  async getBatches() {
    if (!getDbStatus()) {
      return leadStore.getBatches();
    }
    try {
      const batches = await Batch.find().sort({ uploadedOn: -1 });
      return batches.map((b) => b.toObject());
    } catch {
      return leadStore.getBatches();
    }
  },

  async getKpis() {
    if (!getDbStatus()) {
      return leadStore.getKpis();
    }
    try {
      const [total, pending, approved, rejected, bdes] = await Promise.all([
        Lead.countDocuments(),
        Lead.countDocuments({ status: "pending" }),
        Lead.countDocuments({ status: "approved" }),
        Lead.countDocuments({ status: "rejected" }),
        User.find({ role: "bde" }),
      ]);

      let creditsAllocated = 0;
      let creditsUsed = 0;
      for (const b of bdes) {
        creditsAllocated += (b.credits || 0) + (b.creditsUsed || 0);
        creditsUsed += b.creditsUsed || 0;
      }

      return {
        total,
        pending,
        approved,
        rejected,
        creditsAllocated,
        creditsUsed,
        availableCredits: Math.max(0, creditsAllocated - creditsUsed),
        utilization: creditsAllocated === 0 ? 0 : Math.round((creditsUsed / creditsAllocated) * 100),
      };
    } catch {
      return leadStore.getKpis();
    }
  },

  async getCredits() {
    if (!getDbStatus()) {
      const credits = leadStore.getCredits();
      const bdes = leadStore.getBdes();
      return {
        allocated: credits.allocated,
        used: credits.used,
        bdes,
      };
    }
    try {
      const bdes = await User.find({ role: "bde" }).select("-password");
      let totalAllocated = 0;
      let totalUsed = 0;
      const bdeList = bdes.map((u) => {
        const allocated = (u.credits || 0) + (u.creditsUsed || 0);
        const used = u.creditsUsed || 0;
        totalAllocated += allocated;
        totalUsed += used;
        return {
          bde: u.name,
          name: u.name,
          allocated,
          used,
          available: u.credits,
        };
      });
      return {
        allocated: totalAllocated,
        used: totalUsed,
        bdes: bdeList,
      };
    } catch {
      return leadStore.getCredits();
    }
  },

  async getBdes() {
    if (!getDbStatus()) {
      return leadStore.getBdes();
    }
    try {
      const bdes = await User.find({ role: "bde" }).select("-password");
      return bdes.map((u) => ({
        bde: u.name,
        name: u.name,
        allocated: (u.credits || 0) + (u.creditsUsed || 0),
        used: u.creditsUsed || 0,
        available: u.credits || 0,
      }));
    } catch {
      return leadStore.getBdes();
    }
  },

  async getTeam() {
    if (!getDbStatus()) {
      return leadStore.getTeam();
    }
    try {
      const users = await User.find().select("-password").sort({ name: 1 });
      if (users.length === 0) return leadStore.getTeam();
      return users.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        phone: u.phone || "+91 90000 00000",
        role:
          u.role === "admin"
            ? "Master Admin"
            : u.role === "support_admin"
              ? "Support Admin"
              : u.role === "ra"
                ? "Research Analyst"
                : "BDE",
        credits: u.credits,
        creditsUsed: u.creditsUsed,
        allowDownload: Boolean(u.allowDownload),
        active: u.active,
      }));
    } catch {
      return leadStore.getTeam();
    }
  },

  async addTeamMember(member) {
    const storeMember = leadStore.addTeamMember(member);
    if (getDbStatus()) {
      try {
        const lowerRole = (member.role || "").toLowerCase();
        const roleSlug =
          lowerRole === "support_admin" || lowerRole.includes("support")
            ? "support_admin"
            : lowerRole.includes("admin")
              ? "admin"
              : lowerRole.includes("ra") || lowerRole.includes("analyst") || lowerRole.includes("research")
                ? "ra"
                : "bde";

        await User.create({
          name: member.name,
          email: member.email.toLowerCase(),
          phone: member.phone || "",
          password: member.password || "Password@123",
          role: roleSlug,
          allowDownload:
            roleSlug === "support_admin" ? Boolean(member.allowDownload) : false,
          category:
            member.category ||
            member.department ||
            "Student/Corporate training",
          department:
            member.department ||
            member.category ||
            (roleSlug === "bde"
              ? "Business Development"
              : roleSlug === "support_admin"
                ? "Operations Administration"
                : "Market Research"),
          active: (member.status || "Active").toLowerCase() === "active",
          credits: roleSlug === "bde" ? 500 : 0,
        });
      } catch (err) {
        console.warn("[leadService.addTeamMember] Mongo error:", err.message);
      }
    }
    return storeMember;
  },

  async updateMemberDownloadPermission(memberIdOrEmail, allowDownload) {
    let storeMember = null;
    try {
      storeMember = leadStore.updateMemberDownloadPermission(
        memberIdOrEmail,
        allowDownload,
      );
    } catch {
      // Member may exist only in MongoDB
    }

    if (getDbStatus()) {
      try {
        const query = mongoose.Types.ObjectId.isValid(memberIdOrEmail)
          ? { _id: memberIdOrEmail }
          : { email: String(memberIdOrEmail).toLowerCase() };
        const updated = await User.findOneAndUpdate(
          query,
          { $set: { allowDownload: Boolean(allowDownload) } },
          { returnDocument: "after" },
        ).select("-password");
        if (updated) {
          if (updated.role === "support_admin") {
            await saveMongoNotifications([
              {
                id: `dl_perm_${Date.now()}_${updated.email}`,
                type: "download_permission_updated",
                role: "admin",
                targetRole: "support_admin",
                targetUser: updated.name,
                targetEmail: updated.email,
                title: Boolean(updated.allowDownload)
                  ? "Direct lead download permission enabled"
                  : "Direct lead download permission disabled",
                message: Boolean(updated.allowDownload)
                  ? "Master Admin granted direct report export permission without approval requests."
                  : "Master Admin updated your export permission to require Master approval.",
                tone: Boolean(updated.allowDownload) ? "green" : "amber",
                actionUrl: "/reports",
                actionLabel: "Open Reports",
              },
            ]);
          }
          return {
            id: updated._id.toString(),
            name: updated.name,
            email: updated.email,
            allowDownload: Boolean(updated.allowDownload),
          };
        }
      } catch (err) {
        console.warn(
          "[leadService.updateMemberDownloadPermission] Mongo error:",
          err.message,
        );
      }
    }

    if (!storeMember) {
      throw Object.assign(new Error("Team member not found"), {
        statusCode: 404,
      });
    }
    return storeMember;
  },

  async unlockLead(leadId, bdeName) {
    let storeLead = null;
    try {
      storeLead = leadStore.unlockLead(leadId, bdeName);
    } catch (err) {
      if (err.message !== "Lead not found") {
        throw Object.assign(err, { statusCode: 400 });
      }
    }

    let mongoLead = null;
    if (getDbStatus() && mongoose.Types.ObjectId.isValid(leadId)) {
      const lead = await Lead.findById(leadId);
      const escapedBde = String(bdeName).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const user = await User.findOne({
        name: new RegExp(`^${escapedBde}$`, "i"),
        role: "bde",
      });

      if (lead) {
        if (user) {
          lead.unlockedBy = lead.unlockedBy || [];
          const userIdStr = user._id.toString();
          const alreadyUnlocked = lead.unlockedBy.some(
            (u) => (u._id ? u._id.toString() : u.toString()) === userIdStr
          );

          if (!alreadyUnlocked) {
            if ((user.credits || 0) < 1) {
              throw Object.assign(new Error("Insufficient credits to unlock contact."), {
                statusCode: 400,
              });
            }
            const unlockedAt = new Date();
            user.credits -= 1;
            user.creditsUsed = (user.creditsUsed || 0) + 1;
            await user.save();

            lead.unlockedBy.push(user._id);
            lead.unlockedAt = lead.unlockedAt || unlockedAt;
            lead.unlockHistory = lead.unlockHistory || [];
            lead.unlockHistory.push({
              bdeId: user._id,
              bdeName: user.name,
              unlockedAt,
            });
            await lead.save();

            await CreditTransaction.create({
              bdeId: user._id,
              bdeName: user.name,
              amount: -1,
              type: "unlock",
              balanceAfter: user.credits,
              leadId: lead._id,
              leadCompany: lead.company,
              description: `Unlocked lead ${lead.company} (-1 credit)`,
            });
          }
        }
        const populated = await Lead.findById(leadId).populate("unlockedBy", "name email");
        const [enriched] = await attachUnlockHistoryFromTransactions([
          mapLead(populated || lead),
        ]);
        mongoLead = enriched;
      }
    }

    if (!storeLead && !mongoLead) {
      throw Object.assign(new Error("Lead not found"), { statusCode: 404 });
    }

    return storeLead || mongoLead;
  },

  async updateLead(leadId, updates) {
    let storeLead = null;
    try {
      storeLead = leadStore.updateLead(leadId, updates);
    } catch (err) {
      if (err.message !== "Lead not found") {
        throw err;
      }
    }

    const cleanUpdates = {};
    for (const [k, v] of Object.entries(updates || {})) {
      if (v !== undefined && k !== "_id" && k !== "id") {
        cleanUpdates[k] = v;
      }
    }

    let mongoLead = null;
    if (getDbStatus() && mongoose.Types.ObjectId.isValid(leadId)) {
      const prev = await Lead.findById(leadId).populate("uploadedBy", "name").lean();
      const updated = await Lead.findByIdAndUpdate(
        leadId,
        { $set: cleanUpdates },
        { returnDocument: "after" }
      ).populate("unlockedBy", "name email");
      if (updated) {
        const [enriched] = await attachUnlockHistoryFromTransactions([
          mapLead(updated),
        ]);
        mongoLead = enriched;
        const leadLabel = updated.company || updated.contact || "Lead";
        const uploader =
          updated.uploaderName ||
          (typeof prev?.uploadedBy === "object" ? prev.uploadedBy?.name : prev?.uploadedBy) ||
          "";
        if (prev?.status === "rejected" && cleanUpdates.status === "pending") {
          await saveMongoNotifications([
            {
              id: `resubmit_${updated._id.toString()}_${Date.now()}`,
              type: "lead_resubmitted",
              role: "admin",
              leadId: updated._id.toString(),
              company: leadLabel,
              title: `Resubmitted lead awaiting review: ${leadLabel}`,
              message: `${uploader || "Research Analyst"} corrected and resubmitted ${leadLabel} for verification.`,
              tone: "amber",
              actionUrl: "/leads-review",
              actionLabel: "Review Leads",
            },
          ]);
        } else if (prev?.status !== "approved" && cleanUpdates.status === "approved") {
          await saveMongoNotifications(
            buildReviewNotifications([updated], "approved", cleanUpdates.approvedBy || "Master Admin"),
          );
        } else if (prev?.status !== "rejected" && cleanUpdates.status === "rejected") {
          await saveMongoNotifications(
            buildReviewNotifications(
              [updated],
              "rejected",
              cleanUpdates.rejectedBy || "Master Admin",
              cleanUpdates.rejectionReason,
            ),
          );
        } else if (
          cleanUpdates.stage &&
          cleanUpdates.stage !== prev?.stage &&
          [
            "Interested",
            "Connected - Interested",
            "Connected – Interested",
            "Meeting Scheduled",
            "Converted",
          ].includes(cleanUpdates.stage)
        ) {
          const actor = updated.assignedName || "BDE";
          await saveMongoNotifications([
            {
              id: `stage_${updated._id.toString()}_${Date.now()}`,
              type: "pipeline_update",
              role: "admin",
              leadId: updated._id.toString(),
              company: leadLabel,
              title: `${actor} moved ${leadLabel} to ${cleanUpdates.stage}`,
              message: `Pipeline update recorded for ${leadLabel}.`,
              tone: "green",
              actionUrl: "/operations",
              actionLabel: "View Operations",
            },
          ]);
        }
      }
    }

    if (!storeLead && !mongoLead) {
      throw Object.assign(new Error("Lead not found"), { statusCode: 404 });
    }

    return storeLead || mongoLead;
  },

  async requestCredits(bdeName, amount, reason) {
    const req = leadStore.requestCredits(bdeName, amount, reason);
    if (getDbStatus()) {
      try {
        const user = await User.findOne({ name: bdeName, role: "bde" }).lean();
        if (user) {
          await CreditTransaction.create({
            bdeId: user._id,
            bdeName: user.name,
            amount: Number(amount),
            type: "request",
            status: "pending",
            balanceAfter: user.credits || 0,
            description: reason || "Credit top-up request",
          });
        }
      } catch (err) {
        console.warn("[leadService.requestCredits] CreditTransaction note:", err.message);
      }
      await saveMongoNotifications([
        {
          id: `cred_req_${req.id}`,
          type: "credit_request",
          role: "admin",
          title: `Credit top-up requested by ${bdeName} (${amount} credits)`,
          message: `${bdeName} requested ${amount} credits. Reason: ${reason || "Credit top-up request"}`,
          tone: "amber",
          actionUrl: "/credits",
          actionLabel: "Approve Top-Up",
        },
      ]);
    }
    return req;
  },

  async getDownloadRequests() {
    if (getDbStatus()) {
      try {
        const docs = await DownloadRequest.find().sort({ createdAt: -1 }).lean();
        if (docs.length > 0) {
          return docs.map((d) => ({
            ...d,
            id: d._id.toString(),
          }));
        }
      } catch (err) {
        console.warn("[leadService.getDownloadRequests] Mongo error:", err.message);
      }
    }
    return leadStore.getDownloadRequests();
  },

  async createDownloadRequest(payload) {
    if (getDbStatus()) {
      try {
        const todayLocal = new Date().toISOString().slice(0, 10);
        const doc = await DownloadRequest.create({
          ...payload,
          reason: (payload?.reason || "").trim() || "Lead data export request",
          status: "pending",
          requestedOn: todayLocal,
        });
        const created = { ...doc.toObject(), id: doc._id.toString() };
        await saveMongoNotifications([
          {
            id: `dl_req_${created.id}`,
            type: "download_request",
            role: "admin",
            targetRole: "master_admin",
            requestId: created.id,
            title: `Download permission requested by ${created.requestedBy}`,
            message: `${created.requestedBy} requested export from ${created.sourcePage} (${created.recordCount} records). Reason: ${created.reason}`,
            tone: "amber",
            actionUrl: "/notifications?tab=downloads",
            actionLabel: "Review Request",
          },
        ]);
        return created;
      } catch (err) {
        console.warn("[leadService.createDownloadRequest] Mongo error:", err.message);
      }
    }
    return leadStore.createDownloadRequest(payload);
  },

  async approveDownloadRequest(requestId, reviewedBy = "Master Admin") {
    let storeReq = null;
    try {
      storeReq = leadStore.approveDownloadRequest(requestId, reviewedBy);
    } catch {
      // May exist only in Mongo
    }

    if (getDbStatus() && mongoose.Types.ObjectId.isValid(requestId)) {
      try {
        const doc = await DownloadRequest.findByIdAndUpdate(
          requestId,
          {
            $set: {
              status: "approved",
              reviewedBy,
              reviewedOn: new Date().toISOString().slice(0, 10),
            },
          },
          { returnDocument: "after" },
        );
        if (doc) {
          const updated = { ...doc.toObject(), id: doc._id.toString() };
          await saveMongoNotifications([
            {
              id: `dl_approved_${updated.id}`,
              type: "download_approved",
              role: "admin",
              targetRole: "support_admin",
              targetUser: updated.requestedBy,
              targetEmail: updated.requestedByEmail || "",
              requestId: updated.id,
              title: `Download request approved for ${updated.sourcePage}`,
              message: `${reviewedBy} approved your 1-time export from ${updated.sourcePage}.`,
              tone: "green",
              actionUrl: "/reports",
              actionLabel: "Open Reports",
            },
          ]);
          return updated;
        }
      } catch (err) {
        console.warn("[leadService.approveDownloadRequest] Mongo error:", err.message);
      }
    }

    if (!storeReq) {
      throw Object.assign(new Error("Download request not found"), { statusCode: 404 });
    }
    return storeReq;
  },

  async rejectDownloadRequest(
    requestId,
    reviewedBy = "Master Admin",
    rejectionReason = "Declined by Master Admin",
  ) {
    let storeReq = null;
    try {
      storeReq = leadStore.rejectDownloadRequest(requestId, reviewedBy, rejectionReason);
    } catch {
      // May exist only in Mongo
    }

    if (getDbStatus() && mongoose.Types.ObjectId.isValid(requestId)) {
      try {
        const doc = await DownloadRequest.findByIdAndUpdate(
          requestId,
          {
            $set: {
              status: "rejected",
              reviewedBy,
              reviewedOn: new Date().toISOString().slice(0, 10),
              rejectionReason: rejectionReason || "Declined by Master Admin",
            },
          },
          { returnDocument: "after" },
        );
        if (doc) {
          const updated = { ...doc.toObject(), id: doc._id.toString() };
          await saveMongoNotifications([
            {
              id: `dl_rejected_${updated.id}`,
              type: "download_rejected",
              role: "admin",
              targetRole: "support_admin",
              targetUser: updated.requestedBy,
              targetEmail: updated.requestedByEmail || "",
              requestId: updated.id,
              title: `Download request declined for ${updated.sourcePage}`,
              message: `${reviewedBy} declined export from ${updated.sourcePage}: ${updated.rejectionReason}`,
              tone: "red",
              actionUrl: "/reports",
              actionLabel: "View Reports",
            },
          ]);
          return updated;
        }
      } catch (err) {
        console.warn("[leadService.rejectDownloadRequest] Mongo error:", err.message);
      }
    }

    if (!storeReq) {
      throw Object.assign(new Error("Download request not found"), { statusCode: 404 });
    }
    return storeReq;
  },

  async consumeDownloadRequest(requestId) {
    let storeReq = null;
    try {
      storeReq = leadStore.consumeDownloadRequest(requestId);
    } catch {
      // May exist only in Mongo
    }

    if (getDbStatus() && mongoose.Types.ObjectId.isValid(requestId)) {
      try {
        const doc = await DownloadRequest.findByIdAndUpdate(
          requestId,
          {
            $set: {
              status: "consumed",
              consumedOn: new Date().toISOString(),
            },
          },
          { returnDocument: "after" },
        );
        if (doc) return { ...doc.toObject(), id: doc._id.toString() };
      } catch (err) {
        console.warn("[leadService.consumeDownloadRequest] Mongo error:", err.message);
      }
    }

    if (!storeReq) {
      throw Object.assign(new Error("Download request not found or not approved"), {
        statusCode: 400,
      });
    }
    return storeReq;
  },

  async getNotifications() {
    if (getDbStatus()) {
      try {
        const docs = await Notification.find()
          .sort({ createdAt: -1 })
          .limit(200)
          .lean();
        if (docs.length > 0) {
          return docs.map((d) => ({
            ...d,
            id: d.id || d._id?.toString(),
          }));
        }
      } catch (err) {
        console.warn("[leadService.getNotifications] Mongo error:", err.message);
      }
    }
    return leadStore.getNotifications();
  },

  async createNotification(payload) {
    const saved = await saveMongoNotifications([payload]);
    return saved[0] || payload;
  },

  async markNotificationsRead(ids = [], userKey = "") {
    const storeCount = leadStore.markNotificationsRead(ids, userKey);
    if (getDbStatus() && userKey && Array.isArray(ids) && ids.length > 0) {
      try {
        const keyLower = String(userKey).trim().toLowerCase();
        const res = await Notification.updateMany(
          { id: { $in: ids.map(String) } },
          { $addToSet: { readBy: keyLower } },
        );
        return Math.max(storeCount, res.modifiedCount || 0);
      } catch (err) {
        console.warn("[leadService.markNotificationsRead] Mongo error:", err.message);
      }
    }
    return storeCount;
  },

  async getFullState() {
    const state = leadStore.getState();

    if (getDbStatus()) {
      try {
        const [leads, batches, bdeUsers, allUsers, notifications, creditTxDocs] = await Promise.all([
          Lead.find()
            .populate("unlockedBy", "name email")
            .populate("uploadedBy", "name email")
            .sort({ createdAt: -1 }),
          Batch.find().sort({ uploadedOn: -1 }),
          User.find({ role: "bde" }),
          User.find().select("-password"),
          this.getNotifications(),
          CreditTransaction.find().sort({ createdAt: -1 }).limit(200).lean(),
        ]);

        let totalAllocated = 0;
        let totalUsed = 0;
        const bdes = bdeUsers.map((b) => {
          const allocated = (b.credits || 0) + (b.creditsUsed || 0);
          const used = b.creditsUsed || 0;
          totalAllocated += allocated;
          totalUsed += used;
          return {
            name: b.name,
            category: b.category || b.department || "",
            allocated,
            used,
          };
        });

        const team = allUsers.map((u) => ({
          id: u._id.toString(),
          name: u.name,
          email: u.email,
          phone: u.phone || "+91 90000 00000",
          category: u.category || u.department || "",
          department: u.department || u.category || "",
          status: u.active === false ? "Inactive" : "Active",
          allowDownload: Boolean(u.allowDownload),
          role:
            u.role === "admin"
              ? "Master Admin"
              : u.role === "support_admin"
                ? "Support Admin"
                : u.role === "ra"
                  ? "Research Analyst"
                  : "BDE",
        }));

        const downloadRequests = await this.getDownloadRequests();
        const mappedLeads = await attachUnlockHistoryFromTransactions(
          leads.map(mapLead),
        );

        const mongoCreditLog =
          Array.isArray(creditTxDocs) && creditTxDocs.length > 0
            ? creditTxDocs.map((tx) => {
                const on = tx.createdAt
                  ? new Date(tx.createdAt).toISOString().slice(0, 10)
                  : new Date().toISOString().slice(0, 10);
                if (tx.type === "request") {
                  return {
                    id: tx._id?.toString(),
                    on,
                    bde: tx.bdeName,
                    kind: tx.status === "approved" ? "Allocated" : "Requested",
                    amount: Math.abs(Number(tx.amount) || 0),
                    note: tx.description || "Credit top-up request",
                    status: tx.status || "pending",
                  };
                }
                if (tx.type === "unlock") {
                  return {
                    id: tx._id?.toString(),
                    on,
                    bde: tx.bdeName,
                    kind: "Used",
                    amount: Math.abs(Number(tx.amount) || 1),
                    leadId: tx.leadId ? tx.leadId.toString() : undefined,
                    note: tx.leadCompany
                      ? `Unlocked ${tx.leadCompany}`
                      : tx.description || "Unlocked lead contact",
                  };
                }
                return {
                  id: tx._id?.toString(),
                  on,
                  bde: tx.bdeName,
                  kind: "Allocation",
                  amount: Math.abs(Number(tx.amount) || 0),
                  note: tx.description || "Credits allocated by Master Admin",
                };
              })
            : state.creditLog;

        return {
          leads: mappedLeads,
          batches: batches.map((b) => {
            const obj = b.toObject ? b.toObject() : b;
            return {
              ...obj,
              id: obj.batchId || obj._id?.toString() || obj.id,
              totalRecords: obj.totalRecords ?? obj.totalRows ?? 0,
              validRecords: obj.validRecords ?? obj.totalRows ?? 0,
              duplicates: obj.duplicates ?? 0,
              invalidRecords: obj.invalidRecords ?? 0,
              approved: obj.approvedCount ?? obj.approved ?? 0,
              rejected: obj.rejectedCount ?? obj.rejected ?? 0,
              pending: obj.pendingCount ?? obj.pending ?? 0,
            };
          }),
          credits: { allocated: totalAllocated, used: totalUsed },
          bdes,
          team,
          assignments: state.assignments,
          creditLog: mongoCreditLog,
          notifications:
            Array.isArray(notifications) && notifications.length > 0
              ? notifications
              : state.notifications || [],
          downloadRequests,
          settings: state.settings,
        };
      } catch (err) {
        console.warn("[leadService.getFullState] Mongo error, returning store state:", err.message);
      }
    }

    return state;
  },
};
