import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import {
  SEED_BDES,
  SEED_CREDITS,
  SEED_TEAM,
  TODAY,
} from "./seedData.js";

function hashPasswordSync(plain) {
  const pwd = String(plain || "").trim();
  if (!pwd) return "";
  if (/^\$2[aby]\$\d{2}\$/.test(pwd)) return pwd;
  return bcrypt.hashSync(pwd, 10);
}

function sanitizeMember(member) {
  if (!member || typeof member !== "object") return member;
  const { password: _password, ...safe } = member;
  return safe;
}
import {
  buildDownloadPermissionNotification,
  buildDownloadRequestDecisionNotification,
  formatIndianPhone,
  normalizeRoleSlug,
  roleDisplayLabel,
  toIstDateIso,
} from "../utils/teamHelpers.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = path.resolve(
  __dirname,
  process.env.NODE_ENV === "test"
    ? "../../data/leadgen_test_db.json"
    : "../../data/leadgen_local_db.json",
);

class LeadGenStore {
  constructor() {
    this.state = this.loadInitialState();
  }

  loadInitialState() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, "utf-8");
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.leads)) {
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
      console.warn("[Store] Error loading local db file, initializing empty state:", e.message);
    }

    const initialState = {
      leads: [],
      bdes: SEED_BDES.map((b) => ({ ...b })),
      credits: { ...SEED_CREDITS },
      team: SEED_TEAM.map((m) => ({ ...m })),
      batches: [],
      assignments: [],
      dateRange: "Last 30 Days",
      nextId: 1,
      creditLog: [],
      creditRequests: [],
      downloadRequests: [],
      notifications: [],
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
    return {
      ...this.state,
      team: (this.state.team || []).map(sanitizeMember),
    };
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

  getNotifications() {
    this.state.notifications = this.state.notifications || [];
    return this.state.notifications;
  }

  addNotifications(list = []) {
    const incoming = (Array.isArray(list) ? list : [list]).filter(
      (n) => n && n.title && n.role,
    );
    if (incoming.length === 0) return [];
    const normalized = incoming.map((n) => ({
      time: "Just now",
      tone: "blue",
      readBy: [],
      createdAt: new Date().toISOString(),
      ...n,
      id: String(n.id || `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
    }));
    const incomingIds = new Set(normalized.map((n) => String(n.id)));
    const existing = (this.state.notifications || []).filter(
      (n) => !incomingIds.has(String(n.id)),
    );
    this.state.notifications = [...normalized, ...existing].slice(0, 200);
    this.persistState();
    return normalized;
  }

  markNotificationsRead(ids = [], userKey = "") {
    if (!Array.isArray(ids) || ids.length === 0 || !userKey) return 0;
    const idSet = new Set(ids.map(String));
    const keyLower = String(userKey).trim().toLowerCase();
    let updatedCount = 0;
    this.state.notifications = (this.state.notifications || []).map((n) => {
      if (!idSet.has(String(n.id))) return n;
      const readBy = Array.isArray(n.readBy) ? [...n.readBy] : [];
      if (!readBy.includes(keyLower)) {
        readBy.push(keyLower);
        updatedCount++;
      }
      return { ...n, readBy };
    });
    if (updatedCount > 0) this.persistState();
    return updatedCount;
  }

  getLeadById(id) {
    const numericId = Number(id);
    return this.state.leads.find((l) => l.id === id || l.id === numericId);
  }

  approveLeads(ids, reviewedBy = "Master Admin") {
    const idSet = new Set(ids.map((id) => (typeof id === "string" && !isNaN(Number(id)) ? Number(id) : id)));
    let count = 0;
    const now = new Date();
    const nowIso = now.toISOString();
    const todayLocal = toIstDateIso(now);
    const byUploader = new Map();

    this.state.leads = this.state.leads.map((l) => {
      if ((idSet.has(l.id) || idSet.has(String(l.id))) && l.status === "pending") {
        count++;
        const uploader = l.uploaderName || l.uploadedBy || l.researcher || "";
        if (uploader && uploader.toLowerCase() !== "research analyst") {
          const list = byUploader.get(uploader) || [];
          list.push(l);
          byUploader.set(uploader, list);
        }
        return {
          ...l,
          status: "approved",
          reviewedOn: todayLocal,
          approvedAt: nowIso,
          approvedBy: reviewedBy,
        };
      }
      return l;
    });

    const raNotifs = [];
    for (const [uploader, items] of byUploader.entries()) {
      const sampleLabel = items[0]?.company || items[0]?.contact || "Lead";
      raNotifs.push({
        id: `approve_${now.getTime()}_${uploader.toLowerCase().replace(/\s+/g, "_")}`,
        type: "lead_approved",
        role: "ra",
        targetUser: uploader,
        leadId: items.length === 1 ? items[0]?.id : undefined,
        company: sampleLabel,
        title:
          items.length === 1
            ? `Lead approved by ${reviewedBy}: ${sampleLabel}`
            : `${items.length} leads approved by ${reviewedBy}`,
        message:
          items.length === 1
            ? `${sampleLabel} passed verification and is ready for BDE allocation.`
            : `${items.length} submitted leads passed verification and are ready for BDE allocation.`,
        tone: "green",
        actionUrl: "/ra/status?tab=approved",
        actionLabel: "Approval Status",
        createdAt: nowIso,
      });
    }
    if (raNotifs.length > 0) this.addNotifications(raNotifs);

    this.persistState();
    return { updatedCount: count, approvedIds: ids, approvedAt: nowIso, approvedBy: reviewedBy };
  }

  rejectLeads(ids, reason, reviewedBy = "Master Admin") {
    const trimmedReason = reason?.trim();
    if (!trimmedReason) throw new Error("A rejection reason is required.");

    const idSet = new Set(ids.map((id) => (typeof id === "string" && !isNaN(Number(id)) ? Number(id) : id)));
    let count = 0;
    const now = new Date();
    const nowIso = now.toISOString();
    const todayLocal = toIstDateIso(now);
    const byUploader = new Map();

    this.state.leads = this.state.leads.map((l) => {
      if ((idSet.has(l.id) || idSet.has(String(l.id))) && l.status === "pending") {
        count++;
        const uploader = l.uploaderName || l.uploadedBy || l.researcher || "";
        if (uploader && uploader.toLowerCase() !== "research analyst") {
          const list = byUploader.get(uploader) || [];
          list.push(l);
          byUploader.set(uploader, list);
        }
        return {
          ...l,
          status: "rejected",
          rejectionReason: trimmedReason,
          reviewedOn: todayLocal,
          rejectedAt: nowIso,
          rejectedBy: reviewedBy,
        };
      }
      return l;
    });

    const raNotifs = [];
    for (const [uploader, items] of byUploader.entries()) {
      const sampleLabel = items[0]?.company || items[0]?.contact || "Lead";
      raNotifs.push({
        id: `reject_${now.getTime()}_${uploader.toLowerCase().replace(/\s+/g, "_")}`,
        type: "lead_rejected",
        role: "ra",
        targetUser: uploader,
        leadId: items.length === 1 ? items[0]?.id : undefined,
        company: sampleLabel,
        urgent: true,
        title:
          items.length === 1
            ? `Lead rejected by ${reviewedBy}: ${sampleLabel}`
            : `${items.length} leads rejected by ${reviewedBy}`,
        message: `Reason: ${trimmedReason}. Open Rejected Leads to correct and resubmit.`,
        tone: "red",
        actionUrl: "/ra/rejected",
        actionLabel: "Review Rejected",
        createdAt: nowIso,
      });
    }
    if (raNotifs.length > 0) this.addNotifications(raNotifs);

    this.persistState();
    return {
      updatedCount: count,
      rejectedIds: ids,
      reason: trimmedReason,
      rejectedAt: nowIso,
      rejectedBy: reviewedBy,
    };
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

    const now = new Date();
    const nowIso = now.toISOString();
    const todayLocal = toIstDateIso(now);

    // If there was a pending credit request for this BDE, mark it approved
    if (Array.isArray(this.state.creditRequests)) {
      const pendingReq = this.state.creditRequests.find(
        (r) => String(r.bde || "").toLowerCase() === String(bde || "").toLowerCase() && r.status === "pending"
      );
      if (pendingReq) {
        pendingReq.status = "approved";
        pendingReq.approvedOn = todayLocal;
      }
    }

    this.state.creditLog = this.state.creditLog || [];
    this.state.creditLog.unshift({
      on: todayLocal,
      timestamp: nowIso,
      bde: targetBde.name,
      kind: "Allocation",
      amount: numAmount,
      note: `Master Admin allocated ${numAmount} credits`,
    });

    this.addNotifications([
      {
        id: `credit_alloc_${Date.now()}_${targetBde.name.toLowerCase().replace(/\s+/g, "_")}`,
        type: "credits_allocated",
        role: "bde",
        targetUser: targetBde.name,
        title: `${numAmount} credits allocated to your account`,
        message: `Master Admin added ${numAmount} credits for unlocking lead contacts.`,
        tone: "green",
        actionUrl: "/bde/credits",
        actionLabel: "Credit Usage",
      },
    ]);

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
        const bdeList = [];
        const seen = new Set();
        for (const name of [
          l.assignedName,
          ...(Array.isArray(l.assignedBdes) ? l.assignedBdes : []),
          bde,
        ]) {
          const clean = typeof name === "string" ? name.trim() : "";
          if (!clean) continue;
          const key = clean.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            bdeList.push(clean);
          }
        }
        return {
          ...l,
          assignedTo: l.assignedTo || bde,
          assignedName: l.assignedName || bde,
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
      const companyName = leadObj?.company || leadObj?.contact || "Lead";
      const contactInfo =
        leadObj?.company && leadObj?.contact ? ` (${leadObj.contact})` : "";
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

  getTeamRaw() {
    return this.state.team || [];
  }

  getTeam() {
    return (this.state.team || []).map(sanitizeMember);
  }

  verifyMemberPassword(enteredPassword, member) {
    if (!enteredPassword || !member) return false;
    const stored = String(member.password || "");
    if (!stored) {
      return process.env.NODE_ENV !== "production" && enteredPassword === "Password@123";
    }
    if (/^\$2[aby]\$\d{2}\$/.test(stored)) {
      return bcrypt.compareSync(enteredPassword, stored);
    }
    return enteredPassword === stored;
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
      password: hashPasswordSync(member.password || "Password@123"),
      allowDownload: Boolean(member.allowDownload),
      credits: member.role === "BDE" ? 500 : 0,
      creditsUsed: 0,
      active: (member.status || "Active").toLowerCase() === "active",
    };
    const existingIdx = (this.state.team || []).findIndex(
      (m) => String(m.email || "").toLowerCase() === cleanMember.email,
    );
    if (existingIdx >= 0) {
      this.state.team[existingIdx] = {
        ...this.state.team[existingIdx],
        ...cleanMember,
        id: this.state.team[existingIdx].id || cleanMember.id,
      };
    } else {
      this.state.team.push(cleanMember);
    }
    if (cleanMember.role === "BDE") {
      const bdeExists = (this.state.bdes || []).some(
        (b) => String(b.name || "").toLowerCase() === cleanMember.name.toLowerCase(),
      );
      if (!bdeExists) {
        this.state.bdes.push({
          name: cleanMember.name,
          category: cleanMember.category,
          allocated: 500,
          used: 0,
          connected: 0,
          interested: 0,
        });
        this.state.credits.allocated += 500;
      }
    }
    this.persistState();
    return sanitizeMember(cleanMember);
  }

  updateTeamMember(memberIdOrEmail, updates = {}) {
    const target = String(memberIdOrEmail ?? "").toLowerCase().trim();
    const member = (this.state.team || []).find(
      (m) =>
        String(m.id ?? "").toLowerCase() === target ||
        String(m.email ?? "").toLowerCase() === target,
    );
    if (!member) {
      throw new Error("Team member not found");
    }

    const prevName = member.name;
    const prevRole = member.role;

    if (updates.email !== undefined) {
      const nextEmail = String(updates.email).trim().toLowerCase();
      if (!nextEmail) {
        throw new Error("Email is required.");
      }
      const duplicateEmail = (this.state.team || []).some(
        (m) => m !== member && String(m.email || "").toLowerCase() === nextEmail,
      );
      if (duplicateEmail) {
        throw new Error("A team member with this email already exists");
      }
      member.email = nextEmail;
    }

    if (updates.name !== undefined && String(updates.name).trim()) {
      member.name = String(updates.name).trim();
    }

    if (updates.phone !== undefined) {
      const phoneRes = formatIndianPhone(updates.phone);
      if (!phoneRes.valid) {
        throw new Error(phoneRes.error);
      }
      if (phoneRes.formatted) {
        member.phone = phoneRes.formatted;
      }
    }

    if (updates.role !== undefined && String(updates.role).trim()) {
      member.role = roleDisplayLabel(updates.role);
    }

    const nextCategory = updates.category ?? updates.department;
    if (nextCategory !== undefined && String(nextCategory).trim()) {
      member.category = String(nextCategory).trim();
      member.department = String(nextCategory).trim();
    }

    if (updates.status !== undefined || updates.active !== undefined) {
      const isActive =
        updates.status !== undefined
          ? String(updates.status).toLowerCase() === "active"
          : Boolean(updates.active);
      member.active = isActive;
      member.status = isActive ? "Active" : "Inactive";
    }

    if (updates.allowDownload !== undefined) {
      member.allowDownload = Boolean(updates.allowDownload);
    }

    if (updates.password && String(updates.password).trim()) {
      member.password = hashPasswordSync(String(updates.password).trim());
    }

    // Sync BDE directory & assigned lead name references when BDE is renamed or promoted
    const isNowBde = normalizeRoleSlug(member.role) === "bde";
    if (normalizeRoleSlug(prevRole) === "bde" || isNowBde) {
      const bdeEntry = (this.state.bdes || []).find(
        (b) => String(b.name || "").toLowerCase() === String(prevName || "").toLowerCase(),
      );
      if (bdeEntry) {
        bdeEntry.name = member.name;
        if (member.category) bdeEntry.category = member.category;
      } else if (isNowBde) {
        this.state.bdes.push({
          name: member.name,
          category: member.category || "Student/Corporate training",
          allocated: 500,
          used: 0,
          connected: 0,
          interested: 0,
        });
        this.state.credits.allocated += 500;
      }
      if (prevName && member.name && prevName !== member.name) {
        for (const l of this.state.leads || []) {
          if (l.assignedName === prevName) l.assignedName = member.name;
          if (l.assignedTo === prevName) l.assignedTo = member.name;
          if (Array.isArray(l.assignedBdes)) {
            l.assignedBdes = l.assignedBdes.map((n) => (n === prevName ? member.name : n));
          }
          if (Array.isArray(l.unlockedBy)) {
            l.unlockedBy = l.unlockedBy.map((n) => (n === prevName ? member.name : n));
          }
          if (Array.isArray(l.unlockHistory)) {
            l.unlockHistory = l.unlockHistory.map((h) =>
              h?.bdeName === prevName ? { ...h, bdeName: member.name } : h,
            );
          }
        }
        for (const c of this.state.creditLog || []) {
          if (c?.bde === prevName) c.bde = member.name;
        }
        for (const r of this.state.creditRequests || []) {
          if (r?.bde === prevName) r.bde = member.name;
        }
        for (const a of this.state.assignments || []) {
          if (a?.bde === prevName) a.bde = member.name;
        }
      }
    }

    this.persistState();
    return sanitizeMember(member);
  }

  updateMemberDownloadPermission(memberIdOrEmail, allowDownload) {
    const target = String(memberIdOrEmail ?? "").toLowerCase();
    const member = (this.state.team || []).find(
      (m) =>
        String(m.id ?? "").toLowerCase() === target ||
        String(m.email ?? "").toLowerCase() === target,
    );
    if (!member) {
      throw new Error("Team member not found");
    }
    member.allowDownload = Boolean(allowDownload);
    const permNotif = buildDownloadPermissionNotification(member);
    if (permNotif) {
      this.addNotifications([permNotif]);
    }
    this.persistState();
    return sanitizeMember(member);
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
        : "Research Analyst";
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

    if (fresh.length > 0) {
      this.addNotifications([
        {
          id: `batch_${batch.id || Date.now()}`,
          type: "batch_uploaded",
          role: "admin",
          batchId: batch.id,
          title:
            fresh.length === 1
              ? `1 lead uploaded by ${uploaderName} awaiting review`
              : `${fresh.length} leads uploaded by ${uploaderName} awaiting review`,
          message: `${batch.fileName || "Upload"} · Category: ${batch.category || fresh[0]?.category || "General"}. Open Leads Review to approve or reject.`,
          tone: "blue",
          actionUrl: "/leads-review",
          actionLabel: "Review Leads",
        },
      ]);
    }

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
    lead.unlockedBy = lead.unlockedBy || [];
    const alreadyUnlocked = lead.unlockedBy.some(
      (u) => String(u || "").toLowerCase() === String(bde || "").toLowerCase(),
    );
    if (alreadyUnlocked) {
      return lead;
    }

    const bdeEntry = this.state.bdes.find((b) => b.name === bde);
    if (bdeEntry && (bdeEntry.allocated - bdeEntry.used < UNLOCK_COST)) {
      throw new Error("Insufficient credits to unlock contact.");
    }

    if (bdeEntry) {
      bdeEntry.used += UNLOCK_COST;
    }
    this.state.credits.used += UNLOCK_COST;

    const now = new Date();
    const nowIso = now.toISOString();
    const todayLocal = toIstDateIso(now);

    lead.unlockedBy = lead.unlockedBy || [];
    if (!lead.unlockedBy.includes(bde)) lead.unlockedBy.push(bde);
    lead.unlockedAt = lead.unlockedAt || nowIso;
    lead.unlockHistory = lead.unlockHistory || [];
    if (!lead.unlockHistory.some((h) => h?.bdeName === bde)) {
      lead.unlockHistory.push({ bdeName: bde, unlockedAt: nowIso });
    }

    // Update assignment record if exists
    this.state.assignments = this.state.assignments || [];
    const assignment = this.state.assignments.find(
      (a) => (a.leadId === id || a.leadId === numericId) && a.bde === bde
    );
    if (assignment) {
      assignment.unlocked = true;
      assignment.unlockedAt = assignment.unlockedAt || nowIso;
      assignment.activity = assignment.activity || [];
      assignment.activity.push({
        on: todayLocal,
        time: now.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        }),
        timestamp: nowIso,
        text: `Contact unlocked (${UNLOCK_COST} credit)`,
      });
    }

    const leadLabel = lead.company || lead.contact || "Individual Lead";
    this.state.creditLog = this.state.creditLog || [];
    this.state.creditLog.unshift({
      on: todayLocal,
      timestamp: nowIso,
      bde,
      kind: "Used",
      amount: UNLOCK_COST,
      leadId: lead.id,
      leadCompany: leadLabel,
      note: `Unlocked ${leadLabel}`,
    });

    this.persistState();
    return lead;
  }

  updateLead(id, updates) {
    const numericId = Number(id);
    const lead = this.state.leads.find((l) => l.id === id || l.id === numericId);
    if (!lead) throw new Error("Lead not found");

    const prevStatus = lead.status;
    const prevStage = lead.stage;
    Object.assign(lead, updates);

    // Update all matching assignments for this lead (handles multi-BDE assignments cleanly)
    this.state.assignments = this.state.assignments || [];
    let firstAssignment = null;
    for (const assignment of this.state.assignments) {
      if (String(assignment.leadId) === String(id)) {
        if (!firstAssignment) firstAssignment = assignment;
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
    }

    const leadLabel = lead.company || lead.contact || "Lead";
    const uploader = lead.uploaderName || lead.uploadedBy || "";
    if (prevStatus === "rejected" && updates.status === "pending") {
      this.addNotifications([
        {
          id: `resubmit_${lead.id}_${Date.now()}`,
          type: "lead_resubmitted",
          role: "admin",
          leadId: lead.id,
          company: leadLabel,
          title: `Resubmitted lead awaiting review: ${leadLabel}`,
          message: `${uploader || "Research Analyst"} corrected and resubmitted ${leadLabel} for verification.`,
          tone: "amber",
          actionUrl: "/leads-review",
          actionLabel: "Review Leads",
        },
      ]);
    } else if (
      updates.stage &&
      updates.stage !== prevStage &&
      ["Interested", "Connected - Interested", "Connected – Interested", "Meeting Scheduled", "Converted"].includes(
        updates.stage,
      )
    ) {
      const actor = lead.assignedName || firstAssignment?.bde || "BDE";
      this.addNotifications([
        {
          id: `stage_${lead.id}_${Date.now()}`,
          type: "pipeline_update",
          role: "admin",
          leadId: lead.id,
          company: leadLabel,
          title: `${actor} moved ${leadLabel} to ${updates.stage}`,
          message: `Pipeline update recorded for ${leadLabel}.`,
          tone: "green",
          actionUrl: "/operations",
          actionLabel: "View Operations",
        },
      ]);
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
    const now = new Date();
    const nowIso = now.toISOString();
    const todayLocal = toIstDateIso(now);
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
      timestamp: nowIso,
      bde,
      kind: "Requested",
      amount: Number(amount),
      note: reason || "Credit top-up request",
    });

    this.addNotifications([
      {
        id: `credit_req_${req.id}`,
        type: "credit_request",
        role: "admin",
        title: `Credit top-up requested by ${bde} (${amount} credits)`,
        message: `${bde} requested ${amount} credits. Reason: ${reason || "Credit top-up request"}`,
        tone: "amber",
        actionUrl: "/credits",
        actionLabel: "Approve Top-Up",
      },
    ]);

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
    this.addNotifications([
      {
        id: `dl_req_${req.id}`,
        type: "download_request",
        role: "admin",
        targetRole: "master_admin",
        requestId: req.id,
        title: `Download permission requested by ${req.requestedBy}`,
        message: `${req.requestedBy} requested export from ${req.sourcePage} (${req.recordCount} records). Reason: ${req.reason}`,
        tone: "amber",
        actionUrl: "/notifications?tab=downloads",
        actionLabel: "Review Request",
      },
    ]);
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
    this.addNotifications([
      buildDownloadRequestDecisionNotification(req, "approved", reviewedBy),
    ]);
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
    this.addNotifications([
      buildDownloadRequestDecisionNotification(req, "rejected", reviewedBy),
    ]);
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
