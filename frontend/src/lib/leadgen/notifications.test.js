import { describe, expect, it, beforeEach } from "vitest";
import {
  getNotificationsForUser,
  getUnseenAllocatedLeadCount,
  markBdeLeadsSeen,
  recordAllocatedBdeLeads,
  CURRENT_RA,
} from "./data";
import { CURRENT_BDE } from "./bde";

describe("Role-based notifications scoping", () => {
  const sampleExtra = [
    {
      id: "n-adm-1",
      role: "admin",
      title: "48 leads uploaded by Priya M awaiting review",
      time: "Just now",
      tone: "blue",
    },
    {
      id: "n-adm-2",
      role: "admin",
      title: "Ravi Kumar and Anitha Reddy updated pipeline",
      time: "5 min ago",
      tone: "green",
    },
    {
      id: "n-ra-1",
      role: "ra",
      targetUser: CURRENT_RA,
      title: "Batch Reviewed: 10 leads approved, 2 rejected",
      time: "10 min ago",
      tone: "green",
    },
    {
      id: "n-bde-1",
      role: "bde",
      targetUser: CURRENT_BDE,
      title: "25 leads allocated · Credit Alert: 84% credits used · 2 follow-up calls due",
      time: "15 min ago",
      tone: "amber",
    },
    {
      id: "n-bde-2",
      role: "bde",
      targetUser: "Anitha Reddy",
      title: "Credit Top-Up: Admin approved 100 bonus credits",
      time: "20 min ago",
      tone: "green",
    },
  ];

  it("delivers supervisory cross-team notifications to Master Admin", () => {
    const adminNotifs = getNotificationsForUser("admin", "Sriram", sampleExtra);
    expect(adminNotifs.length).toBeGreaterThan(0);
    expect(adminNotifs.every((n) => n.role === "admin")).toBe(true);

    const text = adminNotifs.map((n) => n.title).join(" ");
    expect(text).toContain("Priya M");
    expect(text).toContain("Ravi Kumar");
    expect(text).toContain("Anitha Reddy");
  });

  it("delivers RA-specific notifications to Research Analyst Priya M", () => {
    const raNotifs = getNotificationsForUser("ra", CURRENT_RA, sampleExtra);
    expect(raNotifs.length).toBeGreaterThan(0);
    expect(raNotifs.every((n) => n.role === "ra")).toBe(true);

    const text = raNotifs.map((n) => n.title).join(" ");
    expect(text).toContain("approved");
    expect(text).toContain("rejected");
    expect(text).not.toContain("credits remaining");
  });

  it("delivers BDE-specific notifications to BDE Ravi Kumar", () => {
    const bdeNotifs = getNotificationsForUser("bde", CURRENT_BDE, sampleExtra);
    expect(bdeNotifs.length).toBeGreaterThan(0);
    expect(bdeNotifs.every((n) => n.role === "bde")).toBe(true);

    const text = bdeNotifs.map((n) => n.title).join(" ");
    expect(text).toContain("leads allocated");
    expect(text).toContain("follow-up");
    expect(text).toContain("Credit Alert");
    expect(text).not.toContain("leads uploaded by");
  });

  it("filters persona-specific alerts between different BDEs", () => {
    const raviNotifs = getNotificationsForUser("bde", "Ravi Kumar", sampleExtra);
    const anithaNotifs = getNotificationsForUser("bde", "Anitha Reddy", sampleExtra);

    expect(raviNotifs.some((n) => n.title.includes("84% credits used"))).toBe(true);
    expect(anithaNotifs.some((n) => n.title.includes("100 bonus credits"))).toBe(true);
    expect(anithaNotifs.some((n) => n.title.includes("84% credits used"))).toBe(false);
  });

  it("starts with zero dummy notifications when no real events exist", () => {
    localStorage.clear();
    expect(getNotificationsForUser("admin", "Sriram")).toHaveLength(0);
    expect(getNotificationsForUser("ra", CURRENT_RA)).toHaveLength(0);
    expect(getNotificationsForUser("bde", CURRENT_BDE)).toHaveLength(0);
  });

  it("delivers lead allocation notifications and unseen My Leads count for allocated BDEs", () => {
    localStorage.clear();
    const extra = [
      {
        id: "alloc_501_giri",
        type: "lead_allocated",
        role: "bde",
        targetUser: "giri",
        leadId: 501,
        company: "Wipro",
        title: "New lead assigned by Master Admin: Wipro",
        time: "Just now",
        tone: "blue",
      },
    ];
    recordAllocatedBdeLeads("giri", [501]);

    const giriNotifs = getNotificationsForUser("bde", "giri", extra);
    expect(giriNotifs).toHaveLength(1);
    expect(giriNotifs[0].title).toContain("Wipro");
    expect(getUnseenAllocatedLeadCount("giri", giriNotifs, new Set())).toBe(1);

    markBdeLeadsSeen("giri", [501]);
    expect(getUnseenAllocatedLeadCount("giri", giriNotifs, new Set(["alloc_501_giri"]))).toBe(0);
  });
});
