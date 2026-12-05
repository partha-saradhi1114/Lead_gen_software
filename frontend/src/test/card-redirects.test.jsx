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
});
