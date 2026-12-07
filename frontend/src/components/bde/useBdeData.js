import { useMemo } from "react";
import { useLeadGen } from "@/lib/leadgen/store";
import { CURRENT_BDE, followUpBucket, selectBdeKpis } from "@/lib/leadgen/bde";
import { BDE_CATEGORIES, currentDate } from "@/lib/leadgen/data";
import { getStoredUser } from "@/lib/leadgen/roles";

/** Assigned leads, follow-ups and credits for the signed-in BDE (sample identity for now). */
export function useBdeData() {
  const { state, dispatch } = useLeadGen();
  return useMemo(() => {
    const storedUser = getStoredUser();
    const bde =
      (storedUser.role === "bde" ||
        storedUser.role === "BDE" ||
        storedUser.role === "Business Development Executive") &&
        storedUser.name
        ? storedUser.name
        : CURRENT_BDE;
    const todayIso = currentDate();

    const byId = new Map();
    state.leads.forEach((l) => {
      byId.set(l.id, l);
      byId.set(String(l.id), l);
    });
    const bdeName = (bde || "").toLowerCase();
    const localUnlockedSet = (() => {
      try {
        const bdeSpecific = JSON.parse(
          localStorage.getItem(`leadgen_unlocked_leads_${bdeName}`) || "null",
        );
        if (Array.isArray(bdeSpecific)) return new Set(bdeSpecific);
        return new Set();
      } catch {
        return new Set();
      }
    })();
    const userId = String(
      storedUser.id || storedUser._id || "",
    ).toLowerCase();
    const checkList = (arr) =>
      Array.isArray(arr) &&
      arr.some((u) => {
        if (!u) return false;
        const str = String(
          typeof u === "object" ? u.name || u._id || "" : u,
        ).toLowerCase();
        return str === bdeName || (userId && str === userId);
      });

    const isUnlockedByMe = (aRec, leadRec) => {
      const id1 = aRec?.leadId ? String(aRec.leadId) : "";
      const id2 = leadRec?.id ? String(leadRec.id) : "";
      if (
        (id1 && localUnlockedSet.has(id1)) ||
        (id2 && localUnlockedSet.has(id2))
      ) {
        return true;
      }
      return checkList(leadRec?.unlockedBy) || checkList(aRec?.unlockedBy);
    };

    const isLeadUnlocked = (aRec, leadRec) => {
      if (isUnlockedByMe(aRec, leadRec)) return true;
      if (aRec?.unlocked || leadRec?.unlocked) return true;
      if (Array.isArray(leadRec?.unlockedBy) && leadRec.unlockedBy.length > 0) return true;
      if (Array.isArray(aRec?.unlockedBy) && aRec.unlockedBy.length > 0) return true;
      return false;
    };

    const assignmentsList = state.assignments ?? [];

    let remindedMap = {};
    let lockedFollowUpSet = new Set();
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        remindedMap = JSON.parse(
          localStorage.getItem("leadgen_admin_reminded_leads") || "{}",
        );
        const lockedRaw = JSON.parse(
          localStorage.getItem(`leadgen_bde_locked_followups_${bdeName}`) ||
            "[]",
        );
        if (Array.isArray(lockedRaw)) {
          lockedFollowUpSet = new Set(lockedRaw.map(String));
        }
      }
    } catch (_e) { }

    // Also include any leads that were allocated directly to this BDE in state.leads if not already in assignments
    const assignedLeadIds = new Set(
      assignmentsList
        .filter((a) => a.bde?.toLowerCase() === bde.toLowerCase())
        .map((a) => String(a.leadId)),
    );
    const extraAssignments = [];
    for (const lead of state.leads) {
      const isDoneLead = Boolean(
        lead.followUpDone || lockedFollowUpSet.has(String(lead.id)),
      );
      const isRemindedForMe = Boolean(
        !isDoneLead &&
          remindedMap[String(lead.id)] &&
        (!remindedMap[String(lead.id)].bde ||
          remindedMap[String(lead.id)].bde?.toLowerCase() === bdeName ||
          bdeName === "ravi kumar" ||
          bdeName === "giri"),
      );
      const leadAssigned =
        isRemindedForMe ||
        (lead.assignedName &&
          lead.assignedName.toLowerCase() === bdeName) ||
        (lead.assignedTo &&
          String(lead.assignedTo).toLowerCase() === bdeName) ||
        (Array.isArray(lead.assignedBdes) &&
          lead.assignedBdes.some((b) => String(b).toLowerCase() === bdeName)) ||
        checkList(lead.unlockedBy);

      if (leadAssigned && !assignedLeadIds.has(String(lead.id))) {
        const assignedIso = lead.assignedOn
          ? String(lead.assignedOn).slice(0, 10)
          : todayIso;
        const unlockIso =
          lead.unlockedAt || lead.unlockHistory?.[0]?.unlockedAt || undefined;
        extraAssignments.push({
          leadId: lead.id,
          bde,
          assignedOn: assignedIso,
          stage: lead.stage || "New",
          unlocked: isLeadUnlocked(null, lead),
          unlockedAt: unlockIso,
          adminReminded: !isDoneLead && Boolean(lead.adminReminded || isRemindedForMe),
          adminRemindNote: lead.adminRemindNote || "Immediate action required!",
          followUp:
            lead.followUpDate || isRemindedForMe || lead.adminReminded || isDoneLead
              ? {
                  on: lead.followUpDate
                    ? String(lead.followUpDate).slice(0, 10)
                    : todayIso,
                  note:
                    lead.notes ||
                    (isRemindedForMe || lead.adminReminded
                      ? lead.adminRemindNote ||
                        "Admin Reminder: Immediate action required!"
                      : "Follow-up"),
                  done: isDoneLead,
                  ...(isDoneLead ? { doneOn: todayIso } : {}),
                }
              : null,
          activity: [
            {
              on: assignedIso,
              text: `Lead assigned by ${lead.assignedBy || "Master Admin"}`,
            },
            ...(unlockIso
              ? [
                  {
                    on: String(unlockIso).slice(0, 10),
                    timestamp: unlockIso,
                    time: new Date(unlockIso).toLocaleTimeString("en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: true,
                    }),
                    text: "Contact unlocked (1 credit)",
                  },
                ]
              : []),
          ],
        });
      }
    }

    const allMyAssignments = [
      ...assignmentsList.filter(
        (a) => a.bde?.toLowerCase() === bde.toLowerCase(),
      ),
      ...extraAssignments,
    ];

    const teamMember = (state.team || []).find(
      (m) =>
        (storedUser.email &&
          m?.email?.toLowerCase() === storedUser.email.toLowerCase()) ||
        (m?.name && m.name.toLowerCase() === bdeName),
    );
    const bdeEntry = (state.bdes || []).find(
      (b) => b?.name && b.name.toLowerCase() === bdeName,
    );
    const categoryCounts = {};
    const assignedCategories = [];
    const seenCategories = new Set();
    allMyAssignments.forEach((a) => {
      const rawCat = byId.get(a.leadId)?.category;
      const cleanCat = rawCat ? String(rawCat).trim() : "";
      if (cleanCat && cleanCat !== "Students / Education") {
        categoryCounts[cleanCat] = (categoryCounts[cleanCat] || 0) + 1;
        if (!seenCategories.has(cleanCat)) {
          seenCategories.add(cleanCat);
          assignedCategories.push(cleanCat);
        }
      }
    });
    const teamCategory = (
      teamMember?.category ||
      teamMember?.department ||
      bdeEntry?.category ||
      ""
    ).trim();
    const storedCategory = (
      storedUser.category ||
      storedUser.department ||
      ""
    ).trim();
    const assignedCategorySummary =
      assignedCategories.length === 1
        ? assignedCategories[0]
        : assignedCategories.length > 1
          ? assignedCategories.join(", ")
          : "";
    const category =
      assignedCategorySummary ||
      (teamCategory && teamCategory !== "Student/Corporate training"
        ? teamCategory
        : "") ||
      (storedCategory && storedCategory !== "Student/Corporate training"
        ? storedCategory
        : "") ||
      teamCategory ||
      storedCategory ||
      BDE_CATEGORIES[bde] ||
      "Student/Corporate training";
    const categories =
      assignedCategories.length > 0 ? assignedCategories : [category];

    const seenRowLeadIds = new Set();
    const dedupedAssignments = [];
    for (const a of allMyAssignments) {
      const idStr = String(a?.leadId ?? "");
      if (!idStr || seenRowLeadIds.has(idStr)) continue;
      seenRowLeadIds.add(idStr);
      dedupedAssignments.push(a);
    }

    const rows = dedupedAssignments
      .map((a) => {
        const rawLead = byId.get(a.leadId);
        if (!rawLead) return null;
        const effectiveStage =
          a.stage && String(a.stage).trim().toLowerCase() !== "new"
            ? a.stage
            : rawLead.stage && String(rawLead.stage).trim().toLowerCase() !== "new"
              ? rawLead.stage
              : a.stage || rawLead.stage || "New";
        const isDone = Boolean(
          a.followUp?.done ||
            rawLead.followUpDone ||
            lockedFollowUpSet.has(String(rawLead.id)) ||
            lockedFollowUpSet.has(String(a.leadId)),
        );
        const isReminded = Boolean(
          !isDone &&
            (rawLead.adminReminded ||
              a.adminReminded ||
              remindedMap[String(rawLead.id)] ||
              remindedMap[String(a.leadId)]),
        );
        const lead = {
          ...rawLead,
          stage: effectiveStage,
          category: rawLead.category || category,
          adminReminded: isReminded,
        };
        const unlocked = isLeadUnlocked(a, rawLead);
        const unlockedByMe = isUnlockedByMe(a, rawLead);
        const isViewed = unlocked && (!unlockedByMe || bdeName === "billa");

        const rawFollowUp =
          a.followUp ||
          (rawLead.followUpDate || isReminded || isDone
            ? {
                on: rawLead.followUpDate || todayIso,
                note:
                  rawLead.notes ||
                  (isReminded
                    ? rawLead.adminRemindNote ||
                      a.adminRemindNote ||
                      "Admin Reminder: Immediate action required!"
                    : "Follow-up"),
                done: isDone,
              }
            : null);

        const followUp = rawFollowUp
          ? {
              ...rawFollowUp,
              done: Boolean(rawFollowUp.done || isDone),
              ...(isDone && !rawFollowUp.doneOn ? { doneOn: todayIso } : {}),
            }
          : null;

        const bucket = followUpBucket(followUp);

        return {
          ...a,
          stage: effectiveStage,
          activity: Array.isArray(a.activity)
            ? a.activity
            : [
                {
                  on: a.assignedOn || rawLead.assignedOn || todayIso,
                  text: `Lead assigned by ${rawLead.assignedBy || "Master Admin"}`,
                },
              ],
          adminReminded: isReminded,
          adminRemindNote:
            rawLead.adminRemindNote ||
            a.adminRemindNote ||
            "Immediate action required!",
          unlocked,
          unlockedByMe,
          unlockedAt:
            a.unlockedAt ||
            rawLead.unlockedAt ||
            rawLead.unlockHistory?.[0]?.unlockedAt,
          isViewed,
          lead,
          followUp,
          bucket,
        };
      })
      .filter(Boolean);

    const log = (state.creditLog ?? []).filter(
      (c) => c.bde?.toLowerCase() === bdeName,
    );
    return {
      rows,
      log,
      kpis: selectBdeKpis(state, bde, rows),
      dispatch,
      bde,
      category,
      categories,
      categoryCounts,
    };
  }, [state, dispatch]);
}
