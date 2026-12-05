import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BdeDashboard from "@/routes/bde.index";
import BdeLeads from "@/routes/bde.leads";
import { LeadGenProvider } from "@/lib/leadgen/store";

const renderWithRouter = (component, initialEntry = "/bde") =>
  render(
    <LeadGenProvider>
      <MemoryRouter initialEntries={[initialEntry]}>{component}</MemoryRouter>
    </LeadGenProvider>,
  );

describe("BDE dashboard lead navigation", () => {
  it("links every metric card to My Leads with its matching query filter", () => {
    renderWithRouter(<BdeDashboard />);

    const destinations = [
      [/^Assigned Leads:/, "/bde/leads?filter=assigned"],
      [/^Connected:/, "/bde/leads?filter=connected"],
      [/^Interested:/, "/bde/leads?filter=interested"],
      [/^Credits Available:/, "/bde/leads?filter=all"],
      [/^Overdue Follow-ups:/, "/bde/leads?filter=overdue"],
      [/^Due Today:/, "/bde/leads?filter=due-today"],
      [/^Upcoming:/, "/bde/leads?filter=upcoming"],
      [/^Converted:/, "/bde/leads?filter=completed"],
    ];

    for (const [name, destination] of destinations) {
      expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(
        destination,
      );
    }
  });

  it("preselects the lead filter from the URL and defaults to all leads", () => {
    const { unmount } = renderWithRouter(
      <BdeLeads />,
      "/bde/leads?filter=connected",
    );
    expect(
      screen.getByRole("combobox", { name: "Lead filter" }),
    ).toHaveTextContent("Connected");

    unmount();
    renderWithRouter(<BdeLeads />, "/bde/leads");
    expect(
      screen.getByRole("combobox", { name: "Lead filter" }),
    ).toHaveTextContent("All leads");
  });

  it("preselects a matching stage query", () => {
    renderWithRouter(<BdeLeads />, "/bde/leads?stage=Converted");
    expect(screen.getByRole("combobox", { name: "Stage" })).toHaveTextContent(
      "Converted",
    );
  });
});
