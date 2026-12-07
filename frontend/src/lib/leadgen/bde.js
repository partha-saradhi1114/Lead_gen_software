import {
  TODAY,
  currentDate,
  isoDaysBefore,
  mergeNotificationLists,
  pushCustomNotifications,
} from "./data";

/** Sample signed-in BDE until real roles arrive with the backend. */
export const CURRENT_BDE = "Ravi Kumar";

export const BDE_STAGE_GROUPS = [
  {
    name: "Interested & Pipeline Progress",
    stages: [
      "Connected – Interested",
      "Meeting Scheduled",
      "Demo Required",
      "Proposal / Quotation Sent",
      "Negotiation",
      "Decision Pending",
      "Approval Pending",
      "Budget Pending",
      "Requirement Pending",
      "Payment Pending",
    ],
  },
  {
    name: "Follow-up & Channel Preference",
    stages: [
      "Call Back Requested",
      "Follow-up Required",
      "Asked to Contact via WhatsApp",
      "Email Details Requested",
      "Waiting for Response",
      "Processing",
    ],
  },
  {
    name: "Call Connectivity & Reachability",
    stages: [
      "No Answer",
      "Switched Off",
      "Not Reachable",
      "Busy",
      "Call Disconnected",
      "Out of Coverage",
      "Contact Person Unavailable",
    ],
  },
  {
    name: "Successful Conversion",
    stages: ["Converted"],
  },
  {
    name: "Disqualified & Lost",
    stages: [
      "Connected – Not Interested",
      "Lost",
      "Rejected",
      "Contact Person Changed",
      "Do Not Contact",
      "Duplicate Lead",
      "No Current Requirement",
      "Already Using Competitor",
      "Budget Issue",
      "Wrong Number",
      "Number Does Not Exist",
      "Invalid Lead",
    ],
  },
];

export const BDE_DISPOSITIONS = BDE_STAGE_GROUPS.flatMap((g) => g.stages);

export const BDE_STAGES = ["New", ...BDE_DISPOSITIONS];

/** Revealing a lead's phone and email costs one credit. */
export const UNLOCK_COST = 1;

export function normalizeStage(s) {
  if (!s) return "New";
  const str = String(s).trim().toLowerCase();
  if (str === "new") return "New";
  if (str === "interested") return "Interested";
  if (str === "connected") return "Connected";
  if (
    str === "connected - interested" ||
    str === "connected – interested"
  )
    return "Connected – Interested";
  if (
    str === "connected - not interested" ||
    str === "connected – not interested" ||
    str === "not interested" ||
    str === "not_interested"
  )
    return "Connected – Not Interested";
  if (str === "converted" || str === "closed" || str === "closed won")
    return "Converted";

  // Check exact case-insensitive match against all 36 dispositions
  const matched = BDE_DISPOSITIONS.find(
    (d) =>
      d.toLowerCase() === str ||
      d.toLowerCase().replace(/–|-/g, " ") === str.replace(/–|-/g, " "),
  );
  if (matched) return matched;

  // Legacy mappings
  if (
    str === "awaiting response" ||
    str === "awaiting_response" ||
    str === "waiting for response"
  )
    return "Waiting for Response";
  if (
    str === "temporarily unavailable" ||
    str === "temporarily_unavailable" ||
    str === "out of coverage" ||
    str === "out-of-coverage"
  )
    return "Out of Coverage";
  if (str === "contacted")
    return "Connected";

  return s;
}

const INTERESTED_STAGES = new Set([
  "Connected – Interested",
  "Interested",
  "Converted",
]);

const CONNECTED_STAGES = new Set([
  ...INTERESTED_STAGES,
  "Connected",
  "Connected – Not Interested",
]);

export const isConnected = (s) => CONNECTED_STAGES.has(normalizeStage(s));
export const isInterested = (s) => INTERESTED_STAGES.has(normalizeStage(s));

/** Deterministic assignments: approved leads handed to each BDE. */
export function buildSeedAssignments(leads, bdes) {
  const approved = leads.filter((l) => l.status === "approved");
  const out = [];
  const pattern = [
    "New",
    "New",
    "Call Back Requested",
    "Connected – Interested",
    "Meeting Scheduled",
    "Connected – Not Interested",
    "Waiting for Response",
    "Converted",
    "New",
    "Follow-up Required",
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

const touch = (state, leadId, bde, fn, fallback = null) => {
  const list = state.assignments ?? [];
  const bdeLower = (bde || "").toLowerCase();
  const exists = list.some(
    (a) =>
      String(a.leadId) === String(leadId) &&
      a.bde?.toLowerCase() === bdeLower,
  );
  const assignments = exists
    ? list.map((a) =>
        String(a.leadId) === String(leadId) &&
        a.bde?.toLowerCase() === bdeLower
          ? fn(a)
          : a,
      )
    : [
        ...list,
        fn({
          leadId,
          bde: fallback?.bde || bde,
          assignedOn: fallback?.assignedOn || currentDate(),
          stage: fallback?.stage || "New",
          unlocked: fallback?.unlocked ?? true,
          followUp: fallback?.followUp ?? null,
          activity: Array.isArray(fallback?.activity) ? fallback.activity : [],
        }),
      ];
  return {
    ...state,
    assignments,
  };
};

export function bdeReducer(state, action) {
  const targetBde = (action.bde || "").toLowerCase();
  const list = state.assignments ?? [];
  let a = list.find(
    (x) =>
      String(x.leadId) === String(action.leadId) &&
      (x.bde === action.bde || (x.bde || "").toLowerCase() === targetBde),
  );

  if (!a) {
    const lead = (state.leads || []).find(
      (l) => String(l.id) === String(action.leadId),
    );
    if (lead) {
      const isAssigned =
        !targetBde ||
        (lead.assignedName && lead.assignedName.toLowerCase() === targetBde) ||
        (lead.assignedTo && String(lead.assignedTo).toLowerCase() === targetBde) ||
        (Array.isArray(lead.assignedBdes) &&
          lead.assignedBdes.some((b) => String(b).toLowerCase() === targetBde)) ||
        lead.adminReminded ||
        Boolean(action.followUp);
      if (isAssigned) {
        const isUnlocked =
          Boolean(lead.unlocked) ||
          (Array.isArray(lead.unlockedBy) && lead.unlockedBy.length > 0);
        const assignedIso = lead.assignedOn
          ? String(lead.assignedOn).slice(0, 10)
          : currentDate();
        a = {
          leadId: lead.id,
          bde: action.bde,
          assignedOn: assignedIso,
          stage: lead.stage || "New",
          unlocked: isUnlocked,
          followUp:
            action.followUp ||
            (lead.followUpDate || lead.adminReminded
              ? {
                  on: lead.followUpDate || currentDate(),
                  note: lead.notes || "Follow up",
                  done: Boolean(lead.followUpDone),
                }
              : null),
          activity: [
            {
              on: assignedIso,
              text: `Lead assigned by ${lead.assignedBy || "Master Admin"} to ${action.bde}`,
            },
          ],
        };
      }
    }
  }

  switch (action.type) {
    case "bdeUnlock": {
      if (!a || a.unlocked) return state;
      let row = state.bdes.find(
        (b) => b.name?.toLowerCase() === action.bde?.toLowerCase(),
      );
      if (!row) {
        row = {
          name: action.bde,
          allocated: 500,
          used: 0,
          connected: 0,
          interested: 0,
        };
      }
      if (row.allocated - row.used < UNLOCK_COST) return state;
      const unlockNow = new Date();
      const unlockDate = currentDate();
      const unlockIso = unlockNow.toISOString();
      const unlockTime = unlockNow.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      const s = touch(state, a.leadId, a.bde, (x) => ({
        ...x,
        unlocked: true,
        unlockedAt: x.unlockedAt || unlockIso,
        activity: [
          ...x.activity,
          {
            on: unlockDate,
            time: unlockTime,
            timestamp: unlockIso,
            text: `Contact unlocked (${UNLOCK_COST} credit)`,
          },
        ],
      }));
      const bdeExists = state.bdes.some(
        (b) => b.name?.toLowerCase() === action.bde?.toLowerCase(),
      );
      const updatedBdes = bdeExists
        ? state.bdes.map((b) =>
            b.name?.toLowerCase() === action.bde?.toLowerCase()
              ? { ...b, used: b.used + UNLOCK_COST }
              : b,
          )
        : [...state.bdes, { ...row, used: row.used + UNLOCK_COST }];

      const unlockedLead = (state.leads || []).find(
        (l) => String(l.id) === String(action.leadId),
      );
      const unlockedLabel =
        unlockedLead?.company || unlockedLead?.contact || "Individual Lead";

      return {
        ...s,
        leads: (state.leads || []).map((l) =>
          String(l.id) === String(action.leadId)
            ? {
                ...l,
                unlocked: true,
                unlockedAt: l.unlockedAt || unlockIso,
                unlockedBy: Array.isArray(l.unlockedBy)
                  ? [...new Set([...l.unlockedBy, action.bde])]
                  : [action.bde],
                unlockHistory: Array.isArray(l.unlockHistory)
                  ? l.unlockHistory.some((h) => h?.bdeName === action.bde)
                    ? l.unlockHistory
                    : [...l.unlockHistory, { bdeName: action.bde, unlockedAt: unlockIso }]
                  : [{ bdeName: action.bde, unlockedAt: unlockIso }],
              }
            : l,
        ),
        bdes: updatedBdes,
        credits: { ...state.credits, used: state.credits.used + UNLOCK_COST },
        creditLog: [
          {
            on: unlockDate,
            timestamp: unlockIso,
            bde: action.bde,
            kind: "Used",
            amount: UNLOCK_COST,
            leadId: a.leadId,
            leadCompany: unlockedLabel,
            note: `Unlocked ${unlockedLabel}`,
          },
          ...(state.creditLog ?? []),
        ],
      };
    }
    case "bdeUpdate": {
      const normStage = normalizeStage(action.stage);
      const matchedLead = (state.leads || []).find(
        (l) => String(l.id) === String(action.leadId),
      );
      let localUnlockedHit = false;
      try {
        if (typeof window !== "undefined" && window.localStorage && action.bde) {
          const raw = JSON.parse(
            localStorage.getItem(
              `leadgen_unlocked_leads_${String(action.bde).toLowerCase()}`,
            ) || "[]",
          );
          if (Array.isArray(raw)) {
            localUnlockedHit = raw.map(String).includes(String(action.leadId));
          }
        }
      } catch (_e) {}
      const isEffectiveUnlocked = Boolean(
        action.unlocked ||
          localUnlockedHit ||
          a?.unlocked ||
          matchedLead?.unlocked ||
          (Array.isArray(matchedLead?.unlockedBy) &&
            matchedLead.unlockedBy.length > 0),
      );
      if (
        !a ||
        !isEffectiveUnlocked ||
        (!BDE_STAGES.includes(action.stage) &&
          !BDE_STAGES.includes(normStage) &&
          action.stage !== "Interested" &&
          action.stage !== "Connected")
      )
        return state;
      const finalStage = normalizeStage(action.stage) || action.stage;
      const followUp = action.followUpOn
        ? {
            on: action.followUpOn,
            note: action.note?.trim() || "Follow up",
            done: false,
          }
        : a.followUp
          ? {
              ...a.followUp,
              ...(action.note !== undefined
                ? { note: action.note?.trim() || a.followUp.note }
                : {}),
            }
          : null;
      const prevStage =
        a.stage && normalizeStage(a.stage) !== "New"
          ? a.stage
          : matchedLead?.stage || a.stage;
      const connectedDelta =
        (isConnected(finalStage) ? 1 : 0) - (isConnected(prevStage) ? 1 : 0);
      const interestedDelta =
        (isInterested(finalStage) ? 1 : 0) - (isInterested(prevStage) ? 1 : 0);
      const updateDate = currentDate();
      const s = touch(
        state,
        a.leadId,
        a.bde,
        (x) => ({
          ...x,
          unlocked: true,
          stage: finalStage,
          followUp,
          activity: [
            ...(Array.isArray(x.activity) ? x.activity : []),
            ...(finalStage !== x.stage
              ? [{ on: updateDate, text: `Marked ${finalStage}` }]
              : []),
            ...(action.note?.trim() &&
            action.note.trim() !== (matchedLead?.notes || a.followUp?.note || "").trim()
              ? [{ on: updateDate, text: action.note.trim() }]
              : []),
            ...(action.followUpOn &&
            action.followUpOn !== (a.followUp?.on || matchedLead?.followUpDate || "")
              ? [{ on: updateDate, text: `Follow-up set for ${action.followUpOn}` }]
              : []),
          ],
        }),
        a,
      );
      const leadLabel =
        matchedLead?.company || matchedLead?.contact || "Lead";
      const stageNotifs =
        finalStage !== a.stage &&
        ["Interested", "Connected - Interested", "Connected – Interested", "Meeting Scheduled", "Converted"].includes(
          finalStage,
        )
          ? pushCustomNotifications([
              {
                id: `stage_${action.leadId}_${Date.now()}`,
                type: "pipeline_update",
                role: "admin",
                leadId: action.leadId,
                company: leadLabel,
                title: `${action.bde || a.bde} moved ${leadLabel} to ${finalStage}`,
                message: `Pipeline update recorded for ${leadLabel}.`,
                tone: "green",
                actionUrl: "/operations",
                actionLabel: "View Operations",
              },
            ])
          : [];
      return {
        ...s,
        leads: (state.leads || []).map((l) =>
          String(l.id) === String(action.leadId)
            ? {
                ...l,
                stage: finalStage ?? l.stage,
                notes: action.note !== undefined ? action.note : l.notes,
                followUpDate:
                  action.followUpOn !== undefined
                    ? action.followUpOn
                    : l.followUpDate,
              }
            : l,
        ),
        bdes: (state.bdes || []).map((b) =>
          b.name?.toLowerCase() === String(action.bde || "").toLowerCase()
            ? {
                ...b,
                connected: Math.max(0, (b.connected || 0) + connectedDelta),
                interested: Math.max(0, (b.interested || 0) + interestedDelta),
              }
            : b,
        ),
        notifications: mergeNotificationLists(stageNotifs, s.notifications),
      };
    }
    case "bdeRemindCall": {
      const bdeTarget =
        action.bde && action.bde !== "Unassigned"
          ? action.bde
          : action.assignedName || CURRENT_BDE;
      const leadIdStr = String(action.leadId);
      const notifId = `remind_${leadIdStr}`;

      const newNotif = {
        id: notifId,
        role: "bde",
        targetUser: bdeTarget,
        title: `Immediate action required: Follow up with ${action.company || "lead"}!`,
        message: `Admin requested an immediate call with ${action.company || "lead"} (${action.contact || ""}).`,
        time: "Just now",
        tone: "red",
        urgent: true,
        leadId: action.leadId,
        company: action.company,
        createdAt: new Date().toISOString(),
      };

      try {
        if (typeof window !== "undefined" && window.localStorage) {
          const storedNotifs = JSON.parse(
            localStorage.getItem("leadgen_custom_notifications") || "[]",
          );
          // DEDUPLICATE: Filter out any existing reminder for this lead so it NEVER duplicates
          const dedupedStored = storedNotifs.filter(
            (n) => String(n.leadId) !== leadIdStr && String(n.id) !== notifId,
          );
          dedupedStored.unshift(newNotif);
          localStorage.setItem(
            "leadgen_custom_notifications",
            JSON.stringify(dedupedStored),
          );

          const remindedLeads = JSON.parse(
            localStorage.getItem("leadgen_admin_reminded_leads") || "{}",
          );
          remindedLeads[leadIdStr] = {
            bde: bdeTarget,
            remindedAt: new Date().toISOString(),
            company: action.company,
            contact: action.contact,
          };
          localStorage.setItem(
            "leadgen_admin_reminded_leads",
            JSON.stringify(remindedLeads),
          );
        }
      } catch (_e) {}

      const existingNotifs = state.notifications ?? [];
      const dedupedNotifs = existingNotifs.filter(
        (n) => String(n.leadId) !== leadIdStr && String(n.id) !== notifId,
      );

      const remindDate = currentDate();
      const s = touch(state, action.leadId, bdeTarget, (x) => ({
        ...x,
        adminReminded: true,
        adminRemindNote: "Immediate action required!",
        adminRemindedAt: new Date().toISOString(),
        followUp: x.followUp || {
          on: action.followUpDate || remindDate,
          note: action.notes || "Admin Reminder: Immediate action required!",
          done: false,
        },
        activity: [
          ...(x.activity || []),
          {
            on: remindDate,
            text: "Admin follow-up reminder sent. Immediate action required!",
          },
        ],
      }));

      // Deduplicate state notifications as well
      const cleanNotifications = (state.notifications || []).filter(
        (n) => String(n.leadId) !== leadIdStr && String(n.id) !== notifId,
      );

      return {
        ...s,
        leads: (state.leads || []).map((l) =>
          String(l.id) === leadIdStr
            ? {
                ...l,
                adminReminded: true,
                adminRemindedAt: new Date().toISOString(),
                adminRemindNote: "Immediate action required!",
                followUpDate: l.followUpDate || action.followUpDate || remindDate,
              }
            : l,
        ),
        notifications: [newNotif, ...cleanNotifications],
      };
    }
    case "bdeCompleteFollowUp": {
      const matchedLead = (state.leads || []).find(
        (l) => String(l.id) === String(action.leadId),
      );
      const completedDate = currentDate();
      const baseFollowUp =
        a?.followUp ||
        action.followUp ||
        (matchedLead?.followUpDate
          ? {
              on: matchedLead.followUpDate,
              note: matchedLead.notes || "Follow up",
              done: Boolean(matchedLead.followUpDone),
            }
          : {
              on: completedDate,
              note:
                matchedLead?.adminRemindNote ||
                "Admin Reminder: Immediate action required!",
              done: Boolean(matchedLead?.followUpDone),
            });
      if (a?.followUp?.done || baseFollowUp?.done) return state;

      const effectiveBde = action.bde || a?.bde || CURRENT_BDE;
      const leadIdStr = String(action.leadId);
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          const remindedLeads = JSON.parse(
            localStorage.getItem("leadgen_admin_reminded_leads") || "{}",
          );
          if (remindedLeads[leadIdStr]) {
            delete remindedLeads[leadIdStr];
            localStorage.setItem(
              "leadgen_admin_reminded_leads",
              JSON.stringify(remindedLeads),
            );
          }

          // Update any custom urgent notification for this lead so it is no longer red/urgent
          const storedNotifs = JSON.parse(
            localStorage.getItem("leadgen_custom_notifications") || "[]",
          );
          if (Array.isArray(storedNotifs) && storedNotifs.length > 0) {
            const updatedNotifs = storedNotifs.map((n) =>
              String(n.leadId) === leadIdStr || String(n.id) === `remind_${leadIdStr}`
                ? {
                    ...n,
                    tone: "green",
                    urgent: false,
                    completed: true,
                    title: `Completed: Follow up with ${n.company || "lead"}`,
                  }
                : n,
            );
            localStorage.setItem(
              "leadgen_custom_notifications",
              JSON.stringify(updatedNotifs),
            );
          }

          const bdeKey = (effectiveBde || "").toLowerCase();
          const stored = JSON.parse(
            localStorage.getItem(`leadgen_bde_locked_followups_${bdeKey}`) ||
              "[]",
          );
          const nextLocked = Array.isArray(stored) ? [...stored] : [];
          if (!nextLocked.map(String).includes(leadIdStr)) {
            nextLocked.push(leadIdStr);
            localStorage.setItem(
              `leadgen_bde_locked_followups_${bdeKey}`,
              JSON.stringify(nextLocked),
            );
          }
        }
      } catch (_e) {}

      const s = touch(
        state,
        a?.leadId ?? action.leadId,
        effectiveBde,
        (x) => ({
          ...x,
          adminReminded: false,
          followUp: {
            ...baseFollowUp,
            ...(x.followUp || {}),
            done: true,
            doneOn: completedDate,
          },
          activity: [
            ...(x.activity || []),
            {
              on: completedDate,
              text: `Follow-up completed${action.note?.trim() ? `: ${action.note.trim()}` : ""}`,
            },
          ],
        }),
        a || {
          leadId: action.leadId,
          bde: effectiveBde,
          assignedOn: matchedLead?.assignedOn || completedDate,
          stage: matchedLead?.stage || "New",
          unlocked: Boolean(matchedLead?.unlocked),
          followUp: baseFollowUp,
        },
      );
      return {
        ...s,
        assignments: (s.assignments || []).map((asgn) =>
          String(asgn.leadId) === leadIdStr
            ? {
                ...asgn,
                adminReminded: false,
                followUp: {
                  ...(asgn.followUp || {}),
                  done: true,
                  doneOn: completedDate,
                },
              }
            : asgn,
        ),
        leads: (state.leads || []).map((l) =>
          String(l.id) === leadIdStr
            ? {
                ...l,
                adminReminded: false,
                followUpDone: true,
                followUpDate: undefined,
              }
            : l,
        ),
        notifications: (s.notifications || []).map((n) =>
          String(n.leadId) === leadIdStr || String(n.id) === `remind_${leadIdStr}`
            ? {
                ...n,
                tone: "green",
                urgent: false,
                completed: true,
                title: `Completed: Follow up with ${n.company || "lead"}`,
              }
            : n,
        ),
      };
    }
    case "bdeRequestCredits": {
      if (
        !Number.isInteger(action.amount) ||
        action.amount <= 0 ||
        !action.reason?.trim()
      )
        return state;
      const reqNotifs = pushCustomNotifications([
        {
          id: `credit_req_${Date.now()}_${String(action.bde || "bde").toLowerCase().replace(/\s+/g, "_")}`,
          type: "credit_request",
          role: "admin",
          title: `Credit top-up requested by ${action.bde} (${action.amount} credits)`,
          message: `${action.bde} requested ${action.amount} credits. Reason: ${action.reason.trim()}`,
          tone: "amber",
          actionUrl: "/credits",
          actionLabel: "Approve Top-Up",
        },
      ]);
      return {
        ...state,
        creditLog: [
          {
            on: currentDate(),
            timestamp: new Date().toISOString(),
            bde: action.bde,
            kind: "Requested",
            amount: action.amount,
            note: action.reason.trim(),
          },
          ...(state.creditLog ?? []),
        ],
        notifications: mergeNotificationLists(reqNotifs, state.notifications),
      };
    }
    default:
      return state;
  }
}

export function followUpBucket(f) {
  if (!f) return null;
  if (typeof f === "object" && f.done) return "done";
  const todayIso = currentDate();
  const rawDate = typeof f === "string" ? f : f.on;
  const dateStr = String(rawDate || "").slice(0, 10);
  if (!dateStr) return "today";
  if (dateStr < todayIso) return "overdue";
  if (dateStr === todayIso) return "today";
  return "upcoming";
}

export function selectBdeKpis(state, bde, mergedRows = null) {
  const bdeLower = (bde || "").toLowerCase();
  let mine = Array.isArray(mergedRows) ? mergedRows : null;

  if (!mine) {
    const directAssignments = (state?.assignments ?? []).filter(
      (a) => a.bde?.toLowerCase() === bdeLower,
    );
    const assignedIds = new Set(
      directAssignments.map((a) => String(a.leadId)),
    );
    const extra = [];
    for (const lead of state?.leads ?? []) {
      const unlockedMatch =
        Array.isArray(lead.unlockedBy) &&
        lead.unlockedBy.some(
          (u) =>
            String(
              typeof u === "object" ? u.name || u._id || "" : u,
            ).toLowerCase() === bdeLower,
        );
      const isAssignedToBde =
        (lead.assignedName && lead.assignedName.toLowerCase() === bdeLower) ||
        (lead.assignedTo &&
          String(lead.assignedTo).toLowerCase() === bdeLower) ||
        (Array.isArray(lead.assignedBdes) &&
          lead.assignedBdes.some(
            (b) => String(b).toLowerCase() === bdeLower,
          )) ||
        unlockedMatch;
      if (isAssignedToBde && !assignedIds.has(String(lead.id))) {
        extra.push({
          leadId: lead.id,
          bde,
          stage: lead.stage || "New",
          unlocked: Boolean(lead.unlocked || unlockedMatch),
          lead,
          followUp:
            lead.followUpDate || lead.adminReminded
              ? {
                  on: lead.followUpDate || currentDate(),
                  note: lead.notes || "Follow-up",
                  done: Boolean(lead.followUpDone),
                }
              : null,
        });
      }
    }
    mine = [...directAssignments, ...extra];
  }

  const row = (state?.bdes ?? []).find(
    (b) => b.name?.toLowerCase() === bdeLower,
  ) ?? {
    allocated: 500,
    used: 0,
  };

  let localUnlockedCount = 0;
  try {
    if (typeof window !== "undefined") {
      const bdeSpecific = JSON.parse(
        localStorage.getItem(`leadgen_unlocked_leads_${bdeLower}`) || "null",
      );
      if (Array.isArray(bdeSpecific)) {
        localUnlockedCount = bdeSpecific.length;
      }
    }
  } catch {}

  const usedCredits = Math.max(row.used || 0, localUnlockedCount);
  const allocatedCredits = row.allocated || 500;

  const effectiveBucket = (a) => {
    if (a?.followUp?.done || a?.lead?.followUpDone) return "done";
    return a?.bucket ?? followUpBucket(a?.followUp);
  };

  const count = (fn) => mine.filter(fn).length;
  return {
    assigned: mine.length,
    fresh: count((a) => normalizeStage(a.stage) === "New"),
    unlocked: Math.max(count((a) => a.unlocked), localUnlockedCount),
    connected: count((a) => isConnected(a.stage)),
    interested: count((a) => isInterested(a.stage)),
    converted: count((a) => normalizeStage(a.stage) === "Converted"),
    overdue: count((a) => effectiveBucket(a) === "overdue"),
    today: count((a) => effectiveBucket(a) === "today"),
    upcoming: count((a) => effectiveBucket(a) === "upcoming"),
    allocated: allocatedCredits,
    used: usedCredits,
    available: Math.max(0, allocatedCredits - usedCredits),
  };
}
