import { makeLead, TODAY, currentDate, recordAllocatedBdeLeads } from "./data";
import { bdeReducer } from "./bde";

export function leadGenReducer(state, action) {
  if (action.type === "hydrate") {
    const existingSettings = state?.settings || {};
    const incomingSettings = action.state?.settings;
    let mergedSettings = existingSettings;

    if (incomingSettings && typeof incomingSettings === "object") {
      mergedSettings = {
        ...incomingSettings,
        ...existingSettings,
        general: {
          ...(incomingSettings.general || {}),
          ...(existingSettings.general || {}),
          workspaceName:
            existingSettings.general?.workspaceName &&
              existingSettings.general?.workspaceName !== "Lead Generation Software" &&
              incomingSettings.general?.workspaceName === "Lead Generation Software"
              ? existingSettings.general.workspaceName
              : incomingSettings.general?.workspaceName ||
              existingSettings.general?.workspaceName ||
              "Lead Generation Software",
        },
        credits: {
          ...(incomingSettings.credits || {}),
          ...(existingSettings.credits || {}),
        },
        rules: {
          ...(incomingSettings.rules || {}),
          ...(existingSettings.rules || {}),
        },
        notifications: {
          ...(incomingSettings.notifications || {}),
          ...(existingSettings.notifications || {}),
        },
      };
    }

    return {
      ...state,
      ...action.state,
      settings: mergedSettings,
    };
  }
  if (action.type.startsWith("bde")) return bdeReducer(state, action);
  switch (action.type) {
    case "approve": {
      const ids = new Set(
        action.ids.map((id) =>
          typeof id === "string" && !isNaN(Number(id)) ? Number(id) : id,
        ),
      );
      return {
        ...state,
        leads: state.leads.map((l) =>
          (ids.has(l.id) || ids.has(String(l.id))) && l.status === "pending"
            ? {
                ...l,
                status: "approved",
                reviewedOn: currentDate(),
                approvedBy: action.approvedBy || l.approvedBy || "Sriram",
                approvedAt:
                  action.approvedAt || l.approvedAt || new Date().toISOString(),
              }
            : l,
        ),
      };
    }
    case "reject": {
      const reason = action.reason?.trim();
      if (!reason) return state; // a rejection always needs a reason
      const ids = new Set(
        action.ids.map((id) =>
          typeof id === "string" && !isNaN(Number(id)) ? Number(id) : id,
        ),
      );
      return {
        ...state,
        leads: state.leads.map((l) =>
          (ids.has(l.id) || ids.has(String(l.id))) && l.status === "pending"
            ? {
              ...l,
              status: "rejected",
              rejectionReason: reason,
              reviewedOn: currentDate(),
              rejectedBy: action.rejectedBy || l.rejectedBy || "Sriram",
              rejectedAt:
                action.rejectedAt || l.rejectedAt || new Date().toISOString(),
            }
            : l,
        ),
      };
    }
    case "changeReviewStatus": {
      const nextStatus = action.status;
      if (!["pending", "approved", "rejected"].includes(nextStatus)) {
        return state;
      }
      const reason = action.reason?.trim();
      if (nextStatus === "rejected" && !reason) return state;
      const ids = new Set(
        action.ids.map((id) =>
          typeof id === "string" && !isNaN(Number(id)) ? Number(id) : id,
        ),
      );
      const actor = action.reviewedBy || "Sriram";
      const timestamp = action.reviewedAt || new Date().toISOString();
      return {
        ...state,
        leads: state.leads.map((l) => {
          if (!ids.has(l.id) && !ids.has(String(l.id))) return l;
          if (nextStatus === "approved") {
            return {
              ...l,
              status: "approved",
              reviewedOn: currentDate(),
              approvedBy: actor,
              approvedAt: timestamp,
              rejectionReason: undefined,
              rejectedBy: undefined,
              rejectedAt: undefined,
            };
          }
          if (nextStatus === "rejected") {
            return {
              ...l,
              status: "rejected",
              rejectionReason: reason,
              reviewedOn: currentDate(),
              rejectedBy: actor,
              rejectedAt: timestamp,
              approvedBy: undefined,
              approvedAt: undefined,
            };
          }
          return {
            ...l,
            status: "pending",
            reviewedOn: undefined,
            rejectionReason: undefined,
            approvedBy: undefined,
            approvedAt: undefined,
            rejectedBy: undefined,
            rejectedAt: undefined,
          };
        }),
      };
    }
    case "upload": {
      if (!Number.isInteger(action.count) || action.count <= 0) return state;
      let seed = state.nextId * 7919;
      const r = () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      };
      const fresh = [];
      for (let i = 0; i < action.count; i++) {
        const lead = makeLead(
          r,
          state.nextId + i,
          "pending",
          TODAY,
          action.researcher,
        );
        fresh.push({
          ...lead,
          source: action.source,
          category: action.category || lead.category,
        });
      }
      return {
        ...state,
        leads: [...fresh, ...state.leads],
        nextId: state.nextId + action.count,
      };
    }
    case "allocate": {
      if (!Number.isInteger(action.amount) || action.amount <= 0) return state;
      if (!state.bdes.some((b) => b.name === action.bde)) return state;
      return {
        ...state,
        bdes: state.bdes.map((b) =>
          b.name === action.bde
            ? { ...b, allocated: b.allocated + action.amount }
            : b,
        ),
        credits: {
          ...state.credits,
          allocated: state.credits.allocated + action.amount,
        },
        creditLog: [
          {
            on: currentDate(),
            bde: action.bde,
            kind: "Allocated",
            amount: action.amount,
            note: "Credits allocated by Master Admin",
          },
          ...(state.creditLog ?? []),
        ],
      };
    }
    case "allocateLeads": {
      const ids = new Set(
        action.leadIds.map((id) =>
          typeof id === "string" && !isNaN(Number(id)) ? Number(id) : id,
        ),
      );
      const todayIso = new Date().toISOString().slice(0, 10);
      const nowIso = new Date().toISOString();
      const assignedBy = action.assignedBy || "Master Admin";
      const bdeLower = (action.bde || "").toLowerCase();
      const existingAssignments = state.assignments || [];
      const newAssignments = [...existingAssignments];
      const allocNotifs = [];

      for (const rawId of action.leadIds) {
        const id =
          typeof rawId === "string" && !isNaN(Number(rawId))
            ? Number(rawId)
            : rawId;
        const existingIdx = newAssignments.findIndex(
          (a) =>
            (a.leadId === id || a.leadId === String(id)) &&
            a.bde?.toLowerCase() === bdeLower,
        );
        if (existingIdx >= 0) {
          newAssignments[existingIdx] = {
            ...newAssignments[existingIdx],
            bde: action.bde,
            assignedOn: todayIso,
          };
        } else {
          newAssignments.push({
            leadId: id,
            bde: action.bde,
            assignedOn: todayIso,
            stage: "New",
            unlocked: false,
            followUp: null,
            activity: [
              {
                on: todayIso,
                text: `Lead assigned by ${assignedBy} to ${action.bde}`,
              },
            ],
          });
        }

        const matchedLead = (state.leads || []).find(
          (l) => l.id === id || String(l.id) === String(id),
        );
        const companyName = matchedLead?.company || `Lead #${id}`;
        const contactInfo = matchedLead?.contact ? ` (${matchedLead.contact})` : "";
        allocNotifs.push({
          id: `alloc_${id}_${bdeLower}`,
          type: "lead_allocated",
          role: "bde",
          targetUser: action.bde,
          leadId: id,
          company: companyName,
          assignedBy,
          title: `New lead assigned by ${assignedBy}: ${companyName}`,
          message: `${assignedBy} allocated ${companyName}${contactInfo} to you. Open My Leads to unlock and follow up.`,
          time: "Just now",
          tone: "blue",
          createdAt: new Date().toISOString(),
        });
      }

      try {
        if (typeof window !== "undefined" && window.localStorage && allocNotifs.length > 0) {
          const allocIds = new Set(allocNotifs.map((n) => String(n.id)));
          const storedNotifs = JSON.parse(
            localStorage.getItem("leadgen_custom_notifications") || "[]",
          );
          const filteredStored = Array.isArray(storedNotifs)
            ? storedNotifs.filter((n) => !allocIds.has(String(n.id)))
            : [];
          localStorage.setItem(
            "leadgen_custom_notifications",
            JSON.stringify([...allocNotifs, ...filteredStored]),
          );

          const storedRead = JSON.parse(
            localStorage.getItem("leadgen_read_notification_ids") || "[]",
          );
          if (Array.isArray(storedRead)) {
            const nextRead = storedRead.filter((rid) => !allocIds.has(String(rid)));
            if (nextRead.length !== storedRead.length) {
              localStorage.setItem(
                "leadgen_read_notification_ids",
                JSON.stringify(nextRead),
              );
            }
          }

          recordAllocatedBdeLeads(action.bde, action.leadIds);
          window.dispatchEvent(new Event("leadgen_notifications_read_change"));
        }
      } catch (_e) {}

      const allocIdSet = new Set(allocNotifs.map((n) => String(n.id)));
      const existingNotifs = (state.notifications || []).filter(
        (n) => !allocIdSet.has(String(n.id)),
      );

      return {
        ...state,
        leads: (state.leads || []).map((l) => {
          if (ids.has(l.id) || ids.has(String(l.id))) {
            const bdeList = Array.isArray(l.assignedBdes)
              ? [...l.assignedBdes]
              : l.assignedName
                ? [l.assignedName]
                : [];
            if (!bdeList.map((x) => x.toLowerCase()).includes(bdeLower)) {
              bdeList.push(action.bde);
            }
            return {
              ...l,
              assignedName: l.assignedName || action.bde,
              assignedTo: l.assignedTo || action.bde,
              assignedBdes: bdeList,
              assignedOn: todayIso,
            };
          }
          return l;
        }),
        assignments: newAssignments,
        notifications: [...allocNotifs, ...existingNotifs],
      };
    }
    case "addMember": {
      const m = action.member;
      if (!m.name.trim() || !m.email.trim()) return state;
      const isBdeRole = (m.role || "").trim().toUpperCase() === "BDE";
      const isSupportAdminRole = (m.role || "").toLowerCase().includes("support");
      const finalCat =
        m.category?.trim() ||
        m.department?.trim() ||
        (isSupportAdminRole ? "Operations Administration" : "Student/Corporate training");
      const cleanMember = {
        name: m.name.trim(),
        email: m.email.trim(),
        phone: m.phone?.trim() || "",
        role: m.role || "BDE",
        category: finalCat,
        department: finalCat,
        status: m.status || "Active",
        ...(m.password ? { password: m.password } : {}),
      };
      const existingIdx = state.team.findIndex(
        (tm) => tm.email?.toLowerCase() === cleanMember.email.toLowerCase(),
      );
      const newTeam =
        existingIdx >= 0
          ? state.team.map((tm, idx) =>
            idx === existingIdx ? cleanMember : tm,
          )
          : [...state.team, cleanMember];

      const bdeExists = state.bdes.some((b) => b.name === cleanMember.name);
      const bdes =
        isBdeRole && !bdeExists
          ? [
            ...state.bdes,
            {
              name: cleanMember.name,
              allocated: 500,
              used: 0,
              connected: 0,
              interested: 0,
            },
          ]
          : state.bdes;
      return {
        ...state,
        team: newTeam,
        bdes,
        credits:
          isBdeRole && !bdeExists
            ? { ...state.credits, allocated: state.credits.allocated + 500 }
            : state.credits,
      };
    }
    case "setDateRange":
      return { ...state, dateRange: action.range };
    case "submitBatch": {
      if (
        action.rows.length === 0 ||
        state.batches.some((b) => b.id === action.batch.id)
      )
        return state;
      const fresh = action.rows.map((r, i) => ({
        ...r,
        id: state.nextId + i,
        status: "pending",
        uploadedBy: action.batch.researcher,
        uploadedOn: action.batch.uploadedOn,
        batchId: action.batch.id,
      }));
      return {
        ...state,
        leads: [...fresh, ...state.leads],
        batches: [{ ...action.batch, draft: false }, ...state.batches],
        nextId: state.nextId + fresh.length,
      };
    }
    case "resubmit": {
      // Only rejected leads can be corrected; the earlier rejection is kept in history.
      return {
        ...state,
        leads: state.leads.map((l) =>
          l.id === action.id && l.status === "rejected"
            ? {
              ...l,
              ...action.changes,
              status: "pending",
              history: [
                ...(l.history ?? []),
                {
                  reason: l.rejectionReason ?? "Rejected",
                  rejectedOn: l.reviewedOn ?? currentDate(),
                },
              ],
              rejectionReason: undefined,
              reviewedOn: undefined,
              resubmittedOn: currentDate(),
            }
            : l,
        ),
      };
    }
    case "updateSettings": {
      const section = action.section;
      const currentSettings = state.settings || {};
      const updatedSettings = {
        ...currentSettings,
        [section]: {
          ...(currentSettings[section] || {}),
          ...action.values,
        },
      };
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          localStorage.setItem(
            "leadgen_settings",
            JSON.stringify(updatedSettings),
          );
        }
      } catch (_e) {
        // ignore localStorage errors in non-browser or quota restricted envs
      }
      return {
        ...state,
        settings: updatedSettings,
      };
    }
    case "requestDownload": {
      const req = action.request;
      if (!req?.requestedBy) return state;
      const entry = {
        id: req.id || `dlreq-${Date.now()}`,
        requestedBy: req.requestedBy,
        requestedByEmail: req.requestedByEmail || "",
        requestedByRole: req.requestedByRole || "support_admin",
        sourcePage: req.sourcePage || "Reports & Analytics",
        recordCount: Number(req.recordCount) || 0,
        filterSummary: req.filterSummary || "",
        reason: (req.reason || "").trim() || "Lead data export request",
        status: "pending",
        requestedOn: req.requestedOn || currentDate(),
        createdAt: req.createdAt || new Date().toISOString(),
      };
      return {
        ...state,
        downloadRequests: [entry, ...(state.downloadRequests || [])],
      };
    }
    case "syncDownloadRequest": {
      const serverReq = action.request;
      if (!serverReq?.id) return state;
      const list = state.downloadRequests || [];
      const exists = list.some(
        (r) => String(r.id) === String(action.tempId) || String(r.id) === String(serverReq.id),
      );
      return {
        ...state,
        downloadRequests: exists
          ? list.map((r) =>
              String(r.id) === String(action.tempId) || String(r.id) === String(serverReq.id)
                ? serverReq
                : r,
            )
          : [serverReq, ...list],
      };
    }
    case "approveDownload": {
      return {
        ...state,
        downloadRequests: (state.downloadRequests || []).map((r) =>
          String(r.id) === String(action.requestId) && r.status === "pending"
            ? {
                ...r,
                status: "approved",
                reviewedBy: action.reviewedBy || "Master Admin",
                reviewedOn: currentDate(),
              }
            : r,
        ),
      };
    }
    case "rejectDownload": {
      return {
        ...state,
        downloadRequests: (state.downloadRequests || []).map((r) =>
          String(r.id) === String(action.requestId) && r.status === "pending"
            ? {
                ...r,
                status: "rejected",
                reviewedBy: action.reviewedBy || "Master Admin",
                reviewedOn: currentDate(),
                rejectionReason:
                  action.rejectionReason || "Declined by Master Admin",
              }
            : r,
        ),
      };
    }
    case "consumeDownload": {
      return {
        ...state,
        downloadRequests: (state.downloadRequests || []).map((r) =>
          String(r.id) === String(action.requestId) && r.status === "approved"
            ? {
                ...r,
                status: "consumed",
                consumedOn: new Date().toISOString(),
              }
            : r,
        ),
      };
    }
    default:
      return state;
  }
}

export function selectKpis(state) {
  let pending = 0;
  let approved = 0;
  let rejected = 0;
  const leads = state?.leads || [];
  for (const l of leads) {
    if (l.status === "pending") pending++;
    else if (l.status === "approved") approved++;
    else rejected++;
  }
  const credits = state?.credits || {};
  const allocated =
    typeof credits.allocated === "number" ? credits.allocated : 0;
  const used = typeof credits.used === "number" ? credits.used : 0;
  const reviewed = approved + rejected;
  const approvalRate = reviewed === 0 ? 0 : (approved / reviewed) * 100;
  const duplicates = (state?.batches || []).reduce(
    (a, b) => a + (b.duplicates || 0),
    0,
  );
  return {
    total: leads.length,
    pending,
    approved,
    rejected,
    duplicates,
    creditsAllocated: allocated,
    creditsUsed: used,
    creditsAvailable: Math.max(0, allocated - used),
    utilization: allocated === 0 ? 0 : Math.round((used / allocated) * 100),
    approvalRate,
  };
}

export function batchCounts(leads, batchId) {
  let pending = 0,
    approved = 0,
    rejected = 0;
  const list = leads || [];
  for (const l of list) {
    if (l.batchId !== batchId) continue;
    if (l.status === "pending") pending++;
    else if (l.status === "approved") approved++;
    else rejected++;
  }
  return { pending, approved, rejected };
}

export function batchStatus(batch, c) {
  if (batch?.draft) return "Draft";
  const countObj = c || { pending: 0, approved: 0, rejected: 0 };
  const total = countObj.pending + countObj.approved + countObj.rejected;
  if (total === 0 || countObj.pending === total)
    return batch?.uploadedOn === currentDate() ? "Uploaded" : "Under Review";
  if (countObj.approved === total) return "Approved";
  if (countObj.rejected === total) return "Rejected";
  return "Partially Approved";
}

export function selectRaKpis(state, researcher) {
  let total = 0,
    pending = 0,
    approved = 0,
    rejected = 0;
  const leads = state?.leads || [];
  for (const l of leads) {
    if (l.uploadedBy !== researcher && l.uploaderName !== researcher) continue;
    total++;
    if (l.status === "pending") pending++;
    else if (l.status === "approved") approved++;
    else rejected++;
  }
  const duplicates = (state?.batches || [])
    .filter(
      (b) =>
        (b.researcher === researcher || b.uploaderName === researcher) &&
        !b.draft,
    )
    .reduce((a, b) => a + (b.duplicates || 0), 0);
  return { total, pending, approved, rejected, duplicates };
}

export function selectRaPerformance(state, baseRows = []) {
  const seen = new Set();
  const rows = [];

  for (const r of baseRows) {
    if (!r?.name) continue;
    const key = r.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ ...r });
  }

  for (const m of state?.team || []) {
    if (!m?.name) continue;
    const lowerRole = String(m.role || "").toLowerCase().trim();
    const isRaMember =
      lowerRole !== "bde" &&
      !lowerRole.includes("admin") &&
      !lowerRole.includes("support") &&
      (lowerRole.includes("research") ||
        lowerRole === "ra" ||
        lowerRole.includes("analyst"));
    if (!isRaMember) continue;

    const key = m.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const k = selectRaKpis(state, m.name);
    const rate = pctOrZero(k.approved, k.total);
    rows.push({
      name: m.name,
      email: m.email || "",
      uploaded: k.total,
      approved: k.approved,
      rejected: k.rejected,
      duplicates: k.duplicates,
      accuracy: rate,
      speed: k.total > 0 ? "Active" : "New",
      status: k.total > 0 ? "Solid Contributor" : "Onboarding",
      topIndustry: m.category || "All Categories",
    });
  }

  return rows;
}

function pctOrZero(part, total) {
  return total === 0 ? 0 : Number(((part / total) * 100).toFixed(1));
}
