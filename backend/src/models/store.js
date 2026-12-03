import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildSeedBatches,
  buildSeedLeads,
  isoDaysBefore,
  SEED_BDES,
  SEED_CREDITS,
  SEED_TEAM,
  TODAY,
} from "./seedData.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = path.resolve(__dirname, "../../data/leadgen_local_db.json");

function buildSeedAssignments(leads, bdes) {
  const approved = leads.filter((l) => l.status === "approved");
  const out = [];
  const pattern = [
    "New", "New", "Awaiting Response", "Connected", "Interested", "Not Interested", "Temporarily Unavailable", "Converted", "New", "Connected",
  ];
  bdes.forEach((b, bi) => {
    const mine = approved.slice(bi * 48, bi * 48 + 48);
    mine.forEach((l, i) => {
      const stage = pattern[i % pattern.length];
      const assignedOn = isoDaysBefore(TODAY, (i % 14) + 1);
      const due =
        i % 3 === 0 &&
          stage !== "Not Interested" &&
          stage !== "Converted" &&
          stage !== "New"
          ? {
            on: isoDaysBefore(TODAY, (i % 7) - 3),
            note: "Call back to discuss requirement",
            done: false,
          }
          : null;
      out.push({
        leadId: l.id,
        bde: b.name,
        assignedOn,
        stage,
        unlocked: stage !== "New",
        followUp: due,
        activity: [
          { on: assignedOn, text: "Lead assigned by Master Admin" },
          ...(stage !== "New"
            ? [{ on: assignedOn, text: `Marked ${stage}` }]
            : []),
        ],
      });
    });
  });
  return out;
}

class LeadGenStore {
  constructor() {
    this.state = this.loadInitialState();
  }

  loadInitialState() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, "utf-8");
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.leads) && parsed.leads.length > 0) {
          const LEAD_CATS = [
            "Students / Education",
            "IT & Upskilling",
            "Corporate Training",
            "Healthcare & Pharma",
            "General Enquiries",
          ];
          parsed.leads = parsed.leads.map((l, i) => ({
            ...l,
            category:
              l.category ||
              (l.industry === "Higher Education" ||
                l.company?.includes("University") ||
                l.company?.includes("College")
                ? "Students / Education"
                : LEAD_CATS[i % LEAD_CATS.length]),
          }));
          parsed.downloadRequests = Array.isArray(parsed.downloadRequests)
            ? parsed.downloadRequests
            : [];
          return parsed;
        }
      }
    } catch (e) {
      console.warn("[Store] Error loading local db file, seeding fresh state:", e.message);
    }

    const leads = buildSeedLeads();
    const initialState = {
      leads,
      bdes: [...SEED_BDES],
      credits: { ...SEED_CREDITS },
      team: [...SEED_TEAM],
      batches: buildSeedBatches(leads),
      assignments: buildSeedAssignments(leads, SEED_BDES),
      dateRange: "Last 30 Days",
      nextId: leads.length + 1,
      creditLog: [],
      creditRequests: [],
      downloadRequests: [],
      settings: {
        general: {
          workspaceName: "Lead Generation Software",
          orgDomain: "leadgen.pro",
          contactEmail: "admin@leadgen.pro",
          timezone: "Asia/Kolkata",
          currency: "INR",
        },
        credits: {
          costPerUnlock: 10,
          defaultMonthlyQuota: 500,
          lowCreditThreshold: 50,
          autoDebitOnUnlock: true,
          requireApprovalForTopup: false,
        },
        rules: {
          strictPhoneValidation: true,
          requireBusinessEmail: true,
          autoDeduplicate: true,
          maxBatchSize: 500,
          autoArchiveRejectedAfterDays: 30,
        },
        notifications: {
          emailOnUpload: true,
          emailOnReview: false,
          lowCreditAlerts: true,
          dailyDigest: true,
          inAppPopups: true,
        },
      },
    };

    this.persistState(initialState);
    return initialState;
  }

  persistState(stateToSave = this.state) {
    try {
      const dir = path.dirname(DB_FILE);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(stateToSave, null, 2), "utf-8");
    } catch (e) {
      // Non-blocking in sandboxed environments
    }
  }

  getState() {
    return this.state;
  }

  getLeads(filters) {
    let result = this.state.leads;

    if (filters?.status) {
      result = result.filter((l) => l.status === filters.status);
    }
    if (filters?.source) {
      result = result.filter((l) => l.source === filters.source);
    }
    if (filters?.category) {
      result = result.filter((l) => l.category === filters.category);
    }
    if (filters?.researcher) {
      result = result.filter(
        (l) => l.uploadedBy === filters.researcher || l.uploaderName === filters.researcher
      );
    }
    if (filters?.assignedBde) {
      result = result.filter(
        (l) => l.assignedName === filters.assignedBde || l.assignedTo === filters.assignedBde
      );
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      result = result.filter(
        (l) =>
          (l.company && l.company.toLowerCase().includes(q)) ||
          (l.contact && l.contact.toLowerCase().includes(q)) ||
          (l.email && l.email.toLowerCase().includes(q)) ||
          (l.phone && l.phone.toLowerCase().includes(q))
      );
    }

    const total = result.length;
    const offset = filters?.offset ?? 0;
    const limit = filters?.limit ?? total;

    return {
      items: result.slice(offset, offset + limit),
      total,
      limit,
      offset,
    };
  }

  getLeadById(id) {
    const numericId = Number(id);
    return this.state.leads.find((l) => l.id === id || l.id === numericId);
  }

  approveLeads(ids) {
    const idSet = new Set(ids.map((id) => (typeof id === "string" && !isNaN(Number(id)) ? Number(id) : id)));
    let count = 0;

    this.state.leads = this.state.leads.map((l) => {
      if ((idSet.has(l.id) || idSet.has(String(l.id))) && l.status === "pending") {
        count++;
        return { ...l, status: "approved", reviewedOn: TODAY };
      }
      return l;
    });

    this.persistState();
    return { updatedCount: count, approvedIds: ids };
  }

  rejectLeads(ids, reason) {
    const trimmedReason = reason?.trim();
    if (!trimmedReason) throw new Error("A rejection reason is required.");

    const idSet = new Set(ids.map((id) => (typeof id === "string" && !isNaN(Number(id)) ? Number(id) : id)));
    let count = 0;

    this.state.leads = this.state.leads.map((l) => {
      if ((idSet.has(l.id) || idSet.has(String(l.id))) && l.status === "pending") {
        count++;
        return {
          ...l,
          status: "rejected",
          rejectionReason: trimmedReason,
          reviewedOn: TODAY,
        };
      }
      return l;
    });

    this.persistState();
    return { updatedCount: count, rejectedIds: ids, reason: trimmedReason };
  }

  allocateCredits(bde, amount) {
    const numAmount = Number(amount);
    if (!Number.isInteger(numAmount) || numAmount <= 0) {
      throw new Error("Amount must be a positive integer.");
    }
    const targetBde = this.state.bdes.find((b) => b.name === bde);
    if (!targetBde) {
      throw new Error(`BDE '${bde}' not found.`);
    }

    targetBde.allocated += numAmount;
    this.state.credits.allocated += numAmount;

    const d = new Date();
    const todayLocal = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    // If there was a pending credit request for this BDE, mark it approved
    if (Array.isArray(this.state.creditRequests)) {
      const pendingReq = this.state.creditRequests.find(
        (r) => r.bde === bde && r.status === "pending"
      );
      if (pendingReq) {
        pendingReq.status = "approved";
        pendingReq.approvedOn = todayLocal;
      }
    }

    this.state.creditLog = this.state.creditLog || [];
    this.state.creditLog.unshift({
      on: todayLocal,
      bde,
      kind: "Allocation",
      amount: numAmount,
      note: `Master Admin allocated ${numAmount} credits`,
    });

    this.persistState();
    return { bde: targetBde.name, allocated: numAmount, credits: this.state.credits };
  }

  assignLeads(leadIds, bde, assignedBy = "Master Admin") {
    const idSet = new Set(leadIds.map((id) => (typeof id === "string" && !isNaN(Number(id)) ? Number(id) : id)));
    let count = 0;
    const todayIso = new Date().toISOString().slice(0, 10);
    const bdeLower = (bde || "").toLowerCase();

    this.state.leads = this.state.leads.map((l) => {
      if (idSet.has(l.id) || idSet.has(String(l.id))) {
        count++;
        const bdeList = Array.isArray(l.assignedBdes)
          ? [...l.assignedBdes]
          : l.assignedName
            ? [l.assignedName]
            : [];
        if (!bdeList.map((x) => x.toLowerCase()).includes(bdeLower)) {
          bdeList.push(bde);
        }
        return {
          ...l,
          assignedTo: bde,
          assignedName: bde,
          assignedBdes: bdeList,
          assignedOn: todayIso,
        };
      }
      return l;
    });

    // Also update assignments list & BDE notifications
    this.state.assignments = this.state.assignments || [];
    this.state.notifications = this.state.notifications || [];
    const allocNotifs = [];

    for (const leadId of leadIds) {
      const normalizedId =
        typeof leadId === "string" && !isNaN(Number(leadId)) ? Number(leadId) : leadId;
      const matchIdx = this.state.assignments.findIndex(
        (a) =>
          String(a.leadId) === String(leadId) &&
          a.bde?.toLowerCase() === bdeLower
      );
      if (matchIdx >= 0) {
        this.state.assignments[matchIdx] = {
          ...this.state.assignments[matchIdx],
          bde,
          assignedOn: todayIso,
        };
      } else {
        this.state.assignments.push({
          leadId: normalizedId,
          bde,
          assignedOn: todayIso,
          stage: "New",
          unlocked: false,
          followUp: null,
          activity: [
            { on: todayIso, text: `Lead assigned by ${assignedBy} to ${bde}` },
          ],
        });
      }

      const leadObj = this.state.leads.find((l) => String(l.id) === String(leadId));
      const companyName = leadObj?.company || `Lead #${leadId}`;
      const contactInfo = leadObj?.contact ? ` (${leadObj.contact})` : "";
      allocNotifs.push({
        id: `alloc_${leadId}_${bdeLower}`,
        type: "lead_allocated",
        role: "bde",
        targetUser: bde,
        leadId: normalizedId,
        company: companyName,
        assignedBy,
        title: `New lead assigned by ${assignedBy}: ${companyName}`,
        message: `${assignedBy} allocated ${companyName}${contactInfo} to you. Open My Leads to unlock and follow up.`,
        time: "Just now",
        tone: "blue",
        createdAt: new Date().toISOString(),
      });
    }

    if (allocNotifs.length > 0) {
      const allocIdSet = new Set(allocNotifs.map((n) => String(n.id)));
      this.state.notifications = [
        ...allocNotifs,
        ...this.state.notifications.filter((n) => !allocIdSet.has(String(n.id))),
      ];
    }

    this.persistState();
    return { modifiedCount: count, bde, leadIds };
  }

  getTeam() {
    return this.state.team;
  }

  addTeamMember(member) {
    if (!member.name?.trim() || !member.email?.trim()) {
      throw new Error("Member name and email are required.");
    }
    let cleanPhone = member.phone || "+91 90000 00000";
    if (member.phone && member.phone.trim()) {
      let digits = member.phone.replace(/\D/g, "");
      if (digits.startsWith("91") && digits.length === 12) digits = digits.slice(2);
      else if (digits.startsWith("0") && digits.length === 11) digits = digits.slice(1);
      if (digits.length === 10 && /^[6-9]/.test(digits)) {
        cleanPhone = `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
      }
    }
    const cleanMember = {
      id: Date.now().toString(),
      name: member.name.trim(),
      email: member.email.trim().toLowerCase(),
      phone: cleanPhone,
      role: member.role || "BDE",
      category:
        member.category ||
        member.department ||
        "Student/Corporate training",
      department:
        member.department ||
        member.category ||
        (member.role === "BDE"
          ? "Business Development"
          : (member.role || "").toLowerCase().includes("support")
            ? "Operations Administration"
            : "Market Research"),
      status: member.status || "Active",
      password: member.password || "Password@123",
      credits: member.role === "BDE" ? 500 : 0,
      creditsUsed: 0,
      active: (member.status || "Active").toLowerCase() === "active",
    };
    this.state.team.push(cleanMember);
    if (cleanMember.role === "BDE") {
      this.state.bdes.push({
        name: cleanMember.name,
        allocated: 500,
        used: 0,
        connected: 0,
        interested: 0,
      });
      this.state.credits.allocated += 500;
    }
    this.persistState();
    return cleanMember;
  }

  getBdes() {
    return this.state.bdes;
  }

  getBatches() {
    return this.state.batches;
  }

  getCredits() {
    return this.state.credits;
  }

  addBatch(batch, rows = []) {
    const todayIso = new Date().toISOString().slice(0, 10);
    const uploadedOn = batch.uploadedOn || todayIso;
    const rawUploader =
      batch.uploadedBy || batch.uploaderName || batch.researcher || "";
    const uploaderName =
      rawUploader.trim() &&
        rawUploader.trim().toLowerCase() !== "research analyst"
        ? rawUploader.trim()
        : "Priya M";
    const fresh = rows.map((r, i) => ({
      ...r,
      id: this.state.nextId + i,
      status: "pending",
      uploadedBy: uploaderName,
      uploaderName,
      uploadedOn,
      batchId: batch.id,
      category: r.category || batch.category || "Students / Education",
    }));

    this.state.leads = [...fresh, ...this.state.leads];
    this.state.batches = [
      { ...batch, uploadedOn, draft: false, validRecords: fresh.length },
      ...this.state.batches,
    ];
    this.state.nextId += fresh.length;

    this.persistState();
    return { batch, count: fresh.length };
  }

  getKpis() {
    let pending = 0;
    let approved = 0;
    let rejected = 0;

    for (const l of this.state.leads) {
      if (l.status === "pending") pending++;
      else if (l.status === "approved") approved++;
      else rejected++;
    }

    const { allocated, used } = this.state.credits;
    return {
      total: this.state.leads.length,
      pending,
      approved,
      rejected,
      creditsAllocated: allocated,
      creditsUsed: used,
      creditsAvailable: Math.max(0, allocated - used),
      utilization: allocated === 0 ? 0 : Math.round((used / allocated) * 100),
    };
  }

  unlockLead(id, bde) {
    const numericId = Number(id);
    const lead = this.state.leads.find((l) => l.id === id || l.id === numericId);
    if (!lead) throw new Error("Lead not found");

    const UNLOCK_COST = 1;
    const bdeEntry = this.state.bdes.find((b) => b.name === bde);
    if (bdeEntry && (bdeEntry.allocated - bdeEntry.used < UNLOCK_COST)) {
      throw new Error("Insufficient credits to unlock contact.");
    }

    if (bdeEntry) {
      bdeEntry.used += UNLOCK_COST;
    }
    this.state.credits.used += UNLOCK_COST;

    lead.unlockedBy = lead.unlockedBy || [];
    if (!lead.unlockedBy.includes(bde)) lead.unlockedBy.push(bde);

    // Update assignment record if exists
    this.state.assignments = this.state.assignments || [];
    const assignment = this.state.assignments.find(
      (a) => (a.leadId === id || a.leadId === numericId) && a.bde === bde
    );
    if (assignment) {
      const now = new Date();
      assignment.unlocked = true;
      assignment.activity = assignment.activity || [];
      assignment.activity.push({
        on: TODAY,
        time: now.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        }),
        timestamp: now.toISOString(),
        text: `Contact unlocked (${UNLOCK_COST} credit)`,
      });
    }

    this.state.creditLog = this.state.creditLog || [];
    this.state.creditLog.unshift({
      on: TODAY,
      bde,
      kind: "Used",
      amount: UNLOCK_COST,
      leadId: lead.id,
      note: `Unlocked ${lead.company}`,
    });

    this.persistState();
    return lead;
  }

  updateLead(id, updates) {
    const numericId = Number(id);
    const lead = this.state.leads.find((l) => l.id === id || l.id === numericId);
    if (!lead) throw new Error("Lead not found");

    Object.assign(lead, updates);

    // Also update assignment if stage or notes are updated
    this.state.assignments = this.state.assignments || [];
    const assignment = this.state.assignments.find(
      (a) => a.leadId === id || a.leadId === numericId
    );
    if (assignment) {
      if (updates.stage) assignment.stage = updates.stage;
      if (updates.followUpDone && assignment.followUp) {
        assignment.followUp.done = true;
        assignment.followUp.doneOn = TODAY;
      }
      if (updates.followUpDate || updates.followUpOn) {
        assignment.followUp = {
          on: updates.followUpDate || updates.followUpOn,
          note: updates.notes || updates.note || "Follow up",
          done: false,
        };
      }
    }

    this.persistState();
    return lead;
  }

  getSettings() {
    return this.state.settings;
  }

  updateSettings(section, values) {
    if (!this.state.settings) this.state.settings = {};
    this.state.settings[section] = {
      ...(this.state.settings[section] || {}),
      ...values,
    };
    this.persistState();
    return this.state.settings;
  }

  requestCredits(bde, amount, reason) {
    const d = new Date();
    const todayLocal = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    this.state.creditRequests = this.state.creditRequests || [];
    const req = {
      id: Date.now(),
      bde,
      amount: Number(amount),
      reason,
      status: "pending",
      requestedOn: todayLocal,
    };
    this.state.creditRequests.unshift(req);

    this.state.creditLog = this.state.creditLog || [];
    this.state.creditLog.unshift({
      on: todayLocal,
      bde,
      kind: "Requested",
      amount: Number(amount),
      note: reason || "Credit top-up request",
    });

    this.persistState();
    return req;
  }

  getDownloadRequests() {
    this.state.downloadRequests = this.state.downloadRequests || [];
    return this.state.downloadRequests;
  }

  createDownloadRequest({
    requestedBy,
    requestedByEmail = "",
    requestedByRole = "support_admin",
    sourcePage = "Reports & Analytics",
    recordCount = 0,
    filterSummary = "",
    reason = "",
  }) {
    const todayLocal = new Date().toISOString().slice(0, 10);
    this.state.downloadRequests = this.state.downloadRequests || [];
    const req = {
      id: `dlreq-${Date.now()}`,
      requestedBy: requestedBy || "Support Admin",
      requestedByEmail,
      requestedByRole,
      sourcePage,
      recordCount: Number(recordCount) || 0,
      filterSummary,
      reason: (reason || "").trim() || "Lead data export request",
      status: "pending",
      requestedOn: todayLocal,
      createdAt: new Date().toISOString(),
    };
    this.state.downloadRequests.unshift(req);
    this.persistState();
    return req;
  }

  approveDownloadRequest(requestId, reviewedBy = "Master Admin") {
    this.state.downloadRequests = this.state.downloadRequests || [];
    const req = this.state.downloadRequests.find(
      (r) => String(r.id) === String(requestId),
    );
    if (!req) throw new Error("Download request not found");
    if (req.status !== "pending") {
      throw new Error(`Cannot approve request with status '${req.status}'`);
    }
    req.status = "approved";
    req.reviewedBy = reviewedBy;
    req.reviewedOn = new Date().toISOString().slice(0, 10);
    this.persistState();
    return req;
  }

  rejectDownloadRequest(
    requestId,
    reviewedBy = "Master Admin",
    rejectionReason = "Declined by Master Admin",
  ) {
    this.state.downloadRequests = this.state.downloadRequests || [];
    const req = this.state.downloadRequests.find(
      (r) => String(r.id) === String(requestId),
    );
    if (!req) throw new Error("Download request not found");
    if (req.status !== "pending") {
      throw new Error(`Cannot reject request with status '${req.status}'`);
    }
    req.status = "rejected";
    req.reviewedBy = reviewedBy;
    req.reviewedOn = new Date().toISOString().slice(0, 10);
    req.rejectionReason = rejectionReason || "Declined by Master Admin";
    this.persistState();
    return req;
  }

  consumeDownloadRequest(requestId) {
    this.state.downloadRequests = this.state.downloadRequests || [];
    const req = this.state.downloadRequests.find(
      (r) => String(r.id) === String(requestId),
    );
    if (!req) throw new Error("Download request not found");
    if (req.status !== "approved") {
      throw new Error("Download request is not approved or already consumed");
    }
    req.status = "consumed";
    req.consumedOn = new Date().toISOString();
    this.persistState();
    return req;
  }
}

export const leadStore = new LeadGenStore();
