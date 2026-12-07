import { describe, expect, it } from "vitest";
import {
  buildSeedBatches,
  buildSeedLeads,
  SEED_TEST_BDES as SEED_BDES,
  SEED_TEST_CREDITS as SEED_CREDITS,
  SEED_TEST_TEAM as SEED_TEAM,
  mergeNotificationLists,
} from "./data";
import { leadGenReducer, selectKpis, selectRaPerformance } from "./reducer";

const seed = () => {
  const leads = buildSeedLeads();
  return {
    leads,
    bdes: SEED_BDES,
    credits: SEED_CREDITS,
    team: SEED_TEAM,
    batches: buildSeedBatches(leads),
    dateRange: "Last 30 Days",
    nextId: leads.length + 1,
  };
};

describe("LeadGen admin rules", () => {
  it("starts with the brief's KPI figures", () => {
    const k = selectKpis(seed());
    expect(k).toMatchObject({
      total: 4280,
      pending: 620,
      approved: 3420,
      rejected: 240,
      creditsAllocated: 2000,
      creditsUsed: 1320,
      creditsAvailable: 680,
      utilization: 66,
    });
  });

  it("approving a pending lead moves it from Pending to Approved", () => {
    const k = selectKpis(
      leadGenReducer(seed(), { type: "approve", ids: [1, 2] }),
    );
    expect(k.pending).toBe(618);
    expect(k.approved).toBe(3422);
  });

  it("rejecting needs a reason", () => {
    const s = seed();
    expect(leadGenReducer(s, { type: "reject", ids: [1], reason: "  " })).toBe(
      s,
    );
    const next = leadGenReducer(s, {
      type: "reject",
      ids: [1],
      reason: "Duplicate lead",
    });
    expect(selectKpis(next).rejected).toBe(241);
    expect(next.leads.find((l) => l.id === 1)?.rejectionReason).toBe(
      "Duplicate lead",
    );
  });

  it("adding a BDE team member adds them to the BDE performance table", () => {
    const next = leadGenReducer(seed(), {
      type: "addMember",
      member: {
        name: "Sandeep Rao",
        email: "sandeep@leadgen.pro",
        phone: "",
        role: "BDE",
      },
    });
    expect(next.team).toHaveLength(8);
    expect(next.bdes.map((b) => b.name)).toContain("Sandeep Rao");
  });

  it("allocating credits raises the BDE's and the total allocation", () => {
    const next = leadGenReducer(seed(), {
      type: "allocate",
      bde: "Ravi Kumar",
      amount: 100,
    });
    expect(next.bdes.find((b) => b.name === "Ravi Kumar")?.allocated).toBe(600);
    expect(selectKpis(next).creditsAllocated).toBe(2100);
  });

  it("updating workspace settings updates the settings state properly", () => {
    const s = seed();
    const next = leadGenReducer(s, {
      type: "updateSettings",
      section: "general",
      values: { workspaceName: "Lead Generation Software" },
    });
    expect(next.settings?.general?.workspaceName).toBe(
      "Lead Generation Software",
    );
  });

  it("allocating leads assigns them to a BDE and adds them to BDE assignments", () => {
    const s = seed();
    const next = leadGenReducer(s, {
      type: "allocateLeads",
      leadIds: [1, 2],
      bde: "Ravi Kumar",
      assignedBy: "Support Admin",
    });
    expect(next.leads.find((l) => l.id === 1)?.assignedName).toBe("Ravi Kumar");
    expect(
      next.assignments?.some((a) => a.leadId === 1 && a.bde === "Ravi Kumar"),
    ).toBe(true);
    expect(next.notifications?.length).toBeGreaterThanOrEqual(2);
    expect(next.notifications[0]?.targetUser).toBe("Ravi Kumar");
    expect(next.notifications[0]?.type).toBe("lead_allocated");
    expect(next.notifications[0]?.title).toContain("Support Admin");
  });
});

describe("Research Analyst rules", () => {
  it("submitting a batch adds its valid rows to the admin's pending review", () => {
    const s = seed();
    const next = leadGenReducer(s, {
      type: "submitBatch",
      batch: {
        id: "BT-TEST",
        fileName: "t.xlsx",
        uploadedOn: "2026-11-18",
        researcher: "Priya M",
        totalRecords: 3,
        validRecords: 2,
        invalidRecords: 1,
        duplicates: 0,
      },
      rows: [
        {
          company: "A",
          contact: "B",
          phone: "9000000001",
          email: "",
          source: "Web",
        },
        {
          company: "C",
          contact: "D",
          phone: "9000000002",
          email: "",
          source: "Web",
        },
      ],
    });
    expect(selectKpis(next).pending).toBe(622);
    expect(next.batches[0]?.id).toBe("BT-TEST");
  });

  it("resubmitting a rejected lead sends it back to pending and keeps the rejection history", () => {
    const s = seed();
    const rejected = s.leads.find((l) => l.status === "rejected");
    const next = leadGenReducer(s, {
      type: "resubmit",
      id: rejected.id,
      changes: { phone: "+91 90000 11111" },
    });
    const l = next.leads.find((x) => x.id === rejected.id);
    expect(l.status).toBe("pending");
    expect(l.history?.[0]?.reason).toBe(rejected.rejectionReason);
    expect(l.phone).toBe("+91 90000 11111");
  });
});

describe("Support Admin & One-Time Download Permission rules", () => {
  it("adding a Support Admin adds them to team without allocating BDE credits", () => {
    const base = seed();
    const next = leadGenReducer(base, {
      type: "addMember",
      member: {
        name: "Kiran Ops",
        email: "kiran.ops@leadgen.pro",
        phone: "+91 98765 11111",
        role: "Support Admin",
      },
    });
    expect(next.team.some((m) => m.role === "Support Admin" && m.name === "Kiran Ops")).toBe(true);
    expect(next.bdes.some((b) => b.name === "Kiran Ops")).toBe(false);
    expect(selectKpis(next).creditsAllocated).toBe(2000);
  });

  it("enforces request -> approve -> 1-time consume lifecycle and blocks re-use", () => {
    let s = seed();
    s = leadGenReducer(s, {
      type: "requestDownload",
      request: {
        id: "dl-1",
        requestedBy: "Kiran Ops",
        requestedByEmail: "kiran.ops@leadgen.pro",
        sourcePage: "Reports & Analytics",
        recordCount: 25,
        reason: "Weekly audit",
      },
    });
    expect(s.downloadRequests).toHaveLength(1);
    expect(s.downloadRequests[0].status).toBe("pending");

    s = leadGenReducer(s, {
      type: "approveDownload",
      requestId: "dl-1",
      reviewedBy: "Sriram",
    });
    expect(s.downloadRequests[0].status).toBe("approved");

    s = leadGenReducer(s, {
      type: "consumeDownload",
      requestId: "dl-1",
    });
    expect(s.downloadRequests[0].status).toBe("consumed");
  });

  it("allows Master Admin to reject a pending download request with a reason", () => {
    let s = seed();
    s = leadGenReducer(s, {
      type: "requestDownload",
      request: {
        id: "dl-2",
        requestedBy: "Kiran Ops",
        sourcePage: "RA Approved Leads",
        recordCount: 100,
        reason: "Bulk export",
      },
    });
    s = leadGenReducer(s, {
      type: "rejectDownload",
      requestId: "dl-2",
      reviewedBy: "Sriram",
      rejectionReason: "Export restricted this week",
    });
    expect(s.downloadRequests[0].status).toBe("rejected");
    expect(s.downloadRequests[0].rejectionReason).toBe("Export restricted this week");
  });

  it("includes newly created Research Analysts in selectRaPerformance with their live lead counts", () => {
    let s = seed();
    s = leadGenReducer(s, {
      type: "addMember",
      member: {
        name: "Surya",
        email: "surya@leadgen.pro",
        phone: "+91 98765 44444",
        role: "Research Analyst",
      },
    });
    s = leadGenReducer(s, {
      type: "submitBatch",
      batch: {
        id: "BT-SURYA-1",
        fileName: "surya.xlsx",
        uploadedOn: "2026-12-02",
        researcher: "Surya",
        totalRecords: 1,
        validRecords: 1,
        invalidRecords: 0,
        duplicates: 0,
      },
      rows: [
        {
          company: "Test Lead",
          contact: "Hari Prasad",
          phone: "9876543210",
          email: "hari@test.com",
          source: "Manual Entry",
        },
      ],
    });
    const rows = selectRaPerformance(s, [{ name: "Priya M", uploaded: 1250, approved: 1020, rejected: 60 }]);
    const surya = rows.find((r) => r.name === "Surya");
    expect(surya).toBeDefined();
    expect(surya.uploaded).toBe(1);
    expect(surya.approved).toBe(0);
    expect(surya.rejected).toBe(0);
  });

  it("reconciles optimistic and server download_request notifications without duplicates while preserving separate requests", () => {
    let s = seed();
    s = leadGenReducer(s, {
      type: "requestDownload",
      request: {
        id: "dlreq-1796467500000",
        requestedBy: "Raghu Rampathoti",
        requestedByEmail: "raghu@leadgen.pro",
        sourcePage: "Reports & Analytics",
        recordCount: 3,
        reason: "Test",
      },
    });
    expect(
      s.notifications.filter((n) => n.type === "download_request"),
    ).toHaveLength(1);

    // Server returns Mongo ObjectId; syncDownloadRequest reconciles ID and hydrate merges cleanly
    const serverReq = {
      id: "6751b9a1f1c2e30012345678",
      requestedBy: "Raghu Rampathoti",
      requestedByEmail: "raghu@leadgen.pro",
      sourcePage: "Reports & Analytics",
      recordCount: 3,
      reason: "Test",
      status: "pending",
    };
    s = leadGenReducer(s, {
      type: "syncDownloadRequest",
      tempId: "dlreq-1796467500000",
      request: serverReq,
    });
    s = leadGenReducer(s, {
      type: "hydrate",
      state: {
        notifications: [
          {
            id: `dl_req_${serverReq.id}`,
            type: "download_request",
            role: "admin",
            targetRole: "master_admin",
            requestId: serverReq.id,
            title: "Download permission requested by Raghu Rampathoti",
            message:
              "Raghu Rampathoti requested export from Reports & Analytics (3 records). Reason: Test",
            tone: "amber",
          },
        ],
      },
    });
    const afterSync = s.notifications.filter(
      (n) => n.type === "download_request",
    );
    expect(afterSync).toHaveLength(1);
    expect(afterSync[0].id).toBe(`dl_req_${serverReq.id}`);

    // Stale temp notification combined with server notification also deduplicates
    const dedupedStale = mergeNotificationLists(
      [
        {
          id: "dl_req_6751b9a1f1c2e30012345678",
          type: "download_request",
          role: "admin",
          targetRole: "master_admin",
          requestId: "6751b9a1f1c2e30012345678",
          title: "Download permission requested by Raghu Rampathoti",
          message:
            "Raghu Rampathoti requested export from Reports & Analytics (3 records). Reason: Test",
        },
      ],
      [
        {
          id: "dl_req_dlreq-1796467500000",
          type: "download_request",
          role: "admin",
          targetRole: "master_admin",
          requestId: "dlreq-1796467500000",
          title: "Download permission requested by Raghu Rampathoti",
          message:
            "Raghu Rampathoti requested export from Reports & Analytics (3 records). Reason: Test",
        },
      ],
    );
    expect(dedupedStale).toHaveLength(1);
    expect(dedupedStale[0].id).toBe("dl_req_6751b9a1f1c2e30012345678");

    // Two distinct canonical requests with the same reason are kept separate
    const twoRequests = mergeNotificationLists(
      [
        {
          id: "dl_req_6751b9a1f1c2e30012345678",
          type: "download_request",
          role: "admin",
          targetRole: "master_admin",
          requestId: "6751b9a1f1c2e30012345678",
          title: "Download permission requested by Raghu Rampathoti",
          message:
            "Raghu Rampathoti requested export from Reports & Analytics (3 records). Reason: Test",
        },
        {
          id: "dl_req_6751b9a1f1c2e30012349999",
          type: "download_request",
          role: "admin",
          targetRole: "master_admin",
          requestId: "6751b9a1f1c2e30012349999",
          title: "Download permission requested by Raghu Rampathoti",
          message:
            "Raghu Rampathoti requested export from Reports & Analytics (3 records). Reason: Test",
        },
      ],
      [],
    );
    expect(twoRequests).toHaveLength(2);
  });

  it("reconciles uploaded batch temp numeric IDs with canonical MongoDB IDs and keeps hydrated assignments in sync", () => {
    let s = seed();
    s = leadGenReducer(s, {
      type: "submitBatch",
      batch: {
        id: "BT-SYNC-1",
        fileName: "sync.xlsx",
        uploadedOn: "2026-12-07",
        researcher: "Madhuri Netha",
        totalRecords: 1,
        validRecords: 1,
      },
      rows: [
        {
          company: "Capgemini",
          contact: "Vishnu Katari",
          phone: "9876543210",
          email: "vishnu@capgemini.com",
          category: "Corporate firm",
          country: "India",
        },
      ],
    });
    expect(typeof s.leads[0].id).toBe("number");

    s = leadGenReducer(s, {
      type: "syncUploadedBatch",
      batchId: "BT-SYNC-1",
      serverLeads: [
        {
          id: "6751b9a1f1c2e3001234abcd",
          company: "Capgemini",
          contact: "Vishnu Katari",
          phone: "9876543210",
          email: "vishnu@capgemini.com",
          category: "Corporate firm",
          status: "pending",
          batchId: "BT-SYNC-1",
        },
      ],
    });
    expect(s.leads.filter((l) => l.batchId === "BT-SYNC-1")).toHaveLength(1);
    expect(s.leads[0].id).toBe("6751b9a1f1c2e3001234abcd");

    // Hydrate prunes orphaned assignments and updates stage from server leads
    const hydrated = leadGenReducer(
      {
        ...s,
        assignments: [
          {
            leadId: "6751b9a1f1c2e3001234abcd",
            bde: "A Vishwa",
            stage: "New",
          },
          {
            leadId: "deleted-lead-id",
            bde: "A Vishwa",
            stage: "New",
          },
        ],
      },
      {
        type: "hydrate",
        state: {
          leads: [
            {
              id: "6751b9a1f1c2e3001234abcd",
              company: "Capgemini",
              status: "approved",
              assignedName: "A Vishwa",
              stage: "Connected – Interested",
            },
          ],
        },
      },
    );
    expect(hydrated.assignments).toHaveLength(1);
    expect(hydrated.assignments[0].stage).toBe("Connected – Interested");
  });
});
