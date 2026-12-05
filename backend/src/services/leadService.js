import mongoose from "mongoose";
import { getDbStatus } from "../config/db.js";
import { leadStore } from "../models/store.js";
import { Lead } from "../models/Lead.js";
import { Batch } from "../models/Batch.js";
import { User } from "../models/User.js";
import { CreditTransaction } from "../models/CreditTransaction.js";
import { DownloadRequest } from "../models/DownloadRequest.js";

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
    unlockedBy: Array.isArray(obj.unlockedBy)
      ? obj.unlockedBy.map((u) => {
          if (u && typeof u === "object") {
            return u.name || u._id?.toString() || String(u);
          }
          return String(u);
        })
      : [],
    assignedBdes: Array.isArray(obj.assignedBdes)
      ? obj.assignedBdes
      : obj.assignedName
        ? [obj.assignedName]
        : [],

  };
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
          .populate("uploadedBy", "name email")
          .sort({ createdAt: -1 })
          .skip(offset)
          .limit(limit),
      ]);

      return {
        total,
        leads: leads.map(mapLead),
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
      const lead = await Lead.findById(id);
      return lead ? mapLead(lead) : leadStore.getLeadById(id);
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
          const result = await Lead.updateMany(
            { _id: { $in: objectIds } },
            {
              $set: {
                status: "approved",
                reviewedOn: now,
                approvedAt: now,
                approvedBy: reviewedBy,
              },
            }
          );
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
              $push: { rejectionHistory: { reason, rejectedOn: now } },
            }
          );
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

          await CreditTransaction.create({
            bdeId: user._id,
            bdeName: user.name,
            amount: numAmount,
            type: "allocation",
            balanceAfter: user.credits,
            description: `Manual allocation of ${numAmount} credits by Admin`,
          });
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
          // Add BDE to assignedBdes for all matching leads, update assignedOn
          await Lead.updateMany(
            { _id: { $in: objectIds } },
            {
              $set: { assignedOn: new Date() },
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

        if (leadsToInsert.length > 0) {
          await Lead.insertMany(leadsToInsert);
        }

        return {
          batch: batch.toObject(),
          insertedCount: leadsToInsert.length,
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
            user.credits -= 1;
            user.creditsUsed = (user.creditsUsed || 0) + 1;
            await user.save();

            lead.unlockedBy.push(user._id);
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
        mongoLead = mapLead(populated || lead);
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
      const updated = await Lead.findByIdAndUpdate(
        leadId,
        { $set: cleanUpdates },
        { new: true }
      ).populate("unlockedBy", "name email");
      if (updated) {
        mongoLead = mapLead(updated);
      }
    }

    if (!storeLead && !mongoLead) {
      throw Object.assign(new Error("Lead not found"), { statusCode: 404 });
    }

    return storeLead || mongoLead;
  },

  async requestCredits(bdeName, amount, reason) {
    return leadStore.requestCredits(bdeName, amount, reason);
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
    const storeReq = leadStore.createDownloadRequest(payload);
    if (getDbStatus()) {
      try {
        const doc = await DownloadRequest.create({
          ...payload,
          status: "pending",
          requestedOn: storeReq.requestedOn,
        });
        return { ...doc.toObject(), id: doc._id.toString() };
      } catch (err) {
        console.warn("[leadService.createDownloadRequest] Mongo error:", err.message);
      }
    }
    return storeReq;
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
          { new: true },
        );
        if (doc) return { ...doc.toObject(), id: doc._id.toString() };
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
          { new: true },
        );
        if (doc) return { ...doc.toObject(), id: doc._id.toString() };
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
          { new: true },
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

  async getFullState() {
    const state = leadStore.getState();

    if (getDbStatus()) {
      try {
        const [leads, batches, bdeUsers, allUsers] = await Promise.all([
          Lead.find()
            .populate("unlockedBy", "name email")
            .populate("uploadedBy", "name email")
            .sort({ createdAt: -1 }),
          Batch.find().sort({ uploadedOn: -1 }),
          User.find({ role: "bde" }),
          User.find().select("-password"),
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

        return {
          leads: leads.map(mapLead),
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
          creditLog: state.creditLog,
          notifications: state.notifications || [],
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
