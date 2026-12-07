import React from "react";
import { describe, expect, it, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AppRoutes } from "@/App";
import { api } from "@/lib/api";
import * as excelLib from "@/lib/leadgen/excel";
import { LEAD_CATEGORIES } from "@/lib/leadgen/data";
import { LeadGenProvider } from "@/lib/leadgen/store";
import { leadGenReducer } from "@/lib/leadgen/reducer";
import { sanitizePersonName, validatePersonName } from "@/lib/leadgen/validation";

describe("Frontend Modules, Components & Actions Audit", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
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
      const passwordInput = screen.getByLabelText(/Login Password/i);

      expect(emailInput).toHaveValue("");
      expect(emailInput).toHaveAttribute("autocomplete", "off");
      expect(passwordInput).toHaveValue("");
      expect(passwordInput).toHaveAttribute("autocomplete", "new-password");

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
      const searchInput = screen.getByPlaceholderText("Search by file or lead name…");
      expect(searchInput).toBeInTheDocument();
      expect(screen.queryByPlaceholderText(/batch ID/i)).not.toBeInTheDocument();

      fireEvent.change(searchInput, { target: { value: "NOMATCH-" } });
      expect(screen.getByText(/No uploads match/i)).toBeInTheDocument();

      fireEvent.change(searchInput, { target: { value: "" } });
      expect(screen.queryByText(/No uploads match/i)).not.toBeInTheDocument();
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

    it("enforces Master Admin download permission on BDE follow-ups and My Leads (request when gated, direct download when enabled)", () => {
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
        JSON.stringify({
          role: "bde",
          name: "Ravi Kumar",
          email: "ravi.kumar@leadgen.pro",
          allowDownload: false,
        }),
      );
      const { unmount } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde/follow-ups"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      expect(screen.getByRole("button", { name: /Request Follow-up Download/i })).toBeInTheDocument();
      unmount();

      // When Master Admin enables direct download for BDE
      localStorage.setItem(
        "leadgen_team",
        JSON.stringify([
          {
            name: "Ravi Kumar",
            email: "ravi.kumar@leadgen.pro",
            role: "BDE",
            allowDownload: true,
            status: "Active",
          },
        ]),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde/leads"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getByRole("button", { name: /Download Leads/i })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Request Lead Download/i })).not.toBeInTheDocument();
    });

    it("shows Master-only View, Permission Approval, Member Info Edit & Deactivate controls across BDE, RA, and Support Admin tabs in /team", () => {
      localStorage.setItem(
        "leadgen_team",
        JSON.stringify([
          { id: "bde-1", name: "Ravi Kumar", email: "ravi.kumar@gmail.com", phone: "+91 90000 44444", role: "BDE", category: "Student/Corporate training", allowDownload: false, status: "Active" },
          { id: "ra-1", name: "Priya Sharma", email: "priya.s@gmail.com", phone: "+91 90000 55555", role: "Research Analyst", allowDownload: false, status: "Active" },
          { id: "sa-1", name: "Kiran Ops", email: "kiran.ops@gmail.com", phone: "+91 90000 77777", role: "Support Admin", allowDownload: false, status: "Active" },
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
            id: "dl-sa-1",
            requestedBy: "Kiran Ops",
            requestedByEmail: "kiran.ops@gmail.com",
            requestedByRole: "support_admin",
            sourcePage: "Reports & Analytics",
            recordCount: 6,
            reason: "Monthly review export",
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

      // BDE tab shows View button & Permission Approval + Member Info Edit/Deactivate
      const bdeViewBtns = screen.getAllByRole("button", { name: /View/i });
      expect(bdeViewBtns.length).toBeGreaterThan(0);
      fireEvent.click(bdeViewBtns[0]);
      expect(screen.getByRole("tab", { name: /Permission Approval/i })).toBeInTheDocument();
      expect(document.getElementById("sa-direct-download-toggle")).toBeInTheDocument();

      // Switch to Member Info -> Deactivate + Edit Info
      fireEvent.click(screen.getByRole("tab", { name: /Member Info/i }));
      fireEvent.click(screen.getByRole("button", { name: /Deactivate/i }));
      expect(screen.getByRole("button", { name: /Activate/i })).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: /Edit Info/i }));
      fireEvent.change(document.getElementById("edit-first-name"), { target: { value: "Rakesh" } });
      fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));
      expect(screen.getAllByText("Rakesh Kumar").length).toBeGreaterThan(0);

      // Close modal & verify Support Admin tab pending badge + View permission modal
      fireEvent.click(screen.getByRole("button", { name: /^Close$/i }));
      const saTab = screen.getByRole("tab", { name: /Support Admin/i });
      expect(saTab).toHaveTextContent("1");
      fireEvent.click(saTab);

      const viewButtons = screen.getAllByRole("button", { name: /View/i });
      expect(viewButtons.length).toBeGreaterThan(0);
      fireEvent.click(viewButtons[0]);
      expect(screen.getByText(/Monthly review export/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Approve \(1-Time\)/i })).toBeInTheDocument();

      // Master Admin can also switch to Member Info and deactivate a Support Admin
      fireEvent.click(screen.getByRole("tab", { name: /Member Info/i }));
      fireEvent.click(screen.getByRole("button", { name: /Deactivate/i }));
      expect(screen.getByRole("button", { name: /Activate/i })).toBeInTheDocument();
    });

    it("hides Support Admin tab and shows View (Member Info only, no Permission Approval) for BDE and RA when signed in as Support Admin", () => {
      localStorage.setItem(
        "leadgen_team",
        JSON.stringify([
          { id: "bde-1", name: "Nikitha Reddy", email: "nikitha@gmail.com", phone: "+91 98968 63828", role: "BDE", category: "Corporate firm", allowDownload: false, status: "Active" },
          { id: "ra-1", name: "Priya Sharma", email: "priya.s@gmail.com", phone: "+91 90000 55555", role: "Research Analyst", allowDownload: false, status: "Active" },
          { id: "sa-1", name: "Raghu Rampathoti", email: "raghu@gmail.com", phone: "+91 76743 83829", role: "Support Admin", allowDownload: false, status: "Active" },
        ]),
      );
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

      // Support Admin tab must not appear when signed in as Support Admin
      expect(screen.queryByRole("tab", { name: /Support Admin/i })).not.toBeInTheDocument();
      expect(screen.queryByText(/Raghu Rampathoti/i)).not.toBeInTheDocument();

      // BDE tab shows View button -> opens Member Info only (no Permission Approval)
      const bdeViewButtons = screen.getAllByRole("button", { name: /View/i });
      expect(bdeViewButtons.length).toBeGreaterThan(0);
      fireEvent.click(bdeViewButtons[0]);

      expect(screen.queryByRole("tab", { name: /Permission Approval/i })).not.toBeInTheDocument();
      expect(document.getElementById("sa-direct-download-toggle")).not.toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /Member Info/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Edit Info/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Deactivate/i })).toBeInTheDocument();

      // Edit Info works without Master-Admin-only direct download checkbox or Support Admin role
      fireEvent.click(screen.getByRole("button", { name: /Edit Info/i }));
      expect(document.getElementById("edit-allow-download")).not.toBeInTheDocument();
      const firstNameInput = document.getElementById("edit-first-name");
      expect(firstNameInput).toBeInTheDocument();
      fireEvent.change(firstNameInput, { target: { value: "UpdatedNikitha" } });
      fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));
      expect(screen.getAllByText(/UpdatedNikitha Reddy/i).length).toBeGreaterThan(0);

      // Deactivate works inside Member Info for Support Admin
      fireEvent.click(screen.getByRole("button", { name: /Deactivate/i }));
      expect(screen.getByRole("button", { name: /Activate/i })).toBeInTheDocument();

      // Close modal & switch to Research Analyst tab -> View button opens Member Info only & allows deactivating RA
      fireEvent.click(screen.getByRole("button", { name: /^Close$/i }));
      fireEvent.click(screen.getByRole("tab", { name: /Research Analyst/i }));
      const raViewButtons = screen.getAllByRole("button", { name: /View/i });
      expect(raViewButtons.length).toBeGreaterThan(0);
      fireEvent.click(raViewButtons[0]);

      expect(screen.queryByRole("tab", { name: /Permission Approval/i })).not.toBeInTheDocument();
      expect(screen.getByRole("tab", { name: /Member Info/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Edit Info/i })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: /Deactivate/i }));
      expect(screen.getByRole("button", { name: /Activate/i })).toBeInTheDocument();
    });

    it("enforces Master Admin download permission on Research Analyst My Uploads (/ra/uploads) & Approval Status", () => {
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
        JSON.stringify({
          role: "ra",
          name: "Priya M",
          email: "priya.m@leadgen.pro",
          allowDownload: false,
        }),
      );
      const { unmount } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/ra/uploads"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      expect(screen.getByRole("button", { name: /Request Lead Download/i })).toBeInTheDocument();
      unmount();

      // Enable direct downloads for RA and check /ra/status
      localStorage.setItem(
        "leadgen_team",
        JSON.stringify([
          {
            name: "Priya M",
            email: "priya.m@leadgen.pro",
            role: "Research Analyst",
            allowDownload: true,
            status: "Active",
          },
        ]),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/ra/status"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getByRole("button", { name: /Download Leads/i })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Request Lead Download/i })).not.toBeInTheDocument();
    });

    it("lets Master Admin pre-enable Lead Download Permission when creating a Support Admin and grants immediate export without request", () => {
      localStorage.clear();
      localStorage.setItem("token", "admin-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "admin", name: "Sriram", email: "sriram@leadgen.pro" }),
      );

      const { unmount } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/team?tab=support_admin"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      fireEvent.click(screen.getByRole("button", { name: /Add Team Member/i }));
      expect(screen.getByText(/Enable Lead Download Permission/i)).toBeInTheDocument();
      const checkbox = document.getElementById("m-allow-download");
      expect(checkbox).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: "Raghu" } });
      fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: "Rao" } });
      fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: "raghu.rao@gmail.com" } });
      fireEvent.change(screen.getByLabelText(/Mobile Number/i), { target: { value: "9876543210" } });
      fireEvent.change(screen.getByLabelText(/Login Password/i), { target: { value: "Pass@1234" } });
      fireEvent.click(checkbox);
      fireEvent.click(screen.getByRole("button", { name: /Add member/i }));

      expect(screen.getByText("Raghu Rao")).toBeInTheDocument();
      expect(screen.getByText(/Direct downloads enabled/i)).toBeInTheDocument();
      unmount();

      // Sign in as Raghu Rao (pre-approved Support Admin) and check /reports export button skips approval prompt
      localStorage.setItem("token", "support-admin-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "support_admin",
          name: "Raghu Rao",
          email: "raghu.rao@gmail.com",
          allowDownload: true,
        }),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/reports"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      expect(screen.queryByRole("button", { name: /Request Export Permission/i })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Export to Excel/i })).toBeInTheDocument();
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

    it("enforces Research Analyst dashboard labels (% of total, no batches hint, Recent Uploads), My Uploads (Upload history, Category, stats), and Rejected Leads Correct & Resubmit (Category dropdown, no Designation/Industry/batch ID)", () => {
      localStorage.clear();
      localStorage.setItem("token", "ra-test-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "ra",
          name: "Madhuri Netha",
          email: "madhuri@gmail.com",
        }),
      );
      localStorage.setItem(
        "leadgen_workspace_state",
        JSON.stringify({
          leads: [
            {
              id: "ra-lead-1",
              company: "",
              contact: "Ravi Bommakanti",
              phone: "9989890890",
              email: "ravi@gmail.com",
              category: "Student/Corporate training",
              designation: "Decision Maker",
              industry: "Information Technology",
              location: "India",
              status: "rejected",
              rejectionReason: "Outside target segment",
              uploadedBy: "Madhuri Netha",
              uploadedOn: "2026-12-05",
              reviewedOn: "2026-12-05",
              batchId: "BT-261205-MN-1",
            },
            {
              id: "ra-lead-2",
              company: "Amazon",
              contact: "Ramesh Koti",
              phone: "9994281406",
              email: "ramesh@gmail.com",
              category: "Corporate firm",
              status: "approved",
              uploadedBy: "Madhuri Netha",
              uploadedOn: "2026-12-04",
              batchId: "BT-261204-MN-2",
            },
          ],
          batches: [
            {
              id: "BT-261205-MN-1",
              fileName: "Single Lead Manual Entry",
              category: "Student/Corporate training",
              researcher: "Madhuri Netha",
              uploadedOn: "2026-12-05",
              totalRecords: 1,
            },
            {
              id: "BT-261204-MN-2",
              fileName: "Amazon",
              category: "Corporate firm",
              researcher: "Madhuri Netha",
              uploadedOn: "2026-12-04",
              totalRecords: 1,
            },
          ],
          assignments: [],
          bdes: [],
          credits: { allocated: 0, used: 0 },
          nextId: 3,
        }),
      );

      // 1. RA Dashboard (/ra)
      const { unmount: unmountRaDash } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/ra"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getByText("Recent Uploads")).toBeInTheDocument();
      expect(screen.queryByText("Recent Upload Batches")).not.toBeInTheDocument();
      expect(screen.queryByText(/2 batches/i)).not.toBeInTheDocument();
      expect(screen.getAllByText(/50\.0% of total/i)).toHaveLength(2);
      unmountRaDash();

      // 2. RA My Uploads (/ra/uploads)
      const { unmount: unmountUploads } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/ra/uploads"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getByText("Upload history")).toBeInTheDocument();
      expect(screen.queryByText("Upload history and batches")).not.toBeInTheDocument();
      expect(screen.getByText("Upload History (2)")).toBeInTheDocument();
      expect(screen.queryByText(/S\.No\)/)).not.toBeInTheDocument();
      expect(screen.getByText("Lead / File Name")).toBeInTheDocument();
      unmountUploads();

      // 3. RA Rejected Leads (/ra/rejected) Correct & resubmit dialog
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/ra/rejected"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      fireEvent.click(screen.getByRole("button", { name: /Correct & resubmit/i }));
      expect(screen.queryByText(/BT-261205-MN-1/i)).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/Designation/i)).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/Industry/i)).not.toBeInTheDocument();
      expect(document.getElementById("rs-category")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: /Resubmit for review/i }));
      expect(screen.queryByText("Resubmit for review")).not.toBeInTheDocument();
    });

    it("resolves BDE category dynamically (Health camp), uses real assignedOn date in Update lead Activity instead of 18-Nov-2026, and preserves real unlockedAt time on Recently viewed by", () => {
      localStorage.clear();
      localStorage.setItem("token", "bde-vishwa-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "bde",
          name: "A Vishwa",
          email: "vishwa@gmail.com",
        }),
      );
      localStorage.setItem(
        "leadgen_team",
        JSON.stringify([
          {
            id: "bde-1",
            name: "A Vishwa",
            email: "vishwa@gmail.com",
            role: "BDE",
            category: "Student/Corporate training",
            status: "Active",
          },
        ]),
      );
      const unlockedIso = "2026-12-05T05:45:00.000Z";
      const expectedTime = new Date(unlockedIso).toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      localStorage.setItem(
        "leadgen_workspace_state",
        JSON.stringify({
          leads: [
            {
              id: "lead-hc-1",
              company: "Apollo Diagnostics",
              contact: "Ramesh Koti",
              phone: "9994281406",
              email: "ramesh@gmail.com",
              category: "Health camp",
              status: "approved",
              assignedName: "A Vishwa",
              assignedBdes: ["A Vishwa", "Nikitha Reddy"],
              assignedOn: "2026-12-05",
              assignedBy: "Master Admin",
              unlockedBy: ["Nikitha Reddy"],
              unlockedAt: unlockedIso,
              unlockHistory: [
                { bdeName: "Nikitha Reddy", unlockedAt: unlockedIso },
              ],
            },
          ],
          batches: [],
          assignments: [],
          bdes: [{ name: "A Vishwa", allocated: 500, used: 0 }],
          credits: { allocated: 500, used: 0 },
          nextId: 2,
        }),
      );

      // 1. /bde Dashboard reflects assigned Health camp lead dynamically
      const { unmount: unmountBdeDash } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getAllByText("Health camp").length).toBeGreaterThanOrEqual(2);
      expect(screen.queryByText(/Students \/ Education/i)).not.toBeInTheDocument();
      unmountBdeDash();

      // 2. /bde/leads Activity shows 05-Dec-2026 (never 18-Nov-2026) and Recently viewed by shows exact unlockedAt time
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde/leads"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      fireEvent.click(screen.getByRole("button", { name: /^View$/i }));
      expect(screen.getByText(/Nikitha Reddy/i)).toBeInTheDocument();
      expect(
        screen.getByText(new RegExp(expectedTime.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))),
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: /Update/i }));
      expect(screen.queryByText(/18-Nov-2026/i)).not.toBeInTheDocument();
      const assignedLi = screen
        .getByText(/Lead assigned by Master Admin/i)
        .closest("li");
      expect(assignedLi).toHaveTextContent("05-Dec-2026");
    });

    it("never fabricates current click time on Recently viewed by when clicking View as another BDE", () => {
      localStorage.clear();
      localStorage.setItem("token", "bde-vishwa-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "bde",
          name: "A Vishwa",
          email: "vishwa@gmail.com",
        }),
      );
      localStorage.setItem(
        "leadgen_view_times",
        JSON.stringify({ "lead-legacy-1": "02:28 PM", "lead-multi-1": "02:28 PM" }),
      );
      const nikithaIso = "2026-12-05T03:45:00.000Z";
      const raviIso = "2026-12-05T09:00:00.000Z";
      const nikithaExpectedTime = new Date(nikithaIso).toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      const raviTime = new Date(raviIso).toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });

      localStorage.setItem(
        "leadgen_workspace_state",
        JSON.stringify({
          leads: [
            {
              id: "lead-legacy-1",
              company: "Legacy Corp",
              contact: "Ramesh Koti",
              phone: "9994281406",
              email: "ramesh@gmail.com",
              category: "Corporate firm",
              status: "approved",
              assignedName: "A Vishwa",
              assignedBdes: ["A Vishwa", "Nikitha Reddy"],
              assignedOn: "2026-12-05",
              unlockedBy: ["Nikitha Reddy"],
            },
            {
              id: "lead-multi-1",
              company: "Multi Viewer Corp",
              contact: "Suresh Rao",
              phone: "9888877777",
              email: "suresh@corp.com",
              category: "Corporate firm",
              status: "approved",
              assignedName: "A Vishwa",
              assignedBdes: ["A Vishwa", "Ravi Kumar", "Nikitha Reddy"],
              assignedOn: "2026-12-05",
              unlockedBy: ["Ravi Kumar", "Nikitha Reddy"],
              unlockedAt: raviIso,
              unlockHistory: [
                { bdeName: "Ravi Kumar", unlockedAt: raviIso },
                { bdeName: "Nikitha Reddy", unlockedAt: nikithaIso },
              ],
            },
          ],
          batches: [],
          assignments: [],
          bdes: [{ name: "A Vishwa", allocated: 500, used: 0 }],
          credits: { allocated: 500, used: 0 },
          nextId: 3,
        }),
      );

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde/leads"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      const viewButtons = screen.getAllByRole("button", { name: /^View$/i });
      fireEvent.click(viewButtons[0]);
      fireEvent.click(viewButtons[1]);

      // Legacy lead without unlock timestamp must NOT show fake 02:28 PM or assignedOn date
      expect(screen.queryByText(/02:28 PM/i)).not.toBeInTheDocument();
      // Multi-viewer lead must show Nikitha Reddy's exact timestamp, not Ravi Kumar's
      expect(
        screen.getByText(
          new RegExp(nikithaExpectedTime.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
        ),
      ).toBeInTheDocument();
      expect(
        screen.queryByText(
          new RegExp(raviTime.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
        ),
      ).not.toBeInTheDocument();
    });

    it("renders clean individual vertical pills instead of slash-joined clutter on BDE Dashboard", () => {
      localStorage.clear();
      localStorage.setItem("token", "bde-vishwa-token");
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
              id: "lead-v1",
              company: "Training Corp",
              contact: "Ramakrishna Joga",
              phone: "9809089087",
              email: "ramakrishna@gmail.com",
              category: "Student/Corporate training",
              status: "approved",
              assignedName: "A Vishwa",
              assignedOn: "2026-12-05",
            },
            {
              id: "lead-v2",
              company: "Amazon",
              contact: "Ramesh Koti",
              phone: "9994281406",
              email: "ramesh@gmail.com",
              category: "Corporate firm",
              status: "approved",
              assignedName: "A Vishwa",
              assignedOn: "2026-12-05",
            },
          ],
          batches: [],
          assignments: [],
          bdes: [{ name: "A Vishwa", allocated: 500, used: 0 }],
          credits: { allocated: 500, used: 0 },
          nextId: 3,
        }),
      );

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      expect(screen.getByText("Assigned Verticals")).toBeInTheDocument();
      expect(screen.getByText("Student/Corporate training")).toBeInTheDocument();
      expect(screen.getByText("Corporate firm")).toBeInTheDocument();
      expect(
        screen.queryByText("Student/Corporate training / Corporate firm"),
      ).not.toBeInTheDocument();
    });

    it("saves Update lead changes for a lead unlocked by another BDE even with a pre-existing overdue follow-up date", () => {
      localStorage.clear();
      localStorage.setItem("token", "bde-vishwa-token");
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
              id: "lead-ramesh-1",
              company: "Amazon",
              contact: "Ramesh Koti",
              phone: "9994281406",
              email: "ramesh@gmail.com",
              category: "Corporate firm",
              status: "approved",
              assignedName: "Nikitha Reddy",
              assignedBdes: ["Nikitha Reddy", "A Vishwa"],
              assignedOn: "2026-12-05",
              unlockedBy: ["Nikitha Reddy"],
              unlockedAt: "2026-12-04T12:57:22.120Z",
              unlockHistory: [
                { bdeName: "Nikitha Reddy", unlockedAt: "2026-12-04T12:57:22.120Z" },
              ],
              stage: "Connected – Interested",
              notes: "testing",
              followUpDate: "2026-12-04",
            },
          ],
          batches: [],
          assignments: [],
          bdes: [{ name: "A Vishwa", allocated: 500, used: 0 }],
          credits: { allocated: 500, used: 0 },
          nextId: 2,
        }),
      );

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde/leads"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      fireEvent.click(screen.getByRole("button", { name: /Update/i }));
      const notesInput = screen.getByLabelText(/Call notes/i);
      fireEvent.change(notesInput, { target: { value: "Follow-up call completed" } });
      fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      const stored = JSON.parse(localStorage.getItem("leadgen_workspace_state"));
      expect(stored.leads[0].notes).toBe("Follow-up call completed");
    });

    it("counts Connected – Interested and multi-BDE leads accurately on Operations", () => {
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
              id: "op-1",
              company: "Amazon",
              contact: "Ramesh Koti",
              status: "approved",
              assignedName: "Nikitha Reddy",
              assignedBdes: ["Nikitha Reddy", "A Vishwa"],
              stage: "Connected – Interested",
              followUpDate: "2026-12-06",
            },
          ],
          batches: [],
          assignments: [],
          bdes: [
            { name: "Nikitha Reddy", allocated: 500, used: 1 },
            { name: "A Vishwa", allocated: 500, used: 0 },
          ],
          credits: { allocated: 1000, used: 1 },
          nextId: 2,
        }),
      );

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/operations"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      fireEvent.click(screen.getByText("Connected Leads").closest('[role="button"]'));
      expect(screen.getByText("Amazon")).toBeInTheDocument();

      fireEvent.click(screen.getByText("Interested Prospects").closest('[role="button"]'));
      expect(screen.getByText("Amazon")).toBeInTheDocument();
    });

    it("renders a Completed status badge under Action on the Completed tab in /bde/follow-ups", () => {
      localStorage.clear();
      localStorage.setItem("token", "bde-vishwa-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "bde", name: "A Vishwa", email: "vishwa@gmail.com" }),
      );
      localStorage.setItem(
        "leadgen_workspace_state",
        JSON.stringify({
          leads: [
            {
              id: "fu-done-1",
              company: "",
              contact: "Ramakrishna Joga",
              phone: "9809089087",
              email: "ramakrishna@gmail.com",
              category: "Student/Corporate training",
              status: "approved",
              assignedName: "A Vishwa",
              assignedOn: "2026-12-05",
              stage: "Connected – Interested",
              notes: "test",
              followUpDate: "2026-12-05",
              followUpDone: true,
            },
          ],
          batches: [],
          assignments: [],
          bdes: [{ name: "A Vishwa", allocated: 500, used: 0 }],
          credits: { allocated: 500, used: 0 },
          nextId: 2,
        }),
      );

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde/follow-ups?tab=done"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      const row = screen.getByText("Ramakrishna Joga").closest("tr");
      expect(row).toHaveTextContent("Completed");
    });

    it("generates and delivers real Notifications across Master Admin, Support Admin, Research Analyst, and BDE", () => {
      localStorage.clear();

      // Seed an uploaded batch -> creates Admin notification, and approving/rejecting creates RA notifications
      const next = leadGenReducer(
        {
          leads: [],
          batches: [],
          team: [],
          bdes: [{ name: "A Vishwa", allocated: 500, used: 0, connected: 0, interested: 0 }],
          credits: { allocated: 500, used: 0 },
          creditLog: [],
          assignments: [],
          downloadRequests: [],
          notifications: [],
          nextId: 1,
        },
        {
          type: "submitBatch",
          batch: {
            id: "BT-NOTIF-1",
            fileName: "campus_leads.xlsx",
            category: "Student/Corporate training",
            uploadedOn: "2026-12-05",
            researcher: "Madhuri Netha",
            totalRecords: 2,
          },
          rows: [
            { contact: "Ravi Varma", phone: "9876543210", email: "ravi.v@gmail.com", category: "Student/Corporate training" },
            { contact: "Anusha Rao", phone: "9876543211", email: "anusha@gmail.com", category: "Student/Corporate training" },
          ],
        },
      );

      const approvedState = leadGenReducer(next, {
        type: "approve",
        ids: [1],
        approvedBy: "Sriram",
      });
      const afterCreditAlloc = leadGenReducer(approvedState, {
        type: "allocate",
        bde: "A Vishwa",
        amount: 100,
      });
      const finalState = leadGenReducer(afterCreditAlloc, {
        type: "requestDownload",
        request: {
          id: "dl-notif-1",
          requestedBy: "Kiran Ops",
          requestedByEmail: "kiran.ops@leadgen.pro",
          sourcePage: "Reports & Analytics",
          recordCount: 5,
          reason: "Audit check",
        },
      });
      const afterDownloadApproval = leadGenReducer(finalState, {
        type: "approveDownload",
        requestId: "dl-notif-1",
        reviewedBy: "Sriram",
      });

      localStorage.setItem(
        "leadgen_workspace_state",
        JSON.stringify({
          leads: afterDownloadApproval.leads,
          batches: afterDownloadApproval.batches,
          bdes: afterDownloadApproval.bdes,
          credits: afterDownloadApproval.credits,
          notifications: afterDownloadApproval.notifications,
          nextId: afterDownloadApproval.nextId,
        }),
      );

      // 1. Master Admin sees batch_uploaded + download_request on /notifications
      localStorage.setItem("token", "admin-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "admin", name: "Sriram", email: "sriram@leadgen.pro" }),
      );
      const { unmount: unmountAdmin } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/notifications"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getByText(/2 leads uploaded by Madhuri Netha awaiting review/i)).toBeInTheDocument();
      expect(screen.getByText(/Download permission requested by Kiran Ops/i)).toBeInTheDocument();
      unmountAdmin();

      // 2. Support Admin (Kiran Ops) sees batch_uploaded + own download_approved (and NOT master-only download_request)
      localStorage.setItem("token", "sa-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "support_admin", name: "Kiran Ops", email: "kiran.ops@leadgen.pro" }),
      );
      const { unmount: unmountSa } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/notifications"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getByText(/Download request approved for Reports & Analytics/i)).toBeInTheDocument();
      expect(screen.queryByText(/Download permission requested by Kiran Ops/i)).not.toBeInTheDocument();
      unmountSa();

      // 3. Research Analyst (Madhuri Netha) sees lead_approved in /ra/notifications
      localStorage.setItem("token", "ra-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "ra", name: "Madhuri Netha", email: "madhuri@gmail.com" }),
      );
      const { unmount: unmountRa } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/ra/notifications"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getByText(/Lead approved by Sriram: Ravi Varma/i)).toBeInTheDocument();
      unmountRa();

      // 4. BDE (A Vishwa) sees credits_allocated in /bde/notifications
      localStorage.setItem("token", "bde-token");
      localStorage.setItem(
        "user",
        JSON.stringify({ role: "bde", name: "A Vishwa", email: "vishwa@gmail.com" }),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde/notifications"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getByText(/100 credits allocated to your account/i)).toBeInTheDocument();
    });

    it("stores login session in sessionStorage by default so new tabs open /login unless Remember this session is checked", async () => {
      localStorage.clear();
      sessionStorage.clear();
      const loginSpy = vi.spyOn(api, "login").mockResolvedValue({
        token: "tab-jwt-token",
        user: { name: "Sriram", email: "sriram@leadgen.pro", role: "admin" },
      });

      const { unmount } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/login"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      fireEvent.change(screen.getByLabelText(/Work Email Address/i), {
        target: { value: "sriram@leadgen.pro" },
      });
      fireEvent.change(screen.getByLabelText(/^Password$/i), {
        target: { value: "Password@123" },
      });
      fireEvent.click(screen.getByRole("button", { name: /Sign In/i }));

      await waitFor(() => {
        expect(sessionStorage.getItem("token")).toBe("tab-jwt-token");
      });
      expect(localStorage.getItem("token")).toBeNull();
      unmount();

      // Simulating opening a fresh tab (empty sessionStorage, unchanged localStorage) opens /login
      sessionStorage.clear();
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );
      expect(screen.getByText(/Sign in to your account/i)).toBeInTheDocument();

      loginSpy.mockRestore();
    });

    it("immediately moves approved leads into /lead-allocation as Unassigned without refresh and avoids duplicate approve API calls", async () => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem("token", "sa-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "support_admin",
          name: "Raghu Rampathoti",
          email: "raghu@leadgen.pro",
        }),
      );

      const getFullStateSpy = vi.spyOn(api, "getFullState").mockResolvedValue({
        leads: [
          {
            id: "6751b9a1f1c2e30012340001",
            company: "Capgemini",
            contact: "Vishnu Katari",
            phone: "9876543210",
            email: "vishnu@capgemini.com",
            category: "Corporate firm",
            location: "Hyderabad",
            source: "Manual Entry",
            uploadedBy: "Madhuri Netha",
            uploaderName: "Madhuri Netha",
            status: "pending",
          },
          {
            id: "6751b9a1f1c2e30012340002",
            company: "Tcs",
            contact: "Dinesh Chiliveri",
            phone: "9876543211",
            email: "dinesh@tcs.com",
            category: "Corporate firm",
            location: "Hyderabad",
            source: "Manual Entry",
            uploadedBy: "Madhuri Netha",
            uploaderName: "Madhuri Netha",
            status: "approved",
            assignedName: "Pallavi K",
          },
        ],
        bdes: [
          { name: "A Vishwa", category: "Health insurance", allocated: 500, used: 0 },
          { name: "Pallavi K", category: "Corporate firm", allocated: 500, used: 0 },
        ],
        team: [
          { name: "Sriram", email: "sriram@leadgen.pro", role: "Master Admin" },
          { name: "Raghu Rampathoti", email: "raghu@leadgen.pro", role: "Support Admin" },
          { name: "Madhuri Netha", email: "madhuri@gmail.com", role: "Research Analyst" },
        ],
        batches: [],
        notifications: [],
        downloadRequests: [],
      });
      const approveSpy = vi
        .spyOn(api, "approveLeads")
        .mockResolvedValue({ modifiedCount: 1 });

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/leads-review"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      // Wait for hydrated Capgemini pending row
      await waitFor(() => {
        expect(screen.getByText("Capgemini")).toBeInTheDocument();
      });

      // Approve Capgemini via Action menu -> Approve -> Confirm
      fireEvent.click(screen.getByRole("button", { name: /^Action$/i }));
      fireEvent.click(await screen.findByRole("button", { name: /^Approve$/i }));
      fireEvent.click(await screen.findByRole("button", { name: /^Confirm$/i }));

      await waitFor(() => {
        expect(approveSpy).toHaveBeenCalledTimes(1);
      });
      expect(approveSpy).toHaveBeenCalledWith(
        ["6751b9a1f1c2e30012340001"],
        "Raghu Rampathoti",
      );

      // Navigate immediately to Lead Allocation via sidebar link (NO page refresh)
      fireEvent.click(screen.getByRole("link", { name: /Lead Allocation/i }));

      await waitFor(() => {
        expect(screen.getByText("Lead Allocation Console")).toBeInTheDocument();
      });
      // Capgemini is visible immediately and remains strictly Unassigned until allocated
      expect(screen.getByText("Capgemini")).toBeInTheDocument();
      expect(screen.getByText("Unassigned")).toBeInTheDocument();
      expect(screen.getByText("Pallavi K")).toBeInTheDocument();

      getFullStateSpy.mockRestore();
      approveSpy.mockRestore();
    });

    it("makes Remind BDE in /operations single-click only and disables it as Reminded once clicked", async () => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem("token", "admin-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "admin",
          name: "Sriram",
          email: "sriram@leadgen.pro",
        }),
      );

      const getFullStateSpy = vi.spyOn(api, "getFullState").mockResolvedValue({
        leads: [
          {
            id: "6751b9a1f1c2e30012340099",
            company: "Capgemini",
            contact: "Vishnu Katari",
            location: "Hyderabad",
            status: "approved",
            assignedName: "Sandeep Reddy",
            stage: "New",
            followUpDate: "2026-12-07",
          },
        ],
        bdes: [
          { name: "Sandeep Reddy", category: "Corporate firm", allocated: 500, used: 0 },
        ],
        team: [
          { name: "Sriram", email: "sriram@leadgen.pro", role: "Master Admin" },
        ],
        batches: [],
        notifications: [],
        downloadRequests: [],
      });
      const createNotifSpy = vi
        .spyOn(api, "createNotification")
        .mockResolvedValue({ success: true });
      const updateLeadSpy = vi
        .spyOn(api, "updateLead")
        .mockResolvedValue({ lead: { id: "6751b9a1f1c2e30012340099", adminReminded: true } });

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/operations"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      const remindBtn = await screen.findByRole("button", { name: /Remind BDE/i });
      expect(remindBtn).toBeEnabled();

      fireEvent.click(remindBtn);

      await waitFor(() => {
        expect(screen.getByRole("button", { name: /Reminded/i })).toBeDisabled();
      });
      expect(createNotifSpy).toHaveBeenCalledTimes(1);
      expect(updateLeadSpy).toHaveBeenCalledTimes(1);

      // Subsequent clicks do nothing
      fireEvent.click(screen.getByRole("button", { name: /Reminded/i }));
      expect(createNotifSpy).toHaveBeenCalledTimes(1);

      getFullStateSpy.mockRestore();
      createNotifSpy.mockRestore();
      updateLeadSpy.mockRestore();
    });

    it("exports Reports & Analytics Excel without removed Lead ID, Designation, or Industry columns", async () => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem("token", "admin-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "admin",
          name: "Sriram",
          email: "sriram@leadgen.pro",
        }),
      );

      const getFullStateSpy = vi.spyOn(api, "getFullState").mockResolvedValue({
        leads: [
          {
            id: "6b13f9a169a490dfe28d1026",
            company: null,
            contact: "Naveen Gangula",
            designation: "Decision Maker",
            industry: "Information Technology",
            email: "naveen@gmail.com",
            phone: "7899809098",
            category: "Health insurance",
            country: "India",
            location: "India",
            source: "Manual Entry",
            status: "approved",
            assignedName: "A Vishwa",
            stage: "Already Using Competitor",
            uploaderName: "Madhuri Netha",
            uploadedOn: "2026-12-05",
          },
          {
            id: "6b12b34ed9a38aec4a0dc96d",
            company: "Amazon",
            contact: "Ramesh Koti",
            designation: "Decision Maker",
            industry: "Information Technology",
            email: "ramesh@gmail.com",
            phone: "9994281406",
            category: "Corporate firm",
            country: "India",
            stateCity: "Hyderabad",
            source: "Manual Entry",
            status: "approved",
            assignedName: "Nikitha Reddy",
            stage: "Connected - Interested",
            uploaderName: "Madhuri Netha",
            uploadedOn: "2026-12-04",
          },
        ],
        bdes: [],
        team: [],
        batches: [],
        notifications: [],
        downloadRequests: [],
      });
      const exportSpy = vi.spyOn(excelLib, "exportRows").mockResolvedValue();

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/reports"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      await waitFor(() => {
        expect(screen.getByText("Amazon")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole("button", { name: /Export to Excel/i }));

      await waitFor(() => {
        expect(exportSpy).toHaveBeenCalledTimes(1);
      });
      const [fileName, sheetName, exportedRows] = exportSpy.mock.calls[0];
      expect(fileName).toBe("LeadGenPro_Analytics_Report.xlsx");
      expect(sheetName).toBe("Leads");
      expect(exportedRows).toHaveLength(2);

      const firstKeys = Object.keys(exportedRows[0]);
      expect(firstKeys).not.toContain("Lead ID");
      expect(firstKeys).not.toContain("Designation");
      expect(firstKeys).not.toContain("Industry");
      expect(firstKeys).not.toContain("City");
      expect(firstKeys).toContain("S.No");
      expect(firstKeys).toContain("Country");
      expect(firstKeys).toContain("State / City");

      expect(exportedRows[0]["S.No"]).toBe(1);
      expect(exportedRows[0].Company).toBe("N/A");
      expect(exportedRows[0].Country).toBe("N/A");
      expect(exportedRows[0]["State / City"]).toBe("N/A");

      expect(exportedRows[1]["S.No"]).toBe(2);
      expect(exportedRows[1].Company).toBe("Amazon");
      expect(exportedRows[1].Country).toBe("India");
      expect(exportedRows[1]["State / City"]).toBe("Hyderabad");

      getFullStateSpy.mockRestore();
      exportSpy.mockRestore();
    });

    it("displays both assigned BDEs when the same lead is allocated to two people", async () => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem("token", "admin-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "admin",
          name: "Sriram",
          email: "sriram@leadgen.pro",
        }),
      );

      const getFullStateSpy = vi.spyOn(api, "getFullState").mockResolvedValue({
        leads: [
          {
            id: "6751b9a1f1c2e30012340888",
            company: "Capgemini",
            contact: "Vishnu Katari",
            category: "Corporate firm",
            location: "Hyderabad",
            status: "approved",
            assignedName: "A Vishwa",
            assignedBdes: ["A Vishwa"],
          },
        ],
        bdes: [
          { name: "A Vishwa", category: "Health insurance", allocated: 500, used: 0 },
          { name: "Pallavi K", category: "Corporate firm", allocated: 500, used: 0 },
        ],
        team: [],
        batches: [],
        notifications: [],
        downloadRequests: [],
      });
      const assignSpy = vi
        .spyOn(api, "assignLeads")
        .mockResolvedValue({ modifiedCount: 1 });

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/lead-allocation"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      await waitFor(() => {
        expect(screen.getByText("Capgemini")).toBeInTheDocument();
      });

      const table = screen.getByRole("table");
      expect(table).toHaveTextContent("A Vishwa");

      // Select Capgemini and allocate to second BDE (Pallavi K)
      const rowCheckbox = screen.getAllByRole("checkbox")[1];
      fireEvent.click(rowCheckbox);
      fireEvent.click(screen.getAllByRole("combobox")[0]);
      const pallaviOption = await screen.findByText(/Pallavi K/i);
      fireEvent.click(pallaviOption);
      fireEvent.click(screen.getByRole("button", { name: /Allocate \(1\)/i }));

      await waitFor(() => {
        expect(assignSpy).toHaveBeenCalledTimes(1);
      });
      expect(table).toHaveTextContent("A Vishwa");
      expect(table).toHaveTextContent("Pallavi K");

      getFullStateSpy.mockRestore();
      assignSpy.mockRestore();
    });

    it("renders distinct semantic badge colors for Under Review, Approved, and Rejected batches in /research-analysts", async () => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem("token", "admin-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "admin",
          name: "Sriram",
          email: "sriram@leadgen.pro",
        }),
      );

      const getFullStateSpy = vi.spyOn(api, "getFullState").mockResolvedValue({
        leads: [
          {
            id: "l-pen-1",
            batchId: "BT-PEN",
            company: "Pending Co",
            contact: "Harshini Boga",
            status: "pending",
            uploaderName: "Deekshith",
          },
          {
            id: "l-app-1",
            batchId: "BT-APP",
            company: "Capgemini",
            contact: "Vishnu Katari",
            status: "approved",
            uploaderName: "Madhuri Netha",
          },
          {
            id: "l-rej-1",
            batchId: "BT-REJ",
            company: "Amazon",
            contact: "Ramesh Koti",
            status: "rejected",
            uploaderName: "Madhuri Netha",
          },
        ],
        batches: [
          {
            id: "BT-PEN",
            researcher: "Deekshith",
            fileName: "Harshini Boga",
            uploadedOn: "2026-12-01",
            totalRecords: 1,
          },
          {
            id: "BT-APP",
            researcher: "Madhuri Netha",
            fileName: "Capgemini",
            uploadedOn: "2026-12-01",
            totalRecords: 1,
          },
          {
            id: "BT-REJ",
            researcher: "Madhuri Netha",
            fileName: "Amazon",
            uploadedOn: "2026-12-01",
            totalRecords: 1,
          },
        ],
        team: [
          { name: "Deekshith", email: "deekshith@gmail.com", role: "Research Analyst" },
          { name: "Madhuri Netha", email: "madhuri@gmail.com", role: "Research Analyst" },
        ],
        bdes: [],
        notifications: [],
        downloadRequests: [],
      });

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/research-analysts"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      const underReview = await screen.findByText("Under Review");
      const tbody = underReview.closest("tbody");
      const approved = within(tbody).getByText("Approved");
      const rejected = within(tbody).getByText("Rejected");

      expect(underReview.className).toContain("bg-tint-amber");
      expect(approved.className).toContain("bg-tint-green");
      expect(rejected.className).toContain("bg-tint-red");

      getFullStateSpy.mockRestore();
    });

    it("collapses 4+ assigned BDEs into a +N more popover in /lead-allocation so rows stay clean", async () => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem("token", "admin-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "admin",
          name: "Sriram",
          email: "sriram@leadgen.pro",
        }),
      );

      const getFullStateSpy = vi.spyOn(api, "getFullState").mockResolvedValue({
        leads: [
          {
            id: "l-crowded-1",
            company: "Mega Corp",
            contact: "Harsha",
            category: "Corporate firm",
            location: "Hyderabad",
            status: "approved",
            assignedName: "A Vishwa",
            assignedBdes: [
              "A Vishwa",
              "Pallavi K",
              "Nikitha Reddy",
              "Mahesh Ch",
              "Sandeep Reddy",
            ],
          },
        ],
        bdes: [],
        team: [],
        batches: [],
        notifications: [],
        downloadRequests: [],
      });

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/lead-allocation"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      await waitFor(() => {
        expect(screen.getByText("Mega Corp")).toBeInTheDocument();
      });

      // Shows first 2 inline + "+3 more" trigger rather than crowding all 5
      expect(screen.getByText("A Vishwa")).toBeInTheDocument();
      expect(screen.getByText("Pallavi K")).toBeInTheDocument();
      expect(screen.queryByText("Sandeep Reddy")).not.toBeInTheDocument();

      const moreBtn = screen.getByRole("button", {
        name: /View all 5 assigned BDEs/i,
      });
      expect(moreBtn).toHaveTextContent("+3 more");

      fireEvent.click(moreBtn);
      expect(await screen.findByText(/Assigned BDEs \(5\)/i)).toBeInTheDocument();
      expect(screen.getByText("Sandeep Reddy")).toBeInTheDocument();
      expect(screen.getByText("Mahesh Ch")).toBeInTheDocument();

      getFullStateSpy.mockRestore();
    });

    it("computes TeamPerformanceCard Conversion from Interested / Connected (capped at 100%) even when Interested > Credits Used", async () => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem("token", "admin-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "admin",
          name: "Sriram",
          email: "sriram@leadgen.pro",
        }),
      );

      const getFullStateSpy = vi.spyOn(api, "getFullState").mockResolvedValue({
        leads: [
          {
            id: "conv-1",
            company: "Amazon",
            contact: "Ramesh",
            category: "Corporate firm",
            status: "approved",
            assignedName: "A Vishwa",
            assignedBdes: ["A Vishwa"],
            stage: "Connected – Interested",
          },
          {
            id: "conv-2",
            company: "",
            contact: "Ramakrishna",
            category: "Student/Corporate training",
            status: "approved",
            assignedName: "A Vishwa",
            assignedBdes: ["A Vishwa"],
            stage: "Connected – Interested",
          },
          {
            id: "conv-3",
            company: "Capgemini",
            contact: "Vishnu",
            category: "Corporate firm",
            status: "approved",
            assignedName: "Sandeep Reddy",
            assignedBdes: ["Sandeep Reddy"],
            stage: "Connected – Interested",
          },
          {
            id: "conv-4",
            company: "Infosys",
            contact: "Kiran",
            category: "Corporate firm",
            status: "approved",
            assignedName: "Sandeep Reddy",
            assignedBdes: ["Sandeep Reddy"],
            stage: "Connected – Not Interested",
          },
        ],
        bdes: [
          { name: "A Vishwa", category: "Corporate firm", allocated: 500, used: 1 },
          { name: "Sandeep Reddy", category: "Corporate firm", allocated: 500, used: 0 },
        ],
        team: [],
        batches: [],
        notifications: [],
        downloadRequests: [],
      });

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/credits"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      await waitFor(() => {
        const rows = screen
          .getAllByText("A Vishwa")
          .map((el) => el.closest("tr"))
          .filter(Boolean);
        expect(rows.length).toBeGreaterThan(0);
      });

      const vishwaRow = screen
        .getAllByText("A Vishwa")
        .map((el) => el.closest("tr"))
        .find(Boolean);
      expect(vishwaRow).toHaveTextContent("100.0%");
      expect(vishwaRow).not.toHaveTextContent("200.0%");

      const sandeepRow = screen
        .getAllByText("Sandeep Reddy")
        .map((el) => el.closest("tr"))
        .find(Boolean);
      expect(sandeepRow).toHaveTextContent("50.0%");

      const totalRow = screen.getByText("Total").closest("tr");
      expect(totalRow).toHaveTextContent("75.0%");
      expect(totalRow).not.toHaveTextContent("300.0%");

      getFullStateSpy.mockRestore();
    });

    it("blocks deactivated members from logging in and evicts active deactivated sessions", async () => {
      localStorage.clear();
      sessionStorage.clear();

      const getFullStateSpy = vi.spyOn(api, "getFullState").mockResolvedValue({
        leads: [],
        bdes: [],
        team: [
          {
            id: "inactive-1",
            name: "Nikitha Reddy",
            email: "nikitha@gmail.com",
            role: "BDE",
            status: "Inactive",
            active: false,
            password: "Password@123",
          },
        ],
        batches: [],
        notifications: [],
        downloadRequests: [],
      });
      const loginSpy = vi
        .spyOn(api, "login")
        .mockRejectedValue(new Error("Failed to fetch"));

      const { unmount } = render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/login"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      await waitFor(() => {
        expect(getFullStateSpy).toHaveBeenCalled();
      });

      fireEvent.change(document.getElementById("email"), {
        target: { value: "nikitha@gmail.com" },
      });
      fireEvent.change(document.getElementById("password"), {
        target: { value: "Password@123" },
      });
      fireEvent.click(screen.getByRole("button", { name: /^Sign In$/i }));

      expect(
        await screen.findByText(/This account is deactivated/i),
      ).toBeInTheDocument();
      expect(sessionStorage.getItem("token")).toBeNull();
      unmount();

      // Active session for deactivated user is redirected to /login
      sessionStorage.setItem("token", "bde-token");
      sessionStorage.setItem(
        "user",
        JSON.stringify({
          id: "inactive-1",
          role: "bde",
          name: "Nikitha Reddy",
          email: "nikitha@gmail.com",
        }),
      );
      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      expect(
        await screen.findByRole("button", { name: /^Sign In$/i }),
      ).toBeInTheDocument();

      getFullStateSpy.mockRestore();
      loginSpy.mockRestore();
    });

    it("renders /bde/credits with local timestamp dates, leadCompany fallback details, allocation labels, and live request updates", () => {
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
          leads: [],
          bdes: [{ name: "A Vishwa", allocated: 500, used: 1 }],
          credits: { allocated: 500, used: 1 },
          batches: [],
          assignments: [],
          creditLog: [
            {
              id: "tx-unlock-1",
              on: "2026-12-07",
              timestamp: "2026-12-07T08:30:00.000Z",
              bde: "A Vishwa",
              kind: "Used",
              amount: 1,
              leadId: "missing-lead-id",
              leadCompany: "Apex Biotech Labs",
              note: "Unlocked Apex Biotech Labs",
            },
            {
              id: "tx-unlock-dup",
              on: "2026-12-07",
              bde: "A Vishwa",
              kind: "Used",
              amount: 1,
              leadId: "orphaned-dup-id",
              leadCompany: "Apex Biotech Labs",
              note: "Unlocked Apex Biotech Labs",
            },
            {
              id: "tx-alloc-1",
              on: "2026-12-07",
              timestamp: "2026-12-07T09:00:00.000Z",
              bde: "A Vishwa",
              kind: "Allocation",
              amount: 100,
              note: "Manual allocation of 100 credits by Admin",
            },
          ],
        }),
      );

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/bde/credits"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      // LeadCompany fallback shows cleanly instead of blank Details
      expect(screen.getByText("Apex Biotech Labs")).toBeInTheDocument();
      expect(screen.getByText("Contact unlocked")).toBeInTheDocument();
      expect(screen.getByText("Credits allocated")).toBeInTheDocument();
      expect(screen.getByText("Manual allocation of 100 credits by Admin")).toBeInTheDocument();
      expect(screen.getAllByText(/07-Dec-2026/i).length).toBeGreaterThanOrEqual(2);

      // Submitting a top-up request updates Credit activity dynamically
      fireEvent.change(screen.getByPlaceholderText(/New campaign leads assigned this week/i), {
        target: { value: "Outbound hospital campaign" },
      });
      fireEvent.click(screen.getByRole("button", { name: /Send request/i }));
      expect(screen.getByText("Top-up requested")).toBeInTheDocument();
      expect(
        screen.getByText(/Outbound hospital campaign · awaiting Master Admin/i),
      ).toBeInTheDocument();
    });

    it("preserves full researcher names longer than 20 characters (e.g. Deekshith Gattamaneni) in Leads Review Uploaded By instead of falling back to Research Analyst", async () => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem("token", "admin-token");
      localStorage.setItem(
        "user",
        JSON.stringify({
          role: "admin",
          name: "Sriram",
          email: "sriram@leadgen.pro",
        }),
      );

      const getFullStateSpy = vi.spyOn(api, "getFullState").mockResolvedValue({
        leads: [
          {
            id: "6751b9a1f1c2e30012340777",
            company: null,
            contact: "Harshini Boga",
            phone: "8889997766",
            email: "harshini@gmail.com",
            category: "Student/Corporate training",
            source: "Manual Entry",
            status: "pending",
            uploaderName: "Deekshith Gattamaneni",
            uploadedBy: "Deekshith Gattamaneni",
          },
        ],
        bdes: [],
        team: [
          {
            name: "Deekshith Gattamaneni",
            email: "deekshith@gmail.com",
            role: "Research Analyst",
          },
        ],
        batches: [],
        notifications: [],
        downloadRequests: [],
      });

      render(
        <LeadGenProvider>
          <MemoryRouter initialEntries={["/leads-review"]}>
            <AppRoutes />
          </MemoryRouter>
        </LeadGenProvider>,
      );

      await waitFor(() => {
        expect(screen.getByText("Harshini Boga")).toBeInTheDocument();
      });
      const table = screen.getByRole("table");
      expect(table).toHaveTextContent("Deekshith Gattamaneni");
      expect(table).not.toHaveTextContent("Research Analyst");

      getFullStateSpy.mockRestore();
    });
  });
});
