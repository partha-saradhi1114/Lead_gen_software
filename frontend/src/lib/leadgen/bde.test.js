import { describe, expect, it } from "vitest";
import {
  buildSeedLeads,
  currentDate,
  SEED_TEST_BDES as SEED_BDES,
  SEED_TEST_CREDITS as SEED_CREDITS,
} from "./data";
import { buildSeedAssignments, CURRENT_BDE, selectBdeKpis } from "./bde";
import { leadGenReducer } from "./reducer";

const seed = () => {
  const leads = buildSeedLeads();
  return {
    leads,
    bdes: SEED_BDES,
    credits: SEED_CREDITS,
    assignments: buildSeedAssignments(leads, SEED_BDES),
    creditLog: [],
  };
};
const firstNew = (s) =>
  s.assignments.find((a) => a.bde === CURRENT_BDE && a.stage === "New");

describe("BDE rules", () => {
  it("unlocking a contact costs one credit from the BDE and the pool", () => {
    const s = seed();
    const a = firstNew(s);
    const n = leadGenReducer(s, {
      type: "bdeUnlock",
      bde: CURRENT_BDE,
      leadId: a.leadId,
    });
    expect(selectBdeKpis(n, CURRENT_BDE).used).toBe(421);
    expect(n.credits.used).toBe(1321);
  });
  it("cannot unlock when the BDE has no credits left", () => {
    const s = seed();
    s.bdes = s.bdes.map((b) =>
      b.name === CURRENT_BDE ? { ...b, used: b.allocated } : b,
    );
    const n = leadGenReducer(s, {
      type: "bdeUnlock",
      bde: CURRENT_BDE,
      leadId: firstNew(s).leadId,
    });
    expect(n).toBe(s);
  });
  it("a locked lead cannot change stage", () => {
    const s = seed();
    const n = leadGenReducer(s, {
      type: "bdeUpdate",
      bde: CURRENT_BDE,
      leadId: firstNew(s).leadId,
      stage: "Connected",
    });
    expect(n).toBe(s);
  });
  it("marking a lead Interested counts it once as connected and interested", () => {
    let s = seed();
    const id = firstNew(s).leadId;
    s = leadGenReducer(s, { type: "bdeUnlock", bde: CURRENT_BDE, leadId: id });
    s = leadGenReducer(s, {
      type: "bdeUpdate",
      bde: CURRENT_BDE,
      leadId: id,
      stage: "Interested",
    });
    s = leadGenReducer(s, {
      type: "bdeUpdate",
      bde: CURRENT_BDE,
      leadId: id,
      stage: "Converted",
    });
    const row = s.bdes.find((b) => b.name === CURRENT_BDE);
    expect(row.connected).toBe(153);
    expect(row.interested).toBe(99);
  });

  it("updates followUpDate, stage, and notes in assignments and state.leads", () => {
    let s = seed();
    const id = firstNew(s).leadId;
    s = leadGenReducer(s, { type: "bdeUnlock", bde: CURRENT_BDE, leadId: id });
    s = leadGenReducer(s, {
      type: "bdeUpdate",
      bde: CURRENT_BDE,
      leadId: id,
      stage: "Interested",
      note: "Meeting scheduled",
      followUpOn: "2026-11-27",
    });

    const assignment = s.assignments.find((a) => a.leadId === id);
    expect(assignment.followUp?.on).toBe("2026-11-27");
    expect(assignment.stage).toBe("Interested");

    const lead = s.leads.find((l) => l.id === id);
    expect(lead.followUpDate).toBe("2026-11-27");
    expect(lead.stage).toBe("Interested");
    expect(lead.notes).toBe("Meeting scheduled");
  });

  it("handles bdeRemindCall to flag lead as admin-reminded with urgent notification", () => {
    let s = seed();
    const id = firstNew(s).leadId;
    s = leadGenReducer(s, {
      type: "bdeRemindCall",
      leadId: id,
      bde: "giri",
      company: "gandhihospitals",
      contact: "naresh",
    });

    const lead = s.leads.find((l) => l.id === id);
    expect(lead.adminReminded).toBe(true);
    expect(lead.adminRemindNote).toBe("Immediate action required!");

    expect(s.notifications.length).toBeGreaterThan(0);
    const notif = s.notifications[0];
    expect(notif.targetUser).toBe("giri");
    expect(notif.title).toContain("Immediate action required");
    expect(notif.tone).toBe("red");

    // Multiple dispatches should deduplicate notifications and never duplicate
    s = leadGenReducer(s, {
      type: "bdeRemindCall",
      leadId: id,
      bde: "giri",
      company: "gandhihospitals",
      contact: "naresh",
    });
    const idNotifs = s.notifications.filter((n) => n.leadId === id);
    expect(idNotifs.length).toBe(1);
  });
  it("completes follow-up and locks it as done with bdeCompleteFollowUp", () => {
    let s = seed();
    const id = firstNew(s).leadId;
    s = leadGenReducer(s, { type: "bdeUnlock", bde: CURRENT_BDE, leadId: id });
    s = leadGenReducer(s, {
      type: "bdeRemindCall",
      leadId: id,
      bde: CURRENT_BDE,
      company: "Test Corp",
      contact: "John Doe",
    });

    // Mark done
    s = leadGenReducer(s, {
      type: "bdeCompleteFollowUp",
      bde: CURRENT_BDE,
      leadId: id,
    });

    const lead = s.leads.find((l) => l.id === id);
    expect(lead.followUpDone).toBe(true);
    expect(lead.adminReminded).toBe(false);

    const assignment = s.assignments.find((a) => a.leadId === id);
    expect(assignment.followUp?.done).toBe(true);
    expect(assignment.adminReminded).toBe(false);
  });

  it("derives BDE KPIs from leads assigned directly in state.leads when state.assignments has no rows", () => {
    const todayIso = currentDate();
    const s = {
      leads: [
        { id: 101, assignedName: "giri", stage: "New", followUpDate: todayIso },
        { id: 102, assignedName: "giri", stage: "New", adminReminded: true },
        { id: 103, assignedBdes: ["giri"], stage: "Connected – Interested", followUpDate: todayIso },
        { id: 104, assignedTo: "giri", stage: "Converted", followUpDate: "2026-11-10", followUpDone: true },
      ],
      assignments: [],
      bdes: [{ name: "giri", allocated: 500, used: 1 }],
    };

    const kpis = selectBdeKpis(s, "giri");
    expect(kpis.assigned).toBe(4);
    expect(kpis.fresh).toBe(2);
    expect(kpis.connected).toBe(2);
    expect(kpis.interested).toBe(2);
    expect(kpis.converted).toBe(1);
    expect(kpis.today).toBe(3);
    expect(kpis.overdue).toBe(0);
    expect(kpis.available).toBe(499);
  });

  it("completes a follow-up for leads assigned directly in state.leads without pre-existing assignments", () => {
    const todayIso = currentDate();
    const s = {
      leads: [
        {
          id: 201,
          company: "Medicover Diagnostics",
          assignedName: "giri",
          stage: "New",
          adminReminded: true,
          followUpDate: todayIso,
        },
      ],
      assignments: [],
      bdes: [{ name: "giri", allocated: 500, used: 1 }],
      notifications: [
        { id: "remind_201", leadId: 201, targetUser: "giri", urgent: true, tone: "red" },
      ],
    };

    const next = leadGenReducer(s, {
      type: "bdeCompleteFollowUp",
      bde: "giri",
      leadId: 201,
      followUp: { on: todayIso, note: "Admin Reminder", done: false },
    });

    const lead = next.leads.find((l) => l.id === 201);
    expect(lead.followUpDone).toBe(true);
    expect(lead.adminReminded).toBe(false);

    const assignment = next.assignments.find((a) => a.leadId === 201);
    expect(assignment).toBeDefined();
    expect(assignment.followUp?.done).toBe(true);
    expect(selectBdeKpis(next, "giri").today).toBe(0);
  });

  it("allows updating stage and notes for a lead already unlocked by another BDE", () => {
    const s = {
      leads: [
        {
          id: "lead-shared-1",
          company: "Amazon",
          contact: "Ramesh Koti",
          assignedName: "Nikitha Reddy",
          assignedBdes: ["Nikitha Reddy", "A Vishwa"],
          assignedOn: "2026-12-05",
          unlockedBy: ["Nikitha Reddy"],
          stage: "Connected – Interested",
          notes: "testing",
          followUpDate: "2026-12-04",
        },
      ],
      assignments: [],
      bdes: [{ name: "A Vishwa", allocated: 500, used: 0, connected: 0, interested: 0 }],
      notifications: [],
    };

    const next = leadGenReducer(s, {
      type: "bdeUpdate",
      bde: "A Vishwa",
      leadId: "lead-shared-1",
      stage: "Meeting Scheduled",
      note: "Demo confirmed for tomorrow",
    });

    const lead = next.leads.find((l) => l.id === "lead-shared-1");
    expect(lead.stage).toBe("Meeting Scheduled");
    expect(lead.notes).toBe("Demo confirmed for tomorrow");

    const assignment = next.assignments.find(
      (a) => a.leadId === "lead-shared-1" && a.bde === "A Vishwa",
    );
    expect(assignment).toBeDefined();
    expect(assignment.stage).toBe("Meeting Scheduled");
    expect(assignment.unlocked).toBe(true);
    expect(assignment.followUp?.on).toBe("2026-12-04");
  });
});
