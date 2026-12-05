import React from "react";
import { describe, expect, it, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppRoutes } from "@/App";
import { api } from "@/lib/api";
import { LEAD_CATEGORIES } from "@/lib/leadgen/data";
import { LeadGenProvider } from "@/lib/leadgen/store";
import { sanitizePersonName, validatePersonName } from "@/lib/leadgen/validation";

describe("Frontend Modules, Components & Actions Audit", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  // 1. Master Admin Area Routes
  describe("Master Admin Workspace", () => {
    beforeEach(() => {
      localStorage.setItem("token", "admin-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "admin", name: "Sriram", email: "sriram@leadgen.pro" })
      );
    });

    it("renders Master Admin Dashboard (/) without crash", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
      expect(screen.getByText("Total Leads")).toBeInTheDocument();
      expect(screen.getByText("Pending Review")).toBeInTheDocument();
      expect(screen.getByText("Approved Leads")).toBeInTheDocument();
    });

    it("renders Leads Review (/leads-review) with review actions", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/leads-review"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: "S.No" })).toBeInTheDocument();
      expect(screen.queryByRole("columnheader", { name: "#" })).not.toBeInTheDocument();
    });

    it("renders Lead Allocation (/lead-allocation) with allocation controls", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/lead-allocation"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
      expect(screen.queryByRole("columnheader", { name: "Industry" })).not.toBeInTheDocument();
      expect(screen.queryByText("All Industries")).not.toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: "Company" })).toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: "Category" })).toBeInTheDocument();

      const categoryCombo = screen
        .getAllByRole("combobox")
        .find((el) => el.textContent?.includes("All Categories"));
      expect(categoryCombo).toBeDefined();
      fireEvent.click(categoryCombo);
      expect(screen.getByRole("option", { name: "Health camp" })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "Health insurance" })).toBeInTheDocument();
      expect(screen.queryByRole("option", { name: "Health/Insurance" })).not.toBeInTheDocument();
    });

    it("renders BDE Credit Management (/credits) with quota tables", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/credits"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
    });

    it("renders Research Analysts overview (/research-analysts)", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/research-analysts"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
      expect(screen.getByText(/Research Analyst \(RA\) Quality Hub/i)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Upload Leads for RA/i })).not.toBeInTheDocument();
      expect(screen.getByRole("columnheader", { name: "Category" })).toBeInTheDocument();
      expect(screen.queryByRole("columnheader", { name: "Top Industry" })).not.toBeInTheDocument();
    });

    it("renders Team Management (/team) with member directory and diverse categories", () => {
      localStorage.setItem(
        "leadgen_team",
        JSON.stringify([
          { name: "Ravi Kumar", email: "ravi@gmail.com", phone: "+91 90000 44444", role: "BDE", category: "Student/Corporate training", status: "Active" },
          { name: "Anitha Reddy", email: "anitha@gmail.com", phone: "+91 90000 55555", role: "BDE", category: "Health/Insurance", status: "Active" },
          { name: "Kiran Varma", email: "kiran@gmail.com", phone: "+91 90000 66666", role: "BDE", category: "Corporate firm", status: "Active" },
        ]),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/team"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /^BDE/i })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /Research Analyst/i })).toBeInTheDocument();
      expect(screen.getByText("Ravi Kumar")).toBeInTheDocument();
      expect(screen.getByText("Anitha Reddy")).toBeInTheDocument();
      expect(screen.getByText("Kiran Varma")).toBeInTheDocument();
      // Diverse categories are rendered in the Category column for BDEs
      expect(screen.getAllByText("Student/Corporate training").length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText("Health/Insurance").length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText("Corporate firm").length).toBeGreaterThanOrEqual(1);
    });

    it("shifts and segregates team members between BDE and Research Analyst tabs", () => {
      localStorage.setItem(
        "leadgen_team",
        JSON.stringify([
          { name: "Ravi Kumar", email: "ravi@gmail.com", phone: "+91 90000 44444", role: "BDE", category: "Student/Corporate training", status: "Active" },
          { name: "Priya M", email: "priya@gmail.com", phone: "+91 90000 11111", role: "Research Analyst", category: "Market Research", status: "Active" },
        ]),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/team"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );

      // Initially on BDE tab
      expect(screen.getByText("Ravi Kumar")).toBeInTheDocument();
      expect(screen.queryByText("Priya M")).not.toBeInTheDocument();

      // Click Research Analyst tab
      const raTab = screen.getByRole("tab", { name: /Research Analyst/i });
      fireEvent.click(raTab);

      // Now on Research Analyst tab
      expect(screen.getByText("Priya M")).toBeInTheDocument();
      expect(screen.queryByText("Ravi Kumar")).not.toBeInTheDocument();
    });

    it("opens Add Team Member modal with Category options and custom typeable input for Others", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/team"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );

      const addBtn = screen.getByRole("button", { name: /Add Team Member/i });
      fireEvent.click(addBtn);

      expect(screen.getAllByText("Add Team Member").length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText("Student/Corporate training").length).toBeGreaterThanOrEqual(1);

      const emailInput = screen.getByLabelText(/Email \/ Gmail/i);
      const phoneInput = screen.getByLabelText(/Mobile Number/i);

      fireEvent.change(emailInput, { target: { value: "sandeep@company.com" } });
      expect(screen.getByText(/Only @gmail\.com email addresses are allowed/i)).toBeInTheDocument();

      fireEvent.change(emailInput, { target: { value: "sandeep@gmail.com" } });
      expect(screen.queryByText(/Only @gmail\.com email addresses are allowed/i)).not.toBeInTheDocument();

      expect(phoneInput).toHaveAttribute("maxLength", "10");
      fireEvent.change(phoneInput, { target: { value: "1234567890" } });
      expect(screen.getByText(/Mobile number must start with 6, 7, 8, or 9/i)).toBeInTheDocument();

      fireEvent.change(phoneInput, { target: { value: "987654321" } });
      expect(screen.getByText(/Mobile number must consist of exactly 10 digits/i)).toBeInTheDocument();

      fireEvent.change(phoneInput, { target: { value: "9876543210" } });
      expect(screen.queryByText(/must start with 6, 7, 8, or 9|exactly 10 digits/i)).not.toBeInTheDocument();
    });

    it("renders Operations (/operations) dashboard", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/operations"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
    });

    it("renders Reports & Analytics (/reports) with KPI cards & category filter", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/reports"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
    });

    it("renders Settings (/settings) with tab navigation", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/settings"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
    });
  });

  // 2. Research Analyst (RA) Area Routes
  describe("Research Analyst Workspace", () => {
    beforeEach(() => {
      localStorage.setItem("token", "ra-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "ra", name: "Priya M", email: "priya.m@leadgen.pro" })
      );
    });

    it("renders RA Dashboard (/ra) successfully", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/ra"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
    });

    it("renders RA Upload (/ra/upload) and enforces strict phone validation in Manual Lead Entry", async () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/ra/upload"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();

      const manualBtn = screen.getByRole("button", {
        name: /Manual Lead Entry/i,
      });
      fireEvent.click(manualBtn);

      const categoryTrigger = screen.getByRole("combobox", { name: /Category/i });
      // Default "Student/Corporate training" puts Company, Country, State/City, and Company Address into Not applicable state
      expect(screen.getByLabelText(/Company Name/i)).toBeDisabled();
      expect(screen.getByLabelText(/Country/i)).toBeDisabled();
      expect(screen.getByLabelText(/State \/ City/i)).toBeDisabled();
      expect(screen.getByLabelText(/Company Address/i)).toBeDisabled();
      expect(screen.getAllByPlaceholderText("Not applicable")).toHaveLength(4);

      fireEvent.click(categoryTrigger);
      expect(screen.getByRole("option", { name: "Health camp" })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "Health insurance" })).toBeInTheDocument();
      expect(screen.queryByRole("option", { name: "Health/Insurance" })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("option", { name: "Health insurance" }));
      expect(screen.getByLabelText(/State \/ City/i)).toBeDisabled();
      expect(screen.getByLabelText(/Company Address/i)).toBeDisabled();

      fireEvent.click(categoryTrigger);
      fireEvent.click(screen.getByRole("option", { name: "Health camp" }));
      expect(screen.getByLabelText(/Company Name/i)).not.toBeDisabled();
      expect(screen.getByLabelText(/Country/i)).not.toBeDisabled();
      expect(screen.getByLabelText(/State \/ City/i)).not.toBeDisabled();
      expect(screen.getByLabelText(/Company Address/i)).not.toBeDisabled();

      const countryInput = screen.getByLabelText(/Country/i);
      expect(countryInput.value).toBe("India");
      fireEvent.change(countryInput, { target: { value: "united states" } });
      expect(countryInput.value).toBe("United states");
      expect(screen.queryByText(/Country must start with a capital letter/i)).not.toBeInTheDocument();
      fireEvent.change(countryInput, { target: { value: "india" } });
      expect(countryInput.value).toBe("India");

      const phoneInput = screen.getByLabelText(/Phone Number/i);

      // Typing invalid keystrokes directly must be prevented
      fireEvent.keyDown(phoneInput, { key: "1" });
      expect(screen.getByText(/Mobile number must start with 6, 7, 8, or 9/i)).toBeInTheDocument();
      expect(phoneInput.value).toBe("");

      fireEvent.keyDown(phoneInput, { key: "a" });
      expect(screen.getByText(/Letters are not allowed in the phone number/i)).toBeInTheDocument();

      fireEvent.keyDown(phoneInput, { key: "@" });
      expect(screen.getByText(/Special characters are not allowed in the phone number/i)).toBeInTheDocument();

      fireEvent.change(phoneInput, { target: { value: "1234567890" } });
      expect(screen.getByText(/Mobile number must start with 6, 7, 8, or 9/i)).toBeInTheDocument();
      expect(phoneInput.value).toBe("");

      fireEvent.change(phoneInput, { target: { value: "987654321" } });
      expect(screen.getByText(/Mobile number must be exactly 10 digits/i)).toBeInTheDocument();

      fireEvent.change(phoneInput, { target: { value: "98765abc10" } });
      expect(screen.getByText(/Letters are not allowed in the phone number/i)).toBeInTheDocument();

      fireEvent.change(phoneInput, { target: { value: "98765 43210" } });
      expect(screen.getByText(/Spaces are not allowed in the phone number/i)).toBeInTheDocument();

      fireEvent.change(phoneInput, { target: { value: "98765-43210" } });
      expect(screen.getByText(/Special characters are not allowed in the phone number/i)).toBeInTheDocument();

      fireEvent.change(phoneInput, { target: { value: "9876543210" } });
      expect(phoneInput.value).toBe("9876543210");
      expect(screen.queryByText(/not allowed|exactly 10 digits|start with 6, 7, 8, or 9/i)).not.toBeInTheDocument();

      // Submitting a valid manual lead should pass validation without throwing
      fireEvent.change(phoneInput, { target: { value: "9123409876" } });
      fireEvent.change(screen.getByLabelText(/Company Name/i), { target: { value: "Apollo Clinics" } });
      fireEvent.change(screen.getByLabelText(/Country/i), { target: { value: "India" } });
      fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: "Hari" } });
      fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: "Prasad" } });
      fireEvent.change(screen.getByLabelText(/Business Email/i), { target: { value: "hari@apolloclinics.com" } });
      const submitBtn = screen.getByRole("button", { name: /^Submit$/i });
      fireEvent.submit(submitBtn.closest("form"));
      await waitFor(
        () => {
          expect(screen.getByText(/Lead Successfully Submitted!/i)).toBeInTheDocument();
        },
        { timeout: 2500 },
      );
    });

    it("submits valid Manual Single Lead Entry form cleanly and blocks invalid submit without crashing", async () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/ra/upload"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );

      fireEvent.click(screen.getByRole("button", { name: /Manual Lead Entry/i }));

      fireEvent.click(screen.getByRole("combobox", { name: /Category/i }));
      fireEvent.click(screen.getByRole("option", { name: "Corporate firm" }));

      const submitBtn = screen.getByRole("button", { name: /^Submit$/i });
      fireEvent.click(submitBtn);
      expect(screen.getByText("Company Name is mandatory")).toBeInTheDocument();
      expect(screen.getByText("First Name is mandatory")).toBeInTheDocument();
      expect(screen.getByText("Last Name is mandatory")).toBeInTheDocument();
      expect(screen.getByText("Phone Number is mandatory")).toBeInTheDocument();
      expect(screen.getByText("Business Email is mandatory")).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/Company Name/i), {
        target: { value: "Wipro Technologies" },
      });
      fireEvent.change(screen.getByLabelText(/First Name/i), {
        target: { value: "Hemanth" },
      });
      fireEvent.change(screen.getByLabelText(/Last Name/i), {
        target: { value: "Kumar" },
      });
      fireEvent.change(screen.getByLabelText(/Phone Number/i), {
        target: { value: "6783564737" },
      });
      fireEvent.change(screen.getByLabelText(/Business Email/i), {
        target: { value: "hemanth.wipro99@gmail.com" },
      });

      fireEvent.click(screen.getByRole("button", { name: /^Submit$/i }));
      expect(
        await screen.findByText(/Lead Successfully Submitted!/i),
      ).toBeInTheDocument();
      expect(
        screen.getAllByText("Wipro Technologies").length,
      ).toBeGreaterThanOrEqual(1);
    });

    it("renders RA Uploads history (/ra/uploads)", () => {
      localStorage.setItem(
        "leadgen_workspace_state",
        JSON.stringify({
          leads: [
            {
              id: 101,
              company: "Care Clinics",
              contact: "Dr. Rao",
              phone: "9876543210",
              email: "rao@care.in",
              category: "Health camp",
              status: "pending",
              uploadedBy: "Priya M",
              uploadedOn: "2026-12-04",
              batchId: "BT-261204-PM",
            },
          ],
          batches: [
            {
              id: "BT-261204-PM",
              fileName: "hyderabad_clinics.xlsx",
              uploadedOn: "2026-12-04",
              researcher: "Priya M",
              totalRecords: 1,
              validRecords: 1,
              invalidRecords: 0,
              duplicates: 0,
            },
          ],
          assignments: [],
          bdes: [],
          credits: { allocated: 0, used: 0 },
          nextId: 102,
        }),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/ra/uploads"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
      const searchInput = screen.getByPlaceholderText("Search by file name…");
      expect(searchInput).toBeInTheDocument();
      expect(screen.queryByPlaceholderText(/batch ID/i)).not.toBeInTheDocument();

      fireEvent.change(searchInput, { target: { value: "NOMATCH-" } });
      expect(screen.getByText(/No batches match/i)).toBeInTheDocument();

      fireEvent.change(searchInput, { target: { value: "" } });
      expect(screen.queryByText(/No batches match/i)).not.toBeInTheDocument();
    });

    it("renders RA Approval Status (/ra/status)", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/ra/status"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
    });

    it("renders RA Rejected leads with correction controls (/ra/rejected)", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/ra/rejected"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
    });

    it("renders RA Performance reports (/ra/reports)", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/ra/reports"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
    });
  });

  // 3. Admissions BDE Area Routes
  describe("Admissions BDE Workspace", () => {
    beforeEach(() => {
      localStorage.setItem("token", "bde-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "bde", name: "Ravi Kumar", email: "ravi.kumar@leadgen.pro" })
      );
    });

    it("renders BDE Dashboard (/bde)", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
      expect(screen.getByText("Assigned Leads")).toBeInTheDocument();
      expect(screen.getAllByText("0").length).toBeGreaterThan(0);
    });

    it("renders BDE Leads (/bde/leads) with unlock button controls", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde/leads"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
    });

    it("renders BDE Follow-ups (/bde/follow-ups)", () => {
      const todayIso = new Date().toISOString().slice(0, 10);
      localStorage.setItem(
        "leadgen_workspace_state",
        JSON.stringify({
          leads: [
            {
              id: 201,
              company: "Sunrise Academy",
              contact: "Arvind Kumar",
              phone: "9876501234",
              email: "arvind@sunrise.edu",
              category: "Student/Corporate training",
              status: "approved",
              assignedName: "Ravi Kumar",
            },
          ],
          assignments: [
            {
              leadId: 201,
              bde: "Ravi Kumar",
              assignedOn: todayIso,
              stage: "Connected",
              unlocked: true,
              followUp: { on: "2026-11-15", note: "Call back", done: false },
              activity: [],
            },
          ],
          batches: [],
          bdes: [{ name: "Ravi Kumar", allocated: 100, used: 1, connected: 1, interested: 0 }],
          credits: { allocated: 100, used: 1 },
          nextId: 202,
        }),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde/follow-ups"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();

      const completedTabBefore = screen.getByRole("button", { name: /Completed/i });
      expect(completedTabBefore.textContent).toMatch(/Completed\s*\(?0\)?/i);

      const doneButtons = screen.getAllByRole("button", { name: /Done/i });
      expect(doneButtons.length).toBeGreaterThan(0);
      fireEvent.click(doneButtons[0]);

      const completedTabAfter = screen.getByRole("button", { name: /Completed/i });
      expect(completedTabAfter.textContent).toMatch(/Completed\s*\(?1\)?/i);
      fireEvent.click(completedTabAfter);
      expect(screen.queryByText(/No completed follow-ups/i)).not.toBeInTheDocument();
    });

    it("renders BDE Credits (/bde/credits) with top-up request modal", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde/credits"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
    });
  });

  // 4. Login Experience & Enterprise Authentication
  describe("Login Experience & Enterprise Authentication", () => {
    it("renders /login with clean enterprise form and Sign In button", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/login"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );

      expect(screen.getByText("Sign in to your account")).toBeInTheDocument();
      expect(screen.getByLabelText(/Work Email Address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Sign In/i })).toBeInTheDocument();

      // Verify no legacy brand words are rendered
      expect(screen.queryByText("Arah")).not.toBeInTheDocument();
      expect(screen.queryByText("Arah Infotech")).not.toBeInTheDocument();
    });

    it("populates Master Admin credentials via Demo Credentials helper with only Master Admin by default", () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/login"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );

      const demoHelperBtn = screen.getByText("Demo Credentials");
      fireEvent.click(demoHelperBtn);

      expect(screen.queryByText(/Research Analyst \(Priya M\)/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Admissions BDE \(Ravi Kumar\)/i)).not.toBeInTheDocument();

      const adminCard = screen.getByText(/Master Admin \(Sriram\)/i);
      fireEvent.click(adminCard);

      const emailInput = screen.getByLabelText(/Work Email Address/i);
      expect(emailInput.value).toBe("sriram@leadgen.pro");
    });

    it("populates newly created Research Analyst and BDE credentials via Demo Credentials helper", () => {
      localStorage.setItem(
        "leadgen_team",
        JSON.stringify([
          { name: "Surya RA", email: "surya.ra@gmail.com", role: "Research Analyst", status: "Active" },
          { name: "Ramesh BDE", email: "ramesh.bde@gmail.com", role: "BDE", status: "Active" },
        ]),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/login"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>
      );

      const demoHelperBtn = screen.getByText("Demo Credentials");
      fireEvent.click(demoHelperBtn);

      expect(screen.getByText("Created Team Members:")).toBeInTheDocument();
      fireEvent.click(screen.getByText("Surya RA"));

      const emailInput = screen.getByLabelText(/Work Email Address/i);
      expect(emailInput.value).toBe("surya.ra@gmail.com");
    });

    it("displays Account not exist when signing in with a non-existent account", async () => {
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/login"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      fireEvent.change(screen.getByLabelText(/Work Email Address/i), {
        target: { value: "ghost.user@gmail.com" },
      });
      fireEvent.change(screen.getByLabelText(/Password/i), {
        target: { value: "Password@123" },
      });
      const signInBtn = screen.getByRole("button", { name: /Sign In/i });
      fireEvent.submit(signInBtn.closest("form"));

      expect(await screen.findByText("Account not exist")).toBeInTheDocument();
    });
  });

  // 5. Support Admin Workspace & One-Time Download Permission
  describe("Support Admin Workspace & Download Governance", () => {
    it("allows Master Admin to see Support Admin tab in Team Management", () => {
      localStorage.setItem("token", "admin-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "admin", name: "Sriram", email: "sriram@leadgen.pro" }),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/team"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getByRole("tab", { name: /Support Admin/i })).toBeInTheDocument();
    });

    it("gives Support Admin full Admin pages (including /research-analysts) while requiring Master permission to download leads", () => {
      localStorage.setItem("token", "support-admin-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "support_admin",
          name: "Kiran Ops",
          email: "kiran.ops@leadgen.pro",
        }),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/reports"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
      const reqBtn = screen.getByRole("button", { name: /Request Export Permission/i });
      expect(reqBtn).toBeInTheDocument();

      fireEvent.click(reqBtn);
      expect(screen.getByText(/Master Admin Download Permission/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Send Request to Master Admin/i })).toBeInTheDocument();
    });

    it("renders /research-analysts for Support Admin as well as Master Admin", () => {
      localStorage.setItem("token", "support-admin-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "support_admin",
          name: "Kiran Ops",
          email: "kiran.ops@leadgen.pro",
        }),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/research-analysts"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.queryByText("Page not found")).not.toBeInTheDocument();
    });

    it("restricts /settings and hides Settings menu link for Support Admin", () => {
      localStorage.setItem("token", "support-admin-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "support_admin",
          name: "Kiran Ops",
          email: "kiran.ops@leadgen.pro",
        }),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/settings"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getByText(/Restricted Access · Master Admin Only/i)).toBeInTheDocument();
      expect(screen.queryByText("Save Workspace Profile")).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: /^Settings$/i })).not.toBeInTheDocument();
    });

    it("shows Master Admin pending Download Requests tab in /notifications with Approve/Reject controls", () => {
      localStorage.setItem("token", "admin-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "admin", name: "Sriram", email: "sriram@leadgen.pro" }),
      );
      localStorage.setItem(
        "leadgen_download_requests",
        JSON.stringify([
          {
            id: "dl-ui-1",
            requestedBy: "Kiran Ops",
            requestedByEmail: "kiran.ops@leadgen.pro",
            sourcePage: "Reports & Analytics",
            recordCount: 18,
            reason: "Weekly client audit",
            status: "pending",
            requestedOn: "2026-12-01",
          },
        ]),
      );

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/notifications?tab=downloads"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      expect(screen.getByText("Kiran Ops")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Approve \(1-Time\)/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Reject/i })).toBeInTheDocument();
    });

    it("enforces Master Admin download permission for BDE follow-up leads on /bde/follow-ups", () => {
      const todayIso = new Date().toISOString().slice(0, 10);
      localStorage.setItem(
        "leadgen_workspace_state",
        JSON.stringify({
          leads: [
            {
              id: 202,
              company: "Metro Clinics",
              contact: "Kavya Iyer",
              phone: "9876501235",
              email: "kavya@metro.in",
              category: "Health camp",
              status: "approved",
              assignedName: "Ravi Kumar",
            },
          ],
          assignments: [
            {
              leadId: 202,
              bde: "Ravi Kumar",
              assignedOn: todayIso,
              stage: "Connected",
              unlocked: true,
              followUp: { on: todayIso, note: "Follow up", done: false },
              activity: [],
            },
          ],
          batches: [],
          bdes: [{ name: "Ravi Kumar", allocated: 100, used: 1, connected: 1, interested: 0 }],
          credits: { allocated: 100, used: 1 },
          nextId: 203,
        }),
      );
      localStorage.setItem("token", "bde-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "bde", name: "Ravi Kumar", email: "ravi.kumar@leadgen.pro" }),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde/follow-ups"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      const reqBtn = screen.getByRole("button", { name: /Request Follow-up Download/i });
      expect(reqBtn).toBeInTheDocument();
      fireEvent.click(reqBtn);
      expect(screen.getByText(/Master Admin Download Permission/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Send Request to Master Admin/i })).toBeInTheDocument();
    });

    it("renders View button beside Status in Team Management (/team) with Permission Approval tab for BDE and Support Admin", () => {
      localStorage.setItem(
        "leadgen_team",
        JSON.stringify([
          { name: "Ravi Kumar", email: "ravi.kumar@leadgen.pro", phone: "+91 90000 44444", role: "BDE", category: "Student/Corporate training", status: "Active" },
        ]),
      );
      localStorage.setItem("token", "admin-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "admin", name: "Sriram", email: "sriram@leadgen.pro" }),
      );
      localStorage.setItem(
        "leadgen_download_requests",
        JSON.stringify([
          {
            id: "dl-bde-1",
            requestedBy: "Ravi Kumar",
            requestedByEmail: "ravi.kumar@leadgen.pro",
            requestedByRole: "bde",
            sourcePage: "BDE Follow-ups",
            recordCount: 6,
            reason: "Calling follow-ups offline",
            status: "pending",
            requestedOn: "2026-12-02",
          },
        ]),
      );

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/team"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      const teamSidebarLink = screen.getByRole("link", { name: /Team Management/i });
      expect(teamSidebarLink.parentElement).toHaveTextContent("1");

      const viewButtons = screen.getAllByRole("button", { name: /View/i });
      expect(viewButtons.length).toBeGreaterThan(0);

      // Click Ravi Kumar's View button (first row in BDE tab has 1 pending badge)
      fireEvent.click(viewButtons[0]);
      expect(screen.getByRole("tab", { name: /Permission Approval/i })).toBeInTheDocument();
      expect(screen.getByText(/Calling follow-ups offline/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Approve \(1-Time\)/i })).toBeInTheDocument();
    });

    it("hides the View permission button in Team Management (/team) when signed in as Support Admin", () => {
      localStorage.setItem("token", "support-admin-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "support_admin",
          name: "Parthu",
          email: "parthu@leadgen.pro",
        }),
      );

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/team"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      expect(screen.queryByRole("button", { name: /View/i })).not.toBeInTheDocument();
    });

    it("enforces Master Admin download permission for Research Analyst leads only on My Uploads (/ra/uploads)", () => {
      localStorage.setItem(
        "leadgen_workspace_state",
        JSON.stringify({
          leads: [
            {
              id: 301,
              company: "GreenLeaf Labs",
              contact: "Deepa Menon",
              phone: "9876501236",
              email: "deepa@greenleaf.in",
              category: "Health camp",
              status: "approved",
              uploadedBy: "Priya M",
              uploadedOn: "2026-12-04",
              batchId: "BT-261204-PM-2",
            },
          ],
          batches: [
            {
              id: "BT-261204-PM-2",
              fileName: "greenleaf.xlsx",
              uploadedOn: "2026-12-04",
              researcher: "Priya M",
              totalRecords: 1,
              validRecords: 1,
              invalidRecords: 0,
              duplicates: 0,
            },
          ],
          assignments: [],
          bdes: [],
          credits: { allocated: 0, used: 0 },
          nextId: 302,
        }),
      );
      localStorage.setItem("token", "ra-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "ra", name: "Priya M", email: "priya.m@leadgen.pro" }),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/ra/uploads"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      expect(screen.queryByRole("link", { name: /Approved Leads/i })).not.toBeInTheDocument();
      const reqBtn = screen.getByRole("button", { name: /Request Lead Download/i });
      expect(reqBtn).toBeInTheDocument();
      fireEvent.click(reqBtn);
      expect(screen.getByText(/Master Admin Download Permission/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Send Request to Master Admin/i })).toBeInTheDocument();
    });

    it("shows Master-only View permission button on Research Analyst tab in /team", () => {
      localStorage.setItem(
        "leadgen_team",
        JSON.stringify([
          { name: "Priya M", email: "priya.m@leadgen.pro", phone: "+91 90000 11111", role: "Research Analyst", category: "Market Research", status: "Active" },
        ]),
      );
      localStorage.setItem("token", "admin-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "admin", name: "Sriram", email: "sriram@leadgen.pro" }),
      );
      localStorage.setItem(
        "leadgen_download_requests",
        JSON.stringify([
          {
            id: "dl-ra-1",
            requestedBy: "Priya M",
            requestedByEmail: "priya.m@leadgen.pro",
            requestedByRole: "ra",
            sourcePage: "RA My Uploads",
            recordCount: 15,
            reason: "Check uploaded batch records",
            status: "pending",
            requestedOn: "2026-12-02",
          },
        ]),
      );

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/team"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      const raTab = screen.getByRole("tab", { name: /Research Analyst/i });
      expect(raTab).toHaveTextContent("1");
      fireEvent.click(raTab);

      const viewButtons = screen.getAllByRole("button", { name: /View/i });
      expect(viewButtons.length).toBeGreaterThan(0);
      fireEvent.click(viewButtons[0]);
      expect(screen.getByRole("tab", { name: /Permission Approval/i })).toBeInTheDocument();
      expect(screen.getByText(/Check uploaded batch records/i)).toBeInTheDocument();
    });

    it("delivers Bell notification and My Leads badge to allocated BDE (giri) and clears My Leads badge on visit", () => {
      localStorage.clear();
      localStorage.setItem(
        "leadgen_custom_notifications",
        JSON.stringify([
          {
            id: "alloc_999_giri",
            type: "lead_allocated",
            role: "bde",
            targetUser: "giri",
            leadId: 999,
            company: "Wipro",
            title: "New lead assigned by Master Admin: Wipro",
            message: "Master Admin allocated Wipro to you.",
            time: "Just now",
            tone: "blue",
          },
        ]),
      );
      localStorage.setItem("leadgen_unseen_bde_leads_giri", JSON.stringify(["999"]));
      localStorage.setItem("token", "bde-giri-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "bde", name: "giri", email: "giri@gmail.com" }),
      );

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      const bellBtn = screen.getByRole("button", { name: "Notifications" });
      expect(bellBtn).toHaveTextContent("1");

      const myLeadsLink = screen.getByRole("link", { name: /My Leads/i });
      expect(myLeadsLink.parentElement).toHaveTextContent("1");

      fireEvent.click(myLeadsLink);
      expect(myLeadsLink.parentElement).not.toHaveTextContent("1");
    });

    it("enforces live Master KPI hints, S.No batches with formatted date-time, dynamic researcher filter, real approved time, and name input restrictions", () => {
      localStorage.clear();
      localStorage.setItem("token", "admin-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "admin", name: "Sriram", email: "sriram@leadgen.pro" }),
      );
      localStorage.setItem(
        "leadgen_team",
        JSON.stringify([
          {
            id: "ra-1",
            name: "Madhuri Netha",
            email: "madhuri@gmail.com",
            phone: "+91 98765 43210",
            role: "Research Analyst",
            status: "Active",
          },
        ]),
      );
      localStorage.setItem(
        "leadgen_workspace_state",
        JSON.stringify({
          leads: [
            {
              id: "lead-live-1",
              company: "Amazon",
              contact: "Ramesh Koti",
              phone: "9994281406",
              email: "ramesh@gmail.com",
              category: "Corporate firm",
              source: "Manual Entry",
              status: "approved",
              uploadedBy: "Madhuri Netha",
              uploaderName: "Madhuri Netha",
              uploadedOn: "2026-12-04",
              approvedBy: "Sriram",
              approvedAt: "2026-12-04T13:10:00.000Z",
            },
          ],
          batches: [
            {
              id: "BT-261204-MN",
              fileName: "Amazon",
              uploaderName: "Madhuri Netha",
              researcher: "Madhuri Netha",
              uploadedOn: "2026-12-04T12:34:22.032Z",
              totalRecords: 1,
            },
          ],
          assignments: [],
          bdes: [],
          credits: { allocated: 1000, used: 1 },
          nextId: 2,
        }),
      );

      // 1. Master Dashboard KPIs
      const { unmount: unmountDash } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.queryByText(/12\.4% vs prev/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/8\.1% vs prev/i)).not.toBeInTheDocument();
      expect(screen.getAllByText(/100\.0% of total/i).length).toBeGreaterThanOrEqual(1);
      unmountDash();

      // 2. Research Analysts Batches Table: S.No & formatted Date+Time instead of raw ISO or Batch ID
      const { unmount: unmountRaHub } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/research-analysts"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getByText("S.No")).toBeInTheDocument();
      expect(screen.queryByText("Batch ID")).not.toBeInTheDocument();
      expect(screen.queryByText("BT-261204-MN")).not.toBeInTheDocument();
      expect(screen.queryByText("2026-12-04T12:34:22.032Z")).not.toBeInTheDocument();
      expect(screen.getByText(/04-Dec-2026,/i)).toBeInTheDocument();
      unmountRaHub();

      // 3. Name sanitization & validation rules
      expect(sanitizePersonName("7868")).toBe("");
      expect(sanitizePersonName("madhuri@123")).toBe("Madhuri");
      expect(validatePersonName("Madhuri78", "First Name").valid).toBe(false);
      expect(validatePersonName("Madhuri", "First Name").valid).toBe(true);

      // 4. Add Team Member Modal blocks numbers across roles (e.g., BDE and Research Analyst)
      const { unmount: unmountTeam } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/team"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      fireEvent.click(screen.getByRole("button", { name: /Add Team Member/i }));
      const firstInput = screen.getByLabelText(/First Name/i);
      fireEvent.change(firstInput, { target: { value: "7868" } });
      expect(firstInput).toHaveValue("");
      expect(
        screen.getByText(/First Name must contain letters only/i),
      ).toBeInTheDocument();
      fireEvent.change(firstInput, { target: { value: "nikitha" } });
      expect(firstInput).toHaveValue("Nikitha");
      const phoneInput = screen.getByLabelText(/Mobile Number/i);
      fireEvent.change(phoneInput, { target: { value: "43" } });
      expect(phoneInput).toHaveValue("");
      expect(
        screen.getByText(/Mobile number must start with 6, 7, 8, or 9/i),
      ).toBeInTheDocument();
      fireEvent.change(phoneInput, { target: { value: "9876543210" } });
      expect(phoneInput).toHaveValue("9876543210");
      unmountTeam();

      // 5. Leads Review: no hardcoded Priya M in filter, real approvedAt time on View popover
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/leads-review?tab=approved"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.queryByText("Priya M")).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: /View/i }));
      expect(screen.getByText("Approved Time")).toBeInTheDocument();
      expect(screen.queryByText("11:14 AM")).not.toBeInTheDocument();
    });

    it("renders /bde/leads cleanly with query params and does not call POST /settings as a non-admin BDE", async () => {
      localStorage.clear();
      localStorage.setItem("token", "bde-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "bde", name: "Nikitha Reddy", email: "nikitha@gmail.com" }),
      );
      localStorage.setItem(
        "leadgen_settings",
        JSON.stringify({ general: { workspaceName: "Vagarious solutions" } }),
      );

      const getSettingsSpy = vi
        .spyOn(api, "getSettings")
        .mockResolvedValue({ general: { workspaceName: "Lead Generation Software" } });
      const updateSettingsSpy = vi
        .spyOn(api, "updateSettings")
        .mockResolvedValue({ success: true });

      try {
        render(
          <LeadGenProvider>
            <MemoryRouter initialEntries={["/bde/leads?t=1796452205212"]}>
              <AppRoutes />
            </MemoryRouter>
          </LeadGenProvider>,
        );

        expect(screen.queryByText("Something went wrong")).not.toBeInTheDocument();
        expect(screen.getByText(/My Assigned Leads/i)).toBeInTheDocument();

        await waitFor(() => expect(getSettingsSpy).toHaveBeenCalled());
        expect(updateSettingsSpy).not.toHaveBeenCalled();
      } finally {
        getSettingsSpy.mockRestore();
        updateSettingsSpy.mockRestore();
      }
    });

    it("renders Individual · N/A instead of blank company cells and separates Health camp and Health insurance in category options", () => {
      localStorage.clear();
      localStorage.setItem("token", "admin-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "admin", name: "Sriram", email: "sriram@leadgen.pro" }),
      );
      localStorage.setItem(
        "leadgen_workspace_state",
        JSON.stringify({
          leads: [
            {
              id: "ind-1",
              company: "",
              contact: "Ramakrishna Joga",
              phone: "9809089087",
              email: "ramakrishna@gmail.com",
              category: "Student/Corporate training",
              source: "Manual Entry",
              status: "approved",
              uploadedBy: "Madhuri Netha",
              uploadedOn: "2026-12-05",
            },
            {
              id: "ind-2",
              company: "",
              contact: "Anjali Rao",
              phone: "9876509876",
              email: "anjali@gmail.com",
              category: "Health insurance",
              source: "Manual Entry",
              status: "approved",
              uploadedBy: "Madhuri Netha",
              uploadedOn: "2026-12-05",
            },
          ],
          batches: [],
          assignments: [],
          bdes: [],
          credits: { allocated: 0, used: 0 },
          nextId: 3,
        }),
      );

      expect(LEAD_CATEGORIES).toContain("Health camp");
      expect(LEAD_CATEGORIES).toContain("Health insurance");
      expect(LEAD_CATEGORIES).not.toContain("Health/Insurance");

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/leads-review?tab=approved"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      expect(screen.getByText("Ramakrishna Joga")).toBeInTheDocument();
      expect(screen.getByText("Anjali Rao")).toBeInTheDocument();
      expect(screen.getAllByText("Individual · N/A")).toHaveLength(2);
    });

    it("applies every Master Admin fix identically when signed in as Support Admin (KPIs, S.No batches, dynamic researcher filter, real approved time, Individual N/A, name & mobile restrictions)", () => {
      localStorage.clear();
      localStorage.setItem("token", "support-admin-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "support_admin",
          name: "Raghu Rampathoti",
          email: "raghu@gmail.com",
        }),
      );
      localStorage.setItem(
        "leadgen_team",
        JSON.stringify([
          {
            id: "ra-1",
            name: "Madhuri Netha",
            email: "madhuri@gmail.com",
            phone: "+91 98765 43210",
            role: "Research Analyst",
            status: "Active",
          },
        ]),
      );
      localStorage.setItem(
        "leadgen_workspace_state",
        JSON.stringify({
          leads: [
            {
              id: "sa-lead-1",
              company: "",
              contact: "Ramakrishna Joga",
              phone: "9809089087",
              email: "ramakrishna@gmail.com",
              category: "Student/Corporate training",
              source: "Manual Entry",
              status: "approved",
              uploadedBy: "Madhuri Netha",
              uploaderName: "Madhuri Netha",
              uploadedOn: "2026-12-04",
              approvedBy: "Raghu Rampathoti",
              approvedAt: "2026-12-04T13:10:00.000Z",
            },
          ],
          batches: [
            {
              id: "BT-261204-MN",
              fileName: "Manual Batch",
              uploaderName: "Madhuri Netha",
              researcher: "Madhuri Netha",
              uploadedOn: "2026-12-04T12:34:22.032Z",
              totalRecords: 1,
            },
          ],
          assignments: [],
          bdes: [],
          credits: { allocated: 500, used: 1 },
          nextId: 2,
        }),
      );

      // 1. Support Admin Dashboard (/) KPIs
      const { unmount: unmountDash } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.queryByText(/12\.4% vs prev/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/8\.1% vs prev/i)).not.toBeInTheDocument();
      expect(screen.getAllByText(/100\.0% of total/i).length).toBeGreaterThanOrEqual(1);
      unmountDash();

      // 2. Support Admin /research-analysts Batches Table
      const { unmount: unmountRa } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/research-analysts"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getByText("S.No")).toBeInTheDocument();
      expect(screen.queryByText("Batch ID")).not.toBeInTheDocument();
      expect(screen.queryByText("2026-12-04T12:34:22.032Z")).not.toBeInTheDocument();
      expect(screen.getByText(/04-Dec-2026,/i)).toBeInTheDocument();
      unmountRa();

      // 3. Support Admin /leads-review: Individual · N/A, no Priya M, real approved time
      const { unmount: unmountReview } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/leads-review?tab=approved"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getByText("Individual · N/A")).toBeInTheDocument();
      expect(screen.queryByText("Priya M")).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: /View/i }));
      expect(screen.getAllByText("Raghu Rampathoti").length).toBeGreaterThanOrEqual(2);
      expect(screen.queryByText("11:14 AM")).not.toBeInTheDocument();
      unmountReview();

      // 4. Support Admin /team Add Team Member restrictions (name letters & 6-9 phone)
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/team"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      fireEvent.click(screen.getByRole("button", { name: /Add Team Member/i }));
      const firstInput = screen.getByLabelText(/First Name/i);
      fireEvent.change(firstInput, { target: { value: "7868" } });
      expect(firstInput).toHaveValue("");
      const phoneInput = screen.getByLabelText(/Mobile Number/i);
      fireEvent.change(phoneInput, { target: { value: "43" } });
      expect(phoneInput).toHaveValue("");
      expect(
        screen.getByText(/Mobile number must start with 6, 7, 8, or 9/i),
      ).toBeInTheDocument();
    });
  });
});
