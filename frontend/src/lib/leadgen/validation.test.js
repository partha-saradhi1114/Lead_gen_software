import { describe, expect, it } from "vitest";
import {
  checkFile,
  isValidPhone,
  rowsFromSheet,
  sampleSheet,
  summarize,
  validateLeadPhone,
  validateRows,
  validateMemberPhone,
  validateMemberEmail,
  isCompanyCountryDisabledCategory,
} from "./validation";

const existing = [
  {
    id: 1,
    phone: "+91 98765 43210",
    email: "rajesh@abchospitals.com",
    company: "ABC Hospitals Pvt Ltd",
    contact: "Mr. Rajesh Kumar",
    country: "India",
    category: "Healthcare & Pharma",
  },
];

const head = [
  "Company Name *",
  "Category *",
  "Contact Person *",
  "Business Email",
  "Phone Number *",
  "Website (optional)",
  "Country *",
  "State / City (optional)",
  "Company Address (optional)",
  "LinkedIn URL (optional)",
  "Description (optional)",
];

const row = (o = {}) => [
  o.c ?? "Apex Clinic",
  o.cat ?? "Healthcare & Pharma",
  o.p ?? "Mr. Arvind Rao",
  o.e ?? "",
  o.ph ?? "9900112345",
  o.web ?? "https://apexclinic.in",
  o.country ?? "India",
  o.sc ?? "Maharashtra / Pune",
  o.addr ?? "FC Road",
  o.li ?? "https://linkedin.com/company/apexclinic",
  o.desc ?? "Leading dental care center",
];

describe("RA upload validation - Lead Management Plan Requirements", () => {
  it("does not require Company Name or Country for the two disabled categories", () => {
    for (const category of [
      "Student/Corporate training",
      "Health insurance",
    ]) {
      const { rows } = rowsFromSheet([
        head,
        row({ c: "", country: "", cat: category }),
      ]);
      const [result] = validateRows(rows, []);
      expect(result.status).toBe("valid");
      expect(result.errors).not.toContain("Missing Company Name");
      expect(result.errors).not.toContain("Missing Country");
    }
  });

  it("requires Company Name and Country for all other categories", () => {
    for (const category of ["Health camp", "Corporate firm", "Others"]) {
      expect(isCompanyCountryDisabledCategory(category)).toBe(false);
      const { rows } = rowsFromSheet([
        head,
        row({ c: "", country: "", cat: category }),
      ]);
      const [result] = validateRows(rows, []);
      expect(result.status).toBe("invalid");
      expect(result.errors).toEqual(
        expect.arrayContaining(["Missing Company Name", "Missing Country"]),
      );
    }
  });

  it("accepts only xlsx, xls and csv files up to 5 MB", () => {
    expect(checkFile({ name: "a.pdf", size: 10 })).not.toBeNull();
    expect(checkFile({ name: "a.csv", size: 6 * 1024 * 1024 })).not.toBeNull();
    expect(checkFile({ name: "a.xlsx", size: 1000 })).toBeNull();
  });

  it("flags missing mandatory fields (Company Name, Country, Category, Contact Person, Phone)", () => {
    const { rows } = rowsFromSheet([
      head,
      row({ c: "", country: "", cat: "", p: "", ph: "12345", e: "bad@x" }),
    ]);
    const [r] = validateRows(rows, []);
    expect(r?.status).toBe("invalid");
    expect(r?.errors).toEqual(
      expect.arrayContaining([
        "Missing Company Name",
        "Missing Country",
        "Missing Category",
        "Missing Contact Person",
        expect.stringContaining("Invalid phone number"),
        "Invalid business email format",
      ]),
    );
  });

  it("enforces assigned categories only", () => {
    const { rows } = rowsFromSheet([
      head,
      row({
        c: "Unassigned Co",
        p: "Dr. A",
        ph: "9900111111",
        cat: "Unassigned Sector",
      }),
      row({
        c: "Assigned Co",
        p: "Dr. B",
        ph: "9900122222",
        cat: "Healthcare & Pharma",
      }),
    ]);
    const [r1, r2] = validateRows(
      rows,
      [],
      ["Healthcare & Pharma", "Students / Education"],
    );
    expect(r1?.status).toBe("invalid");
    expect(r1?.errors.join()).toContain("not in assigned categories");
    expect(r2?.status).toBe("valid");
  });

  it("flags duplicates inside the file by phone, email and company + contact", () => {
    const { rows } = rowsFromSheet([
      head,
      row({ e: "a@apex.in" }),
      row({ c: "Other Co", p: "Ms. X", e: "a@apex.in", ph: "9900112345" }),
      row({ ph: "9000000001" }),
    ]);
    const v = validateRows(rows, []);
    expect(v.map((r) => r.status)).toEqual(["valid", "duplicate", "duplicate"]);
    expect(v[1]?.duplicates.join()).toMatch(/phone/);
    expect(v[2]?.duplicates.join()).toMatch(/company \+ contact/);
  });

  it("flags records that already exist in LeadGen Pro", () => {
    const { rows } = rowsFromSheet([
      head,
      row({
        c: "ABC Hospitals Pvt Ltd",
        p: "Mr. Rajesh Kumar",
        ph: "9876543210",
      }),
    ]);
    expect(validateRows(rows, existing)[0]?.duplicates).toHaveLength(2);
  });

  it("sample sheet produces a mix of valid, invalid and duplicate rows with 11 fields", () => {
    const s = summarize(
      validateRows(rowsFromSheet(sampleSheet()).rows, existing),
    );
    expect(s.total).toBe(25);
    expect(s.valid + s.invalid + s.duplicate).toBe(25);
    expect(s.invalid).toBeGreaterThan(0);
    expect(s.duplicate).toBeGreaterThan(0);
  });
});

describe("Team Member Creation - Mobile Number and Email Validation Rules", () => {
  describe("validateMemberPhone", () => {
    it("fails when mobile number is empty", () => {
      const res = validateMemberPhone("");
      expect(res.valid).toBe(false);
      expect(res.error).toBe("Mobile number is mandatory");
    });

    it("fails when mobile number contains alphabets", () => {
      const res = validateMemberPhone("98765abc10");
      expect(res.valid).toBe(false);
      expect(res.error).toBe("Mobile number cannot contain alphabets");
    });

    it("fails when mobile number has fewer than 10 digits", () => {
      const res = validateMemberPhone("987654321"); // 9 digits
      expect(res.valid).toBe(false);
      expect(res.error).toContain("must consist of exactly 10 digits");
    });

    it("fails when mobile number has more than 10 digits", () => {
      const res = validateMemberPhone("987654321012"); // 12 digits (not starting with 91)
      expect(res.valid).toBe(false);
      expect(res.error).toContain("must consist of exactly 10 digits");
    });

    it("fails when mobile number does not start with 6, 7, 8, or 9", () => {
      const invalidStarts = ["1234567890", "2345678901", "3456789012", "4567890123", "5678901234"];
      invalidStarts.forEach((num) => {
        const res = validateMemberPhone(num);
        expect(res.valid).toBe(false);
        expect(res.error).toBe("Mobile number must start with 6, 7, 8, or 9");
      });
    });

    it("rejects spaces, special characters, and non-10-digit formats", () => {
      expect(validateMemberPhone("98765 43210").valid).toBe(false);
      expect(validateMemberPhone("+91 98765 43210").valid).toBe(false);
      expect(validateMemberPhone("98765-43210").valid).toBe(false);
      expect(validateMemberPhone("09876543210").valid).toBe(false);
      expect(validateMemberPhone("98765432100").valid).toBe(false);
    });

    it("accepts valid 10-digit Indian mobile numbers starting with 6, 7, 8, or 9", () => {
      const validNumbers = [
        "9876543210",
        "8765432109",
        "7654321098",
        "6123456789",
      ];
      validNumbers.forEach((num) => {
        const res = validateMemberPhone(num);
        expect(res.valid).toBe(true);
        expect(res.formatted).toMatch(/^\+91 \d{5} \d{5}$/);
      });
    });

    it("fails when mobile number already exists in the team", () => {
      const team = [{ phone: "+91 98765 43210" }];
      const res = validateMemberPhone("9876543210", team);
      expect(res.valid).toBe(false);
      expect(res.error).toBe("A team member with this mobile number already exists");
    });
  });

  describe("validateMemberEmail", () => {
    it("fails when email is empty", () => {
      const res = validateMemberEmail("");
      expect(res.valid).toBe(false);
      expect(res.error).toBe("Email address is mandatory");
    });

    it("fails when email is in improper format", () => {
      const badEmails = [
        "user@",
        "user@gmail",
        "user@.com",
        "@gmail.com",
        "user name@gmail.com",
        "user..test@gmail.com",
        "plainaddress",
      ];
      badEmails.forEach((e) => {
        const res = validateMemberEmail(e);
        expect(res.valid).toBe(false);
        expect(res.error).toContain("proper format");
      });
    });

    it("fails when email does not end with @gmail.com", () => {
      const nonGmail = [
        "priya.m@leadgen.pro",
        "analyst_team123@arahinfotech.com",
        "user@yahoo.com",
        "admin@company.in",
      ];
      nonGmail.forEach((e) => {
        const res = validateMemberEmail(e);
        expect(res.valid).toBe(false);
        expect(res.error).toContain("@gmail.com");
      });
    });

    it("accepts proper valid @gmail.com addresses", () => {
      const validEmails = [
        "sandeep@gmail.com",
        "priya.m@gmail.com",
        "analyst_team123@gmail.com",
        "candidate.lead+filter@gmail.com",
      ];
      validEmails.forEach((e) => {
        const res = validateMemberEmail(e);
        expect(res.valid).toBe(true);
        expect(res.email).toBe(e);
      });
    });

    it("fails when email already exists in the team", () => {
      const team = [{ email: "priya.m@gmail.com" }];
      const res = validateMemberEmail("priya.m@gmail.com", team);
      expect(res.valid).toBe(false);
      expect(res.error).toBe("A team member with this email already exists");
    });
  });

  describe("Lead phone validation (validateLeadPhone & isValidPhone)", () => {
    it("accepts valid 10-digit numbers starting with 6, 7, 8, or 9", () => {
      ["9876543210", "8765432109", "7654321098", "6123456789"].forEach(
        (num) => {
          expect(isValidPhone(num)).toBe(true);
          expect(
            validateLeadPhone(num, [], { allowCountryCode: false }).valid,
          ).toBe(true);
        },
      );
      expect(isValidPhone("+919876543210")).toBe(true);
    });

    it("rejects numbers not starting with 6, 7, 8, or 9", () => {
      expect(isValidPhone("1234567890")).toBe(false);
      expect(isValidPhone("5123456789")).toBe(false);
      expect(validateLeadPhone("1234567890").error).toMatch(/start with 6, 7, 8, or 9/);
      expect(validateLeadPhone("5123456789").error).toMatch(/start with 6, 7, 8, or 9/);
    });

    it("rejects numbers that are not exactly 10 digits", () => {
      expect(isValidPhone("987654321")).toBe(false);
      expect(isValidPhone("98765432100")).toBe(false);
      expect(isValidPhone("86667755545")).toBe(false);
      expect(isValidPhone("09876543210")).toBe(false);
      expect(validateLeadPhone("987654321").error).toMatch(/exactly 10 digits/);
      expect(validateLeadPhone("98765432100").error).toMatch(/exactly 10 digits/);
    });

    it("rejects letters, spaces, and special characters", () => {
      expect(isValidPhone("98765abc10")).toBe(false);
      expect(isValidPhone("98765abcde")).toBe(false);
      expect(isValidPhone("98765 43210")).toBe(false);
      expect(isValidPhone("+91 98765 43210")).toBe(false);
      expect(isValidPhone("98765-43210")).toBe(false);
      expect(
        validateLeadPhone("+919876543210", [], { allowCountryCode: false }).valid,
      ).toBe(false);
      expect(validateLeadPhone("98765abc10").error).toMatch(/Letters/);
      expect(validateLeadPhone("98765 43210").error).toMatch(/Spaces/);
      expect(validateLeadPhone("98765-43210").error).toMatch(/Special characters/);
    });

    it("detects duplicate numbers against existing leads", () => {
      const res = validateLeadPhone("9876543210", existing, {
        allowCountryCode: false,
      });
      expect(res.valid).toBe(false);
      expect(res.error).toMatch(/Duplicate phone number/);
    });
  });
});
