import {
  makeLead,
  TODAY,
  currentDate,
  recordAllocatedBdeLeads,
  buildLeadReviewNotifications,
  mergeNotificationLists,
  pushCustomNotifications,
  reconcileCustomNotification,
} from "./data";
import { bdeReducer } from "./bde";

function resolveMemberRoleSlug(role = "") {
  const lower = String(role || "").toLowerCase().trim();
  if (lower === "support_admin" || lower.includes("support")) return "support_admin";
  if (lower === "admin" || lower.includes("admin")) return "admin";
  if (lower === "ra" || lower.includes("research") || lower.includes("analyst")) {
    return "ra";
  }
  return "bde";
}

function resolveDownloadTarget(sourcePage = "", roleSlug = "support_admin") {
  const src = String(sourcePage || "").toLowerCase();
  if (src.includes("bde") && src.includes("follow")) {
    return { actionUrl: "/bde/follow-ups", actionLabel: "Open Follow-ups" };
  }
  if (src.includes("bde") || roleSlug === "bde") {
    return { actionUrl: "/bde/leads", actionLabel: "Open My Leads" };
  }
  if (src.includes("ra approval") || src.includes("status")) {
    return { actionUrl: "/ra/status", actionLabel: "Open Approval Status" };
  }
  if (src.includes("ra my uploads") || src.includes("upload")) {
    return { actionUrl: "/ra/uploads", actionLabel: "Open My Uploads" };
  }
  if (src.includes("ra report") || roleSlug === "ra") {
    return { actionUrl: "/ra/reports", actionLabel: "Open Reports" };
  }
  return { actionUrl: "/reports", actionLabel: "Open Reports" };
}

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

    const incomingNotifs = Array.isArray(action.state?.notifications)
      ? action.state.notifications
      : [];
    const existingNotifs = Array.isArray(state?.notifications)
      ? state.notifications
      : [];
    const mergedNotifications =
      incomingNotifs.length > 0
        ? mergeNotificationLists(incomingNotifs, existingNotifs)
        : existingNotifs;

    const incomingLeads = Array.isArray(action.state?.leads)
      ? action.state.leads
      : null;
    const incomingAssignments = Array.isArray(action.state?.assignments)
      ? action.state.assignments
      : null;

    let nextAssignments = state?.assignments || [];
    if (incomingLeads) {
      const leadMap = new Map(incomingLeads.map((l) => [String(l.id), l]));
      const baseAssignments =
        incomingAssignments && incomingAssignments.length > 0
          ? incomingAssignments
          : nextAssignments;
      nextAssignments = baseAssignments
        .filter((a) => {
          const srvLead = leadMap.get(String(a?.leadId));
          if (!srvLead) return false;
          const bdeLower = String(a?.bde || "").toLowerCase();
          return (
            !bdeLower ||
            String(srvLead.assignedName || "").toLowerCase() === bdeLower ||
            String(srvLead.assignedTo || "").toLowerCase() === bdeLower ||
            (Array.isArray(srvLead.assignedBdes) &&
              srvLead.assignedBdes.some(
                (b) => String(b).toLowerCase() === bdeLower,
              ))
          );
        })
        .map((a) => {
          const srvLead = leadMap.get(String(a.leadId));
          if (!srvLead) return a;
          const nextFollowUp =
            srvLead.followUpDate || srvLead.adminReminded || srvLead.followUpDone
              ? {
                  ...(a.followUp || {}),
                  on: srvLead.followUpDate || a.followUp?.on || currentDate(),
                  note:
                    srvLead.notes ||
                    a.followUp?.note ||
                    srvLead.adminRemindNote ||
                    "Follow-up",
                  done: Boolean(srvLead.followUpDone || a.followUp?.done),
                }
              : a.followUp || null;
          return {
            ...a,
            stage: srvLead.stage || a.stage || "New",
            unlocked: Boolean(
              a.unlocked ||
                srvLead.unlocked ||
                (Array.isArray(srvLead.unlockedBy) &&
                  srvLead.unlockedBy.length > 0),
            ),
            adminReminded: Boolean(
              !srvLead.followUpDone &&
                (srvLead.adminReminded ?? a.adminReminded),
            ),
            followUp: nextFollowUp,
          };
        });
    } else if (incomingAssignments) {
      nextAssignments = incomingAssignments;
    }

    return {
      ...state,
      ...action.state,
      assignments: nextAssignments,
      notifications: mergedNotifications,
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
      const actor = action.approvedBy || "Master Admin";
      const affected = [];
      const nextLeads = state.leads.map((l) => {
        if ((ids.has(l.id) || ids.has(String(l.id))) && l.status === "pending") {
          affected.push(l);
          return {
            ...l,
            status: "approved",
            reviewedOn: currentDate(),
            approvedBy: actor || l.approvedBy || "Sriram",
            approvedAt:
              action.approvedAt || l.approvedAt || new Date().toISOString(),
          };
        }
        return l;
      });
      const raNotifs = pushCustomNotifications(
        buildLeadReviewNotifications(affected, "approved", actor),
      );
      return {
        ...state,
        leads: nextLeads,
        notifications: mergeNotificationLists(raNotifs, state.notifications),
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
      const actor = action.rejectedBy || "Master Admin";
      const affected = [];
      const nextLeads = state.leads.map((l) => {
        if ((ids.has(l.id) || ids.has(String(l.id))) && l.status === "pending") {
          affected.push(l);
          return {
            ...l,
            status: "rejected",
            rejectionReason: reason,
            reviewedOn: currentDate(),
            rejectedBy: actor || l.rejectedBy || "Sriram",
            rejectedAt:
              action.rejectedAt || l.rejectedAt || new Date().toISOString(),
          };
        }
        return l;
      });
      const raNotifs = pushCustomNotifications(
        buildLeadReviewNotifications(affected, "rejected", actor, reason),
      );
      return {
        ...state,
        leads: nextLeads,
        notifications: mergeNotificationLists(raNotifs, state.notifications),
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
      const affected = [];
      const nextLeads = state.leads.map((l) => {
        if (!ids.has(l.id) && !ids.has(String(l.id))) return l;
        affected.push(l);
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
      });
      const raNotifs =
        nextStatus === "approved" || nextStatus === "rejected"
          ? pushCustomNotifications(
              buildLeadReviewNotifications(affected, nextStatus, actor, reason),
            )
          : [];
      return {
        ...state,
        leads: nextLeads,
        notifications: mergeNotificationLists(raNotifs, state.notifications),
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
      const allocNotif = pushCustomNotifications([
        {
          id: `credit_alloc_${Date.now()}_${action.bde.toLowerCase().replace(/\s+/g, "_")}`,
          type: "credits_allocated",
          role: "bde",
          targetUser: action.bde,
          title: `${action.amount} credits allocated to your account`,
          message: `Master Admin added ${action.amount} credits for unlocking lead contacts.`,
          tone: "green",
          actionUrl: "/bde/credits",
          actionLabel: "Credit Usage",
        },
      ]);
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
        notifications: mergeNotificationLists(allocNotif, state.notifications),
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
        const companyName = matchedLead?.company || matchedLead?.contact || "Lead";
        const contactInfo =
          matchedLead?.company && matchedLead?.contact
            ? ` (${matchedLead.contact})`
            : "";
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
            const bdeList = [];
            const seen = new Set();
            for (const name of [
              l.assignedName,
              ...(Array.isArray(l.assignedBdes) ? l.assignedBdes : []),
              action.bde,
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
      const nextStatus = m.status || "Active";
      const cleanMember = {
        name: m.name.trim(),
        email: m.email.trim(),
        phone: m.phone?.trim() || "",
        role: m.role || "BDE",
        category: finalCat,
        department: finalCat,
        allowDownload: Boolean(m.allowDownload),
        status: nextStatus,
        active: nextStatus.toLowerCase() === "active",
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
              category: cleanMember.category,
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
    case "updateMember": {
      const updates = action.member || {};
      const targetId = String(action.id ?? updates.id ?? "").toLowerCase();
      const targetEmail = String(
        action.originalEmail ?? action.email ?? updates.email ?? "",
      ).toLowerCase();

      let prevName = "";
      let prevRole = "";
      let updatedMember = null;

      const nextTeam = (state.team || []).map((tm) => {
        const idMatch =
          targetId && String(tm.id ?? "").toLowerCase() === targetId;
        const emailMatch =
          targetEmail && String(tm.email ?? "").toLowerCase() === targetEmail;
        if (!idMatch && !emailMatch) return tm;

        prevName = tm.name;
        prevRole = tm.role;
        const nextStatus =
          updates.status !== undefined
            ? updates.status
            : updates.active !== undefined
              ? updates.active
                ? "Active"
                : "Inactive"
              : tm.status || (tm.active === false ? "Inactive" : "Active");
        const nextCategory =
          updates.category !== undefined || updates.department !== undefined
            ? (updates.category ?? updates.department)
            : tm.category || tm.department || "Student/Corporate training";
        const nextRole = updates.role !== undefined ? updates.role : tm.role;

        updatedMember = {
          ...tm,
          ...(updates.name !== undefined ? { name: String(updates.name).trim() } : {}),
          ...(updates.firstName !== undefined ? { firstName: updates.firstName } : {}),
          ...(updates.lastName !== undefined ? { lastName: updates.lastName } : {}),
          ...(updates.email !== undefined
            ? { email: String(updates.email).trim().toLowerCase() }
            : {}),
          ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
          role: nextRole,
          category: nextCategory,
          department: nextCategory,
          status: nextStatus,
          active: String(nextStatus).toLowerCase() === "active",
          allowDownload:
            updates.allowDownload !== undefined
              ? Boolean(updates.allowDownload)
              : Boolean(tm.allowDownload),
          ...(updates.password && String(updates.password).trim()
            ? { password: String(updates.password).trim() }
            : {}),
        };
        return updatedMember;
      });

      if (!updatedMember) return state;

      let nextBdes = state.bdes || [];
      let nextCredits = state.credits;
      let nextLeads = state.leads || [];
      const wasBde = resolveMemberRoleSlug(prevRole) === "bde";
      const isNowBde = resolveMemberRoleSlug(updatedMember.role) === "bde";

      let nextCreditLog = state.creditLog || [];
      let nextAssignments = state.assignments || [];

      if (wasBde || isNowBde) {
        const bdeIdx = nextBdes.findIndex(
          (b) => String(b.name || "").toLowerCase() === String(prevName || "").toLowerCase(),
        );
        if (bdeIdx >= 0) {
          nextBdes = nextBdes.map((b, idx) =>
            idx === bdeIdx
              ? {
                  ...b,
                  name: updatedMember.name,
                  category: updatedMember.category || b.category,
                }
              : b,
          );
        } else if (isNowBde) {
          nextBdes = [
            ...nextBdes,
            {
              name: updatedMember.name,
              category: updatedMember.category || "Student/Corporate training",
              allocated: 500,
              used: 0,
              connected: 0,
              interested: 0,
            },
          ];
          nextCredits = {
            ...nextCredits,
            allocated: (nextCredits?.allocated || 0) + 500,
          };
        }

        if (prevName && updatedMember.name && prevName !== updatedMember.name) {
          nextLeads = nextLeads.map((l) => {
            const matchesAny =
              l.assignedName === prevName ||
              l.assignedTo === prevName ||
              (Array.isArray(l.assignedBdes) && l.assignedBdes.includes(prevName)) ||
              (Array.isArray(l.unlockedBy) && l.unlockedBy.includes(prevName)) ||
              (Array.isArray(l.unlockHistory) &&
                l.unlockHistory.some((h) => h?.bdeName === prevName));
            if (!matchesAny) return l;
            return {
              ...l,
              ...(l.assignedName === prevName ? { assignedName: updatedMember.name } : {}),
              ...(l.assignedTo === prevName ? { assignedTo: updatedMember.name } : {}),
              ...(Array.isArray(l.assignedBdes)
                ? {
                    assignedBdes: l.assignedBdes.map((n) =>
                      n === prevName ? updatedMember.name : n,
                    ),
                  }
                : {}),
              ...(Array.isArray(l.unlockedBy)
                ? {
                    unlockedBy: l.unlockedBy.map((n) =>
                      n === prevName ? updatedMember.name : n,
                    ),
                  }
                : {}),
              ...(Array.isArray(l.unlockHistory)
                ? {
                    unlockHistory: l.unlockHistory.map((h) =>
                      h?.bdeName === prevName ? { ...h, bdeName: updatedMember.name } : h,
                    ),
                  }
                : {}),
            };
          });
          nextCreditLog = nextCreditLog.map((c) =>
            c?.bde === prevName ? { ...c, bde: updatedMember.name } : c,
          );
          nextAssignments = nextAssignments.map((a) =>
            a?.bde === prevName ? { ...a, bde: updatedMember.name } : a,
          );
        }
      }

      return {
        ...state,
        team: nextTeam,
        bdes: nextBdes,
        credits: nextCredits,
        leads: nextLeads,
        creditLog: nextCreditLog,
        assignments: nextAssignments,
      };
    }
    case "updateMemberDownloadPermission": {
      const targetId = String(action.id ?? "").toLowerCase();
      const targetEmail = String(action.email ?? "").toLowerCase();
      let matchedMember = null;
      const nextTeam = (state.team || []).map((tm) => {
        const idMatch =
          targetId && String(tm.id ?? "").toLowerCase() === targetId;
        const emailMatch =
          targetEmail && String(tm.email ?? "").toLowerCase() === targetEmail;
        if (!idMatch && !emailMatch) return tm;
        const updated = { ...tm, allowDownload: Boolean(action.allowDownload) };
        matchedMember = updated;
        return updated;
      });
      const roleSlug = matchedMember
        ? resolveMemberRoleSlug(matchedMember.role)
        : "support_admin";
      const notifRole = roleSlug === "support_admin" ? "admin" : roleSlug;
      const { actionUrl, actionLabel } = resolveDownloadTarget("", roleSlug);
      const permNotifs =
        matchedMember && roleSlug !== "admin"
          ? pushCustomNotifications([
              {
                id: `dl_perm_${Date.now()}_${String(matchedMember.email || matchedMember.name).toLowerCase()}`,
                type: "download_permission_updated",
                role: notifRole,
                targetRole: roleSlug,
                targetUser: matchedMember.name,
                targetEmail: matchedMember.email,
                title: matchedMember.allowDownload
                  ? "Direct lead download permission enabled"
                  : "Direct lead download permission disabled",
                message: matchedMember.allowDownload
                  ? "Master Admin granted direct lead download permission without approval requests."
                  : "Master Admin updated your download permission to require Master approval.",
                tone: matchedMember.allowDownload ? "green" : "amber",
                actionUrl,
                actionLabel,
              },
            ])
          : [];
      return {
        ...state,
        team: nextTeam,
        notifications: mergeNotificationLists(permNotifs, state.notifications),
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
      const uploader = action.batch.researcher || "Research Analyst";
      const batchNotifs = pushCustomNotifications([
        {
          id: `batch_${action.batch.id || Date.now()}`,
          type: "batch_uploaded",
          role: "admin",
          batchId: action.batch.id,
          title:
            fresh.length === 1
              ? `1 lead uploaded by ${uploader} awaiting review`
              : `${fresh.length} leads uploaded by ${uploader} awaiting review`,
          message: `${action.batch.fileName || "Upload"} · Category: ${action.batch.category || fresh[0]?.category || "General"}. Open Leads Review to approve or reject.`,
          tone: "blue",
          actionUrl: "/leads-review",
          actionLabel: "Review Leads",
        },
      ]);
      return {
        ...state,
        leads: [...fresh, ...state.leads],
        batches: [{ ...action.batch, draft: false }, ...state.batches],
        nextId: state.nextId + fresh.length,
        notifications: mergeNotificationLists(batchNotifs, state.notifications),
      };
    }
    case "syncUploadedBatch": {
      const serverLeads = Array.isArray(action.serverLeads)
        ? action.serverLeads
        : [];
      if (serverLeads.length === 0) return state;
      const targetBatchId =
        action.batchId || action.batch?.batchId || action.batch?.id;
      const withoutTemp = targetBatchId
        ? (state.leads || []).filter(
            (l) =>
              !(
                l.batchId === targetBatchId &&
                typeof l.id === "number"
              ),
          )
        : state.leads || [];
      const existingIds = new Set(withoutTemp.map((l) => String(l.id)));
      const newServerLeads = serverLeads.filter(
        (l) => !existingIds.has(String(l.id)),
      );
      return {
        ...state,
        leads: [...newServerLeads, ...withoutTemp],
      };
    }
    case "resubmit": {
      // Only rejected leads can be corrected; the earlier rejection is kept in history.
      let resubmittedLead = null;
      const nextLeads = state.leads.map((l) => {
        if (String(l.id) === String(action.id) && l.status === "rejected") {
          resubmittedLead = {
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
            rejectedBy: undefined,
            rejectedAt: undefined,
            reviewedOn: undefined,
            resubmittedOn: currentDate(),
          };
          return resubmittedLead;
        }
        return l;
      });
      const leadLabel =
        resubmittedLead?.company || resubmittedLead?.contact || "Lead";
      const uploader =
        resubmittedLead?.uploaderName ||
        resubmittedLead?.uploadedBy ||
        "Research Analyst";
      const resubNotifs = resubmittedLead
        ? pushCustomNotifications([
            {
              id: `resubmit_${resubmittedLead.id}_${Date.now()}`,
              type: "lead_resubmitted",
              role: "admin",
              leadId: resubmittedLead.id,
              company: leadLabel,
              title: `Resubmitted lead awaiting review: ${leadLabel}`,
              message: `${uploader} corrected and resubmitted ${leadLabel} for verification.`,
              tone: "amber",
              actionUrl: "/leads-review",
              actionLabel: "Review Leads",
            },
          ])
        : [];
      return {
        ...state,
        leads: nextLeads,
        notifications: mergeNotificationLists(resubNotifs, state.notifications),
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
      const reqNotifs = pushCustomNotifications([
        {
          id: `dl_req_${entry.id}`,
          type: "download_request",
          role: "admin",
          targetRole: "master_admin",
          requestId: entry.id,
          title: `Download permission requested by ${entry.requestedBy}`,
          message: `${entry.requestedBy} requested export from ${entry.sourcePage} (${entry.recordCount} records). Reason: ${entry.reason}`,
          tone: "amber",
          actionUrl: "/notifications?tab=downloads",
          actionLabel: "Review Request",
        },
      ]);
      return {
        ...state,
        downloadRequests: [entry, ...(state.downloadRequests || [])],
        notifications: mergeNotificationLists(reqNotifs, state.notifications),
      };
    }
    case "syncDownloadRequest": {
      const serverReq = action.request;
      if (!serverReq?.id) return state;
      const list = state.downloadRequests || [];
      const exists = list.some(
        (r) => String(r.id) === String(action.tempId) || String(r.id) === String(serverReq.id),
      );
      const oldNotifId = action.tempId ? `dl_req_${action.tempId}` : "";
      const nextNotifId = `dl_req_${serverReq.id}`;
      if (oldNotifId) {
        reconcileCustomNotification(oldNotifId, nextNotifId, {
          requestId: serverReq.id,
          tempRequestId: action.tempId,
        });
      }
      const updatedNotifications = mergeNotificationLists(
        (state.notifications || []).map((n) => {
          if (
            (oldNotifId && String(n.id) === oldNotifId) ||
            (action.tempId && String(n.requestId || "") === String(action.tempId))
          ) {
            return { ...n, id: nextNotifId, requestId: serverReq.id };
          }
          return n;
        }),
        [],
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
        notifications: updatedNotifications,
      };
    }
    case "approveDownload": {
      let targetReq = null;
      const nextRequests = (state.downloadRequests || []).map((r) => {
        if (String(r.id) === String(action.requestId) && r.status === "pending") {
          targetReq = {
            ...r,
            status: "approved",
            reviewedBy: action.reviewedBy || "Master Admin",
            reviewedOn: currentDate(),
          };
          return targetReq;
        }
        return r;
      });
      const targetRole = targetReq
        ? resolveMemberRoleSlug(targetReq.requestedByRole)
        : "support_admin";
      const notifRole = targetRole === "support_admin" ? "admin" : targetRole;
      const { actionUrl, actionLabel } = targetReq
        ? resolveDownloadTarget(targetReq.sourcePage, targetRole)
        : { actionUrl: "/reports", actionLabel: "Open Reports" };
      const appNotifs = targetReq
        ? pushCustomNotifications([
            {
              id: `dl_approved_${targetReq.id}`,
              type: "download_approved",
              role: notifRole,
              targetRole,
              targetUser: targetReq.requestedBy,
              targetEmail: targetReq.requestedByEmail || "",
              requestId: targetReq.id,
              title: `Download request approved for ${targetReq.sourcePage}`,
              message: `${targetReq.reviewedBy} approved your 1-time export from ${targetReq.sourcePage}.`,
              tone: "green",
              actionUrl,
              actionLabel,
            },
          ])
        : [];
      return {
        ...state,
        downloadRequests: nextRequests,
        notifications: mergeNotificationLists(appNotifs, state.notifications),
      };
    }
    case "rejectDownload": {
      let targetReq = null;
      const nextRequests = (state.downloadRequests || []).map((r) => {
        if (String(r.id) === String(action.requestId) && r.status === "pending") {
          targetReq = {
            ...r,
            status: "rejected",
            reviewedBy: action.reviewedBy || "Master Admin",
            reviewedOn: currentDate(),
            rejectionReason:
              action.rejectionReason || "Declined by Master Admin",
          };
          return targetReq;
        }
        return r;
      });
      const targetRole = targetReq
        ? resolveMemberRoleSlug(targetReq.requestedByRole)
        : "support_admin";
      const notifRole = targetRole === "support_admin" ? "admin" : targetRole;
      const { actionUrl, actionLabel } = targetReq
        ? resolveDownloadTarget(targetReq.sourcePage, targetRole)
        : { actionUrl: "/reports", actionLabel: "View Reports" };
      const rejNotifs = targetReq
        ? pushCustomNotifications([
            {
              id: `dl_rejected_${targetReq.id}`,
              type: "download_rejected",
              role: notifRole,
              targetRole,
              targetUser: targetReq.requestedBy,
              targetEmail: targetReq.requestedByEmail || "",
              requestId: targetReq.id,
              title: `Download request declined for ${targetReq.sourcePage}`,
              message: `${targetReq.reviewedBy} declined export from ${targetReq.sourcePage}: ${targetReq.rejectionReason}`,
              tone: "red",
              actionUrl,
              actionLabel,
            },
          ])
        : [];
      return {
        ...state,
        downloadRequests: nextRequests,
        notifications: mergeNotificationLists(rejNotifs, state.notifications),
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
