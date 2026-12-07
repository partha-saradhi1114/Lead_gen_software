import React from "react";
import { describe, expect, it, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { AppRoutes } from "@/App";
import { LeadGenProvider } from "@/lib/leadgen/store";

function LocationTracker() {
  const location = useLocation();
  return (
    <div data-testid="current-location">
      {location.pathname}
      {location.search}
    </div>
  );
}

function renderAdminAt(initialEntry) {
  localStorage.setItem("token", "admin-test-token");
  localStorage.setItem(
    "user",
    JSON.stringify({
      role: "admin",
      name: "Sriram",
      email: "sriram@leadgen.pro",
    }),
  );

  return render(
    <LeadGenProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <LocationTracker />
        <AppRoutes />
      </MemoryRouter>
    </LeadGenProvider>,
  );
}

describe("Card Redirections to Suitable Panels", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("redirects Dashboard KPI cards to their suitable panels", () => {
    const cases = [
      { label: "Total Leads", expected: "/reports" },
      { label: "Pending Review", expected: "/leads-review?tab=pending" },
      { label: "Approved Leads", expected: "/leads-review?tab=approved" },
      { label: "Rejected Leads", expected: "/leads-review?tab=rejected" },
      { label: "Credits Allocated", expected: "/credits" },
      { label: "Credits Used", expected: "/credits" },
      { label: "Lead Utilization", expected: "/credits" },
    ];

    for (const { label, expected } of cases) {
      const { unmount } = renderAdminAt("/");
      const card = screen
        .getAllByText(label)
        .map((el) => el.closest("a"))
        .find(Boolean);
      expect(card).not.toBeNull();
      fireEvent.click(card);
      expect(screen.getByTestId("current-location")).toHaveTextContent(expected);
      unmount();
    }
  }, 15000);

  it("redirects Dashboard summary panels while keeping inner buttons and tabs working", () => {
    // Lead Flow -> /reports
    {
      const { unmount } = renderAdminAt("/");
      fireEvent.click(screen.getByText("Lead Flow & Status Conversion"));
      expect(screen.getByTestId("current-location")).toHaveTextContent("/reports");
      unmount();
    }

    // Team Performance -> /team?tab=bde or /team?tab=ra without breaking tab switch
    {
      const { unmount } = renderAdminAt("/");
      const raTab = screen.getByRole("tab", { name: "Research Analyst" });
      fireEvent.click(raTab);
      expect(screen.getByTestId("current-location")).toHaveTextContent("/");
      fireEvent.click(screen.getByText(/Team Performance/i));
      expect(screen.getByTestId("current-location")).toHaveTextContent(
        "/team?tab=ra",
      );
      unmount();
    }

    // Research Analyst Performance -> /research-analysts, while View Details opens dialog
    {
      const { unmount } = renderAdminAt("/");
      fireEvent.click(screen.getAllByRole("button", { name: "View Details" })[0]);
      expect(screen.getByTestId("current-location")).toHaveTextContent("/");
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      unmount();
    }
    {
      const { unmount } = renderAdminAt("/");
      fireEvent.click(screen.getByText("Research Analyst Performance"));
      expect(screen.getByTestId("current-location")).toHaveTextContent(
        "/research-analysts",
      );
      unmount();
    }

    // Follow-ups Due -> /operations, while View All opens dialog
    {
      const { unmount } = renderAdminAt("/");
      fireEvent.click(screen.getByRole("button", { name: "View All" }));
      expect(screen.getByTestId("current-location")).toHaveTextContent("/");
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      unmount();
    }
    {
      const { unmount } = renderAdminAt("/");
      fireEvent.click(screen.getByText("Follow-ups Due"));
      expect(screen.getByTestId("current-location")).toHaveTextContent(
        "/operations",
      );
      unmount();
    }

    // Credit Summary -> /credits
    {
      const { unmount } = renderAdminAt("/");
      fireEvent.click(screen.getByText("Credit Summary"));
      expect(screen.getByTestId("current-location")).toHaveTextContent("/credits");
      unmount();
    }
  }, 15000);

  it("redirects Lead Allocation cards to their suitable panels", () => {
    {
      const { unmount } = renderAdminAt("/lead-allocation");
      fireEvent.click(screen.getByText("Total Approved").closest("a"));
      expect(screen.getByTestId("current-location")).toHaveTextContent(
        "/leads-review?tab=approved",
      );
      unmount();
    }
    {
      const { unmount } = renderAdminAt("/lead-allocation");
      fireEvent.click(screen.getByText("Unallocated").closest('[role="button"]'));
      expect(screen.getByText(/Filter: Unallocated/i)).toBeInTheDocument();
      unmount();
    }
    {
      const { unmount } = renderAdminAt("/lead-allocation");
      fireEvent.click(screen.getByText("Allocated").closest("a"));
      expect(screen.getByTestId("current-location")).toHaveTextContent(
        "/operations",
      );
      unmount();
    }
    {
      const { unmount } = renderAdminAt("/lead-allocation");
      fireEvent.click(screen.getByText("Active BDEs").closest("a"));
      expect(screen.getByTestId("current-location")).toHaveTextContent(
        "/team?tab=bde",
      );
      unmount();
    }
  }, 15000);

  it("redirects Research Analysts cards to their suitable panels", () => {
    const cases = [
      { label: "Active Research Analysts", expected: "/team?tab=ra" },
      { label: "Total Uploads Reviewed", expected: "/leads-review?tab=approved" },
      { label: "Overall Quality Rate", expected: "/reports" },
      {
        label: "Flagged Duplicates / Defects",
        expected: "/leads-review?tab=rejected",
      },
    ];

    for (const { label, expected } of cases) {
      const { unmount } = renderAdminAt("/research-analysts");
      fireEvent.click(screen.getByText(label).closest("a"));
      expect(screen.getByTestId("current-location")).toHaveTextContent(expected);
      unmount();
    }
  }, 15000);

  it("filters Operations board when clicking Operations summary cards", () => {
    renderAdminAt("/operations");
    fireEvent.click(screen.getByText("Connected Leads").closest('[role="button"]'));
    expect(screen.getByRole("button", { name: "Show All" })).toBeInTheDocument();

    fireEvent.click(screen.getByText("Active Pipeline").closest('[role="button"]'));
    expect(
      screen.queryByRole("button", { name: "Show All" }),
    ).not.toBeInTheDocument();
  });

  it("redirects Reports & Analytics KPI cards to their suitable panels", () => {
    const cases = [
      { label: "Total Ingested Leads", expected: "/leads-review" },
      { label: "Approval Quality Rate", expected: "/leads-review?tab=approved" },
      {
        label: "Rejection / Defect Rate",
        expected: "/leads-review?tab=rejected",
      },
      { label: "Credit Utilization", expected: "/credits" },
    ];

    for (const { label, expected } of cases) {
      const { unmount } = renderAdminAt("/reports");
      fireEvent.click(screen.getByText(label).closest("a"));
      expect(screen.getByTestId("current-location")).toHaveTextContent(expected);
      unmount();
    }
  }, 15000);

  it("redirects BDE Dashboard KPI cards and pipeline stages to their suitable panels", () => {
    function renderBdeAt(initialEntry) {
      localStorage.setItem("token", "bde-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "bde",
          name: "A Vishwa",
          email: "vishwa@gmail.com",
        }),
      );
      return render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
            <LocationTracker />
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
    }

    const cases = [
      { label: "Assigned Leads", expected: "/bde/leads" },
      { label: "Connected", expected: "/bde/leads?filter=connected" },
      { label: "Interested", expected: "/bde/leads?filter=interested" },
      { label: "Credits Available", expected: "/bde/credits" },
      { label: "Overdue Follow-ups", expected: "/bde/follow-ups?tab=overdue" },
      { label: "Due Today", expected: "/bde/follow-ups?tab=today" },
      { label: "Upcoming", expected: "/bde/follow-ups?tab=upcoming" },
      { label: "Completed", expected: "/bde/follow-ups?tab=done" },
    ];

    for (const { label, expected } of cases) {
      const { unmount } = renderBdeAt("/bde");
      const card = screen
        .getAllByText(label)
        .map((el) => el.closest("a"))
        .find(Boolean);
      expect(card).not.toBeNull();
      fireEvent.click(card);
      expect(screen.getByTestId("current-location")).toHaveTextContent(expected);
      unmount();
    }

    // Pipeline stage row redirects to /bde/leads?stage=...
    {
      const { unmount } = renderBdeAt("/bde");
      const stageLink = screen.getByText("Meeting Scheduled").closest("a");
      expect(stageLink).not.toBeNull();
      fireEvent.click(stageLink);
      expect(screen.getByTestId("current-location")).toHaveTextContent(
        "/bde/leads?stage=Meeting%20Scheduled",
      );
      unmount();
    }
  }, 15000);

  it("computes Overdue, Due Today, Upcoming, and Connected/Interested KPI cards dynamically from current dates and stages", () => {
    const now = new Date();
    const fmtIso = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const todayIso = fmtIso(now);
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);

    localStorage.setItem("token", "bde-test-token");
    localStorage.setItem(
      "user",
      JSON.stringify({
        role: "bde",
        name: "A Vishwa",
        email: "vishwa@gmail.com",
      }),
    );
    localStorage.setItem(
      "leadgen_workspace_state",
      JSON.stringify({
        leads: [
          {
            id: 901,
            company: "Alpha Systems",
            contact: "Kiran",
            category: "Corporate firm",
            assignedName: "A Vishwa",
            status: "approved",
            stage: "Connected – Interested",
            followUpDate: fmtIso(yesterday),
          },
          {
            id: 902,
            company: "Beta Training",
            contact: "Sonia",
            category: "Student/Corporate training",
            assignedName: "A Vishwa",
            status: "approved",
            stage: "Negotiation",
            followUpDate: todayIso,
          },
          {
            id: 903,
            company: "Gamma Labs",
            contact: "Arjun",
            category: "Corporate firm",
            assignedName: "A Vishwa",
            status: "approved",
            stage: "New",
            followUpDate: fmtIso(tomorrow),
          },
        ],
        assignments: [],
        bdes: [{ name: "A Vishwa", allocated: 500, used: 1 }],
        credits: { allocated: 500, used: 1 },
      }),
    );

    render(
      <LeadGenProvider>
        <MemoryRouter initialEntries={["/bde"]}>
          <LocationTracker />
          <AppRoutes />
        </MemoryRouter>
      </LeadGenProvider>,
    );

    const overdueCard = screen.getByText("Overdue Follow-ups").closest("a");
    const todayCard = screen.getByText("Due Today").closest("a");
    const upcomingCard = screen.getByText("Upcoming").closest("a");
    const interestedCard = screen.getByText("Interested").closest("a");

    expect(overdueCard).toHaveTextContent("1");
    expect(todayCard).toHaveTextContent("1");
    expect(upcomingCard).toHaveTextContent("1");
    expect(interestedCard).toHaveTextContent("33.3% of assigned");

    // Clicking Connected filters My Leads cleanly with active filter pill
    fireEvent.click(screen.getByText("Connected").closest("a"));
    expect(screen.getByTestId("current-location")).toHaveTextContent(
      "/bde/leads?filter=connected",
    );
    expect(screen.getByText("Connected leads")).toBeInTheDocument();
    expect(screen.getByText("Alpha Systems")).toBeInTheDocument();
    expect(screen.queryByText("Beta Training")).not.toBeInTheDocument();
    expect(screen.queryByText("Gamma Labs")).not.toBeInTheDocument();
  });

  it("updates Connected and Interested KPI cards immediately after updating a lead stage in /bde/leads", () => {
    localStorage.setItem("token", "bde-test-token");
    localStorage.setItem(
      "user",
      JSON.stringify({
        role: "bde",
        name: "A Vishwa",
        email: "vishwa@gmail.com",
      }),
    );
    localStorage.setItem("leadgen_unlocked_leads_a vishwa", JSON.stringify(["950"]));
    localStorage.setItem(
      "leadgen_workspace_state",
      JSON.stringify({
        leads: [
          {
            id: 950,
            company: "Delta Corp",
            contact: "Meera",
            category: "Corporate firm",
            assignedName: "A Vishwa",
            status: "approved",
            stage: "New",
          },
        ],
        assignments: [
          {
            leadId: 950,
            bde: "A Vishwa",
            stage: "New",
            unlocked: false,
          },
        ],
        bdes: [{ name: "A Vishwa", allocated: 500, used: 1, connected: 0, interested: 0 }],
        credits: { allocated: 500, used: 1 },
      }),
    );

    render(
      <LeadGenProvider>
        <MemoryRouter initialEntries={["/bde/leads"]}>
          <LocationTracker />
          <AppRoutes />
        </MemoryRouter>
      </LeadGenProvider>,
    );

    // Update unlocked lead from New -> Connected – Interested (default in UpdateLeadDialog)
    fireEvent.click(screen.getByRole("button", { name: /Update/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

    // Navigate back to BDE Dashboard via sidebar link
    fireEvent.click(screen.getByRole("link", { name: /^Dashboard$/i }));
    expect(screen.getByTestId("current-location")).toHaveTextContent("/bde");

    const connectedCard = screen.getByText("Connected").closest("a");
    const interestedCard = screen.getByText("Interested").closest("a");
    expect(connectedCard).toHaveTextContent("1");
    expect(connectedCard).toHaveTextContent("100.0% of assigned");
    expect(interestedCard).toHaveTextContent("1");
    expect(interestedCard).toHaveTextContent("100.0% of assigned");

    // Moving that lead from Connected – Interested -> Negotiation updates both Connected and Interested cards to 0
    fireEvent.click(screen.getByRole("link", { name: /^My Leads$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Update/i }));
    fireEvent.click(screen.getByRole("button", { name: "Stage" }));
    fireEvent.click(screen.getByRole("option", { name: "Negotiation" }));
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    fireEvent.click(screen.getByRole("link", { name: /^Dashboard$/i }));

    const updatedConnected = screen.getByText("Connected").closest("a");
    expect(updatedConnected).toHaveTextContent("0");
    expect(updatedConnected).toHaveTextContent("0.0% of assigned");
    const updatedInterested = screen.getByText("Interested").closest("a");
    expect(updatedInterested).toHaveTextContent("0");
    expect(updatedInterested).toHaveTextContent("0.0% of assigned");
  }, 15000);
});
