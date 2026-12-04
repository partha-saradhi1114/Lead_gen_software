export const LEAD_SOURCES = [
  "Web",
  "Event",
  "Referral",
  "LinkedIn",
  "Cold Call",
];
export const LEAD_CATEGORIES = [
  "Student/Corporate training",
  "Health/Insurance",
  "Corporate firm",
  "Others",
];
export const BDE_CATEGORIES = {
  "Ravi Kumar": "Student/Corporate training",
  "Anitha Reddy": "Health/Insurance",
  "Kiran Varma": "Corporate firm",
  "Megha S": "Health/Insurance",
  "Sidhu": "Corporate firm",
  "meghana": "Health/Insurance",
  "sree": "Student/Corporate training",
  "anthony": "Corporate firm",
  "Harry": "Health/Insurance",
  "srinu": "Corporate firm",
  "Suresh Reddy": "Corporate firm",
};
export function getMemberCategory(member) {
  if (!member) return "Student/Corporate training";
  if (
    member.category &&
    typeof member.category === "string" &&
    member.category.trim() &&
    member.category.trim() !== "Student/Corporate training"
  ) {
    return member.category.trim();
  }
  if (member.name && BDE_CATEGORIES[member.name]) {
    return BDE_CATEGORIES[member.name];
  }
  if (
    member.category &&
    typeof member.category === "string" &&
    member.category.trim()
  ) {
    return member.category.trim();
  }
  if (
    member.department &&
    typeof member.department === "string" &&
    ["Student/Corporate training", "Health/Insurance", "Corporate firm", "Others"].includes(member.department.trim())
  ) {
    return member.department.trim();
  }
  const categories = [
    "Student/Corporate training",
    "Health/Insurance",
    "Corporate firm",
  ];
  const hash = (member.name || "")
    .split("")
    .reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return categories[hash % categories.length];
}
export const RESEARCHER_CATEGORIES = {
  "Priya M": [
    "Student/Corporate training",
    "Health/Insurance",
    "Corporate firm",
    "Others",
  ],
  "Arjun K": [
    "Student/Corporate training",
    "Health/Insurance",
    "Corporate firm",
    "Others",
  ],
  "Neha R": [
    "Student/Corporate training",
    "Health/Insurance",
    "Corporate firm",
    "Others",
  ],
  "Sneha T": [
    "Student/Corporate training",
    "Health/Insurance",
    "Corporate firm",
    "Others",
  ],
  "Rahul P": [
    "Student/Corporate training",
    "Health/Insurance",
    "Corporate firm",
    "Others",
  ],
};
export function getResearcherCategories(researcher = CURRENT_RA) {
  return RESEARCHER_CATEGORIES[researcher] ?? LEAD_CATEGORIES;
}
export const RESEARCHERS = [
  "Priya M",
  "Arjun K",
  "Neha R",
  "Sneha T",
  "Rahul P",
];
export const REJECTION_REASONS = [
  "Duplicate lead",
  "Invalid phone number",
  "Invalid email address",
  "Outside target segment",
  "Incomplete information",
  "Other",
];

/** Sample-data identity used for the Research Analyst view until real sign-in exists. */
export const CURRENT_RA = "Priya M";
/** Sample figures the Research Analyst dashboard must show for CURRENT_RA (duplicates tracked separately). */
export const RA_SEED_TARGETS = {
  pending: 196,
  approved: 1120,
  rejected: 77,
  duplicates: 126,
};
export const INDUSTRIES = [
  "Healthcare",
  "Diagnostics",
  "Pharmaceuticals",
  "Dental",
  "Ophthalmology",
  "Wellness",
];
export const LOCATIONS = [
  "Hyderabad",
  "Bengaluru",
  "Chennai",
  "Vijayawada",
  "Visakhapatnam",
  "Pune",
  "Mumbai",
];
export const DESIGNATIONS = [
  "Managing Director",
  "Purchase Manager",
  "Operations Head",
  "Administrator",
  "CEO",
  "Procurement Lead",
];

export const SEED_COUNTS = { pending: 620, approved: 3420, rejected: 240 };

const FEATURED = [
  {
    company: "ABC Hospitals Pvt Ltd",
    contact: "Mr. Rajesh Kumar",
    phone: "+91 98765 43210",
    email: "rajesh@abchospitals.com",
    source: "Web",
    category: "Healthcare & Pharma",
    uploadedBy: "Priya M",
    uploadedOn: "2026-11-18",
  },
  {
    company: "V Care Diagnostics",
    contact: "Ms. Neha Reddy",
    phone: "+91 91234 56789",
    email: "neha@vcarelabs.in",
    source: "Event",
    category: "Healthcare & Pharma",
    uploadedBy: "Arjun K",
    uploadedOn: "2026-11-18",
  },
  {
    company: "HealthFirst Clinics",
    contact: "Mr. Vivek Sharma",
    phone: "+91 99887 66554",
    email: "vivek@healthfirst.in",
    source: "Referral",
    category: "Students / Education",
    uploadedBy: "Priya M",
    uploadedOn: "2026-11-17",
  },
  {
    company: "Wellness Plus Pvt Ltd",
    contact: "Mr. Karthik Rao",
    phone: "+91 87965 12034",
    email: "karthik@wellnessplus.in",
    source: "Web",
    category: "Corporate Training",
    uploadedBy: "Neha R",
    uploadedOn: "2026-11-17",
  },
];

const BRANDS = [
  "Sunrise",
  "MedLine",
  "Carewell",
  "Lotus",
  "Nova",
  "Silverline",
  "Prime",
  "GreenLeaf",
  "Unity",
  "Lifespring",
  "Aarogya",
  "Sapphire",
  "Metro",
  "Trinity",
  "Navya",
  "Sai Krishna",
  "Omega",
  "BlueCross",
  "Harmony",
  "Vasavi",
  "Srinivasa",
  "Pulse",
  "Aster",
  "Kaveri",
];
const KINDS = [
  "Hospitals Pvt Ltd",
  "Diagnostics",
  "Clinics",
  "Multispeciality Hospital",
  "Pharma Ltd",
  "Labs",
  "Medical Centre",
  "Healthcare LLP",
  "Dental Care",
  "Eye Hospital",
];
const FIRST = [
  "Rajesh",
  "Suresh",
  "Anil",
  "Lakshmi",
  "Deepa",
  "Srinivas",
  "Ramesh",
  "Kavya",
  "Harish",
  "Swathi",
  "Mahesh",
  "Pooja",
  "Venkat",
  "Divya",
  "Naveen",
  "Sravani",
  "Prakash",
  "Bhavana",
  "Ajay",
  "Sunita",
];
const LAST = [
  "Kumar",
  "Reddy",
  "Sharma",
  "Rao",
  "Naidu",
  "Iyer",
  "Gupta",
  "Varma",
  "Patel",
  "Menon",
  "Chowdary",
  "Pillai",
];
const FEMALE = new Set([
  "Lakshmi",
  "Deepa",
  "Kavya",
  "Swathi",
  "Pooja",
  "Divya",
  "Sravani",
  "Bhavana",
  "Sunita",
]);

// Deterministic PRNG so server and browser render identical sample data.
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

export function isoDaysBefore(base, days) {
  const d = new Date(base + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export function makeLead(r, id, status, uploadedOn, uploadedBy, category) {
  const brand = pick(r, BRANDS);
  const kind = pick(r, KINDS);
  const first = pick(r, FIRST);
  const last = pick(r, LAST);
  const domain =
    brand.toLowerCase().replace(/[^a-z]/g, "") +
    (kind.split(" ")[0] ?? "").toLowerCase();
  const n = () => Math.floor(r() * 10);
  const phone = `+91 ${7 + Math.floor(r() * 3)}${n()}${n()}${n()}${n()} ${n()}${n()}${n()}${n()}${n()}`;
  return {
    id,
    company: `${brand} ${kind}`,
    contact: `${FEMALE.has(first) ? "Ms." : "Mr."} ${first} ${last}`,
    phone,
    email: `${first.toLowerCase()}@${domain}.${r() > 0.5 ? "in" : "com"}`,
    source: pick(r, LEAD_SOURCES),
    category: category ?? LEAD_CATEGORIES[id % LEAD_CATEGORIES.length],
    uploadedBy: uploadedBy ?? pick(r, RESEARCHERS.slice(0, 3)),
    uploadedOn,
    status,
    rejectionReason:
      status === "rejected"
        ? pick(r, REJECTION_REASONS.slice(0, 5))
        : undefined,
    designation: pick(r, DESIGNATIONS),
    location: pick(r, LOCATIONS),
    industry: pick(r, INDUSTRIES),
    country: "India",
    stateCity: pick(r, LOCATIONS),
    website: `https://www.${domain}.com`,
    companyAddress: `Plot ${id * 3}, Tech Park, ${pick(r, LOCATIONS)}`,
    linkedin: `https://linkedin.com/company/${domain}`,
    description: `Leading organization in ${category ?? "Healthcare"} vertical.`,
    reviewedOn:
      status === "pending" ? undefined : isoDaysBefore(uploadedOn, -1),
  };
}

export const TODAY = "2026-11-18";

/** Returns the real current local date as an ISO string (YYYY-MM-DD). Use for runtime actions (submissions, approvals, etc.). */
export function currentDate() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function buildSeedLeads() {
  const r = mulberry32(20261118);
  const leads = [];
  let id = 1;
  FEATURED.forEach((f) =>
    leads.push({
      ...f,
      featured: true,
      id: id++,
      status: "pending",
      designation: "Managing Director",
      location: "Hyderabad",
      industry: "Healthcare",
    }),
  );
  for (let i = FEATURED.length; i < SEED_COUNTS.pending; i++) {
    leads.push(
      makeLead(
        r,
        id++,
        "pending",
        isoDaysBefore(TODAY, 1 + Math.floor(i / 60)),
      ),
    );
  }
  for (let i = 0; i < SEED_COUNTS.approved; i++) {
    leads.push(
      makeLead(
        r,
        id++,
        "approved",
        isoDaysBefore(TODAY, 2 + Math.floor(i / 60)),
      ),
    );
  }
  for (let i = 0; i < SEED_COUNTS.rejected; i++) {
    leads.push(
      makeLead(
        r,
        id++,
        "rejected",
        isoDaysBefore(TODAY, 2 + Math.floor(i / 6)),
      ),
    );
  }
  // Give CURRENT_RA exactly the target number of leads per status; others go to the rest of the team.
  const others = RESEARCHERS.slice(1, 3);
  const quota = { ...RA_SEED_TARGETS };
  for (const l of leads)
    if (l.uploadedBy === CURRENT_RA && l.featured) quota[l.status]--;
  for (const l of leads) {
    if (l.featured) continue;
    if (quota[l.status] > 0) {
      l.uploadedBy = CURRENT_RA;
      quota[l.status]--;
    } else if (l.uploadedBy === CURRENT_RA)
      l.uploadedBy = others[l.id % others.length];
  }
  for (const l of leads) delete l.featured;
  for (const l of leads) l.batchId = batchIdFor(l.uploadedBy, l.uploadedOn);
  return leads;
}

const initials = (name) =>
  name
    .split(" ")
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase();
export const batchIdFor = (researcher, iso, seq = 1) =>
  `BT-${iso.replace(/-/g, "").slice(2)}-${initials(researcher)}${seq > 1 ? `-${seq}` : ""}`;

/** Upload batches derived from the seeded leads (one batch per researcher per day), plus one draft. */
export function buildSeedBatches(leads) {
  const map = new Map();
  for (const l of leads) {
    if (!l.batchId) continue;
    let b = map.get(l.batchId);
    if (!b) {
      const [, m, d] = l.uploadedOn.split("-");
      b = {
        id: l.batchId,
        fileName: `${(l.industry ?? "leads").toLowerCase()}_${(l.location ?? "india").toLowerCase()}_${d}${m}.xlsx`,
        uploadedOn: l.uploadedOn,
        researcher: l.uploadedBy,
        totalRecords: 0,
        validRecords: 0,
        invalidRecords: 0,
        duplicates: 0,
      };
      map.set(l.batchId, b);
    }
    b.validRecords++;
  }
  const out = [...map.values()];
  out.forEach((b, i) => {
    b.duplicates = (i * 7) % 5;
    b.invalidRecords = (i * 3) % 4;
  });
  // Spread exactly RA_SEED_TARGETS.duplicates across CURRENT_RA's submitted batches.
  const mine = out.filter((b) => b.researcher === CURRENT_RA);
  mine.forEach((b, i) => {
    const base = Math.floor(RA_SEED_TARGETS.duplicates / mine.length);
    b.duplicates =
      base + (i < RA_SEED_TARGETS.duplicates % mine.length ? 1 : 0);
  });
  out.forEach((b) => {
    b.totalRecords = b.validRecords + b.duplicates + b.invalidRecords;
  });
  out.push({
    id: batchIdFor(CURRENT_RA, TODAY, 9),
    fileName: "pharma_distributors_pune_draft.xlsx",
    uploadedOn: TODAY,
    researcher: CURRENT_RA,
    totalRecords: 42,
    validRecords: 37,
    invalidRecords: 3,
    duplicates: 2,
    draft: true,
  });
  return out.sort((a, b) =>
    a.uploadedOn < b.uploadedOn ? 1 : a.uploadedOn > b.uploadedOn ? -1 : 0,
  );
}

export const SEED_TEST_BDES = [
  {
    name: "Ravi Kumar",
    allocated: 500,
    used: 420,
    connected: 152,
    interested: 98,
  },
  {
    name: "Anitha Reddy",
    allocated: 400,
    used: 280,
    connected: 102,
    interested: 66,
  },
  {
    name: "Kiran Varma",
    allocated: 300,
    used: 210,
    connected: 68,
    interested: 45,
  },
  { name: "Megha S", allocated: 300, used: 200, connected: 60, interested: 40 },
];

export const SEED_TEST_CREDITS = { allocated: 2000, used: 1320 };

export const SEED_BDES = [];

/** Credits pool starts at 0 until Master Admin allocates credits to BDEs. */
export const SEED_CREDITS = { allocated: 0, used: 0 };

export const RA_PERFORMANCE = [];

export const RA_EXTENDED = [];

export const FUNNEL_STATIC = { viewed: 0, connected: 0, interested: 0 };

export const STATUS_DISTRIBUTION = [
  {
    key: "connected",
    label: "Connected",
    percent: 0,
    count: 0,
    color: "var(--chart-1)",
  },
  {
    key: "ooc",
    label: "Out of Coverage",
    percent: 0,
    count: 0,
    color: "var(--chart-2)",
  },
  {
    key: "interested",
    label: "Interested",
    percent: 0,
    count: 0,
    color: "var(--chart-3)",
  },
  {
    key: "notInterested",
    label: "Not Interested",
    percent: 0,
    count: 0,
    color: "var(--chart-4)",
  },
  {
    key: "followUp",
    label: "Follow-up",
    percent: 0,
    count: 0,
    color: "var(--chart-5)",
  },
];

export const FOLLOW_UPS = {
  overdue: 0,
  today: 0,
  soon: 0,
};

export const FOLLOW_UP_ITEMS = [];

export const SEED_TEAM = [];

export const SEED_TEST_TEAM = [
  {
    name: "Priya M",
    email: "priya.m@leadgen.pro",
    phone: "+91 90000 11111",
    role: "Research Analyst",
    category: "Health/Insurance",
    department: "Health/Insurance",
    status: "Active",
  },
  {
    name: "Arjun K",
    email: "arjun.k@leadgen.pro",
    phone: "+91 90000 22222",
    role: "Research Analyst",
    category: "Corporate firm",
    department: "Corporate firm",
    status: "Active",
  },
  {
    name: "Neha R",
    email: "neha.r@leadgen.pro",
    phone: "+91 90000 33333",
    role: "Research Analyst",
    category: "Student/Corporate training",
    department: "Student/Corporate training",
    status: "Active",
  },
  {
    name: "Ravi Kumar",
    email: "ravi.kumar@leadgen.pro",
    phone: "+91 90000 44444",
    role: "BDE",
    category: "Student/Corporate training",
    department: "Student/Corporate training",
    status: "Active",
  },
  {
    name: "Anitha Reddy",
    email: "anitha.reddy@leadgen.pro",
    phone: "+91 90000 55555",
    role: "BDE",
    category: "Health/Insurance",
    department: "Health/Insurance",
    status: "Active",
  },
  {
    name: "Kiran Varma",
    email: "kiran.varma@leadgen.pro",
    phone: "+91 90000 66666",
    role: "BDE",
    category: "Corporate firm",
    department: "Corporate firm",
    status: "Active",
  },
  {
    name: "Megha S",
    email: "megha.s@leadgen.pro",
    phone: "+91 90000 77777",
    role: "BDE",
    category: "Health/Insurance",
    department: "Health/Insurance",
    status: "Active",
  },
];

export const NOTIFICATIONS = [];

const SEEN_BDE_LEADS_PREFIX = "leadgen_seen_bde_leads_";
const UNSEEN_BDE_LEADS_PREFIX = "leadgen_unseen_bde_leads_";

export function getSeenBdeLeadIds(bdeName) {
  try {
    if (typeof window !== "undefined" && window.localStorage && bdeName) {
      const stored = JSON.parse(
        localStorage.getItem(`${SEEN_BDE_LEADS_PREFIX}${bdeName.toLowerCase()}`) || "[]",
      );
      if (Array.isArray(stored)) return new Set(stored.map(String));
    }
  } catch (_e) {}
  return new Set();
}

export function getUnseenBdeLeadIds(bdeName) {
  try {
    if (typeof window !== "undefined" && window.localStorage && bdeName) {
      const stored = JSON.parse(
        localStorage.getItem(`${UNSEEN_BDE_LEADS_PREFIX}${bdeName.toLowerCase()}`) || "[]",
      );
      if (Array.isArray(stored)) return new Set(stored.map(String));
    }
  } catch (_e) {}
  return new Set();
}

export function recordAllocatedBdeLeads(bdeName, leadIds) {
  try {
    if (typeof window !== "undefined" && window.localStorage && bdeName) {
      const keyLower = bdeName.toLowerCase();
      const idStrs = (leadIds || []).map(String);
      if (idStrs.length === 0) return;

      const unseen = getUnseenBdeLeadIds(keyLower);
      idStrs.forEach((id) => unseen.add(id));
      localStorage.setItem(
        `${UNSEEN_BDE_LEADS_PREFIX}${keyLower}`,
        JSON.stringify(Array.from(unseen)),
      );

      const seen = getSeenBdeLeadIds(keyLower);
      let seenChanged = false;
      idStrs.forEach((id) => {
        if (seen.delete(id)) seenChanged = true;
      });
      if (seenChanged) {
        localStorage.setItem(
          `${SEEN_BDE_LEADS_PREFIX}${keyLower}`,
          JSON.stringify(Array.from(seen)),
        );
      }
    }
  } catch (_e) {}
}

export function markBdeLeadsSeen(bdeName, leadIds = []) {
  try {
    if (typeof window !== "undefined" && window.localStorage && bdeName) {
      const keyLower = bdeName.toLowerCase();
      const seen = getSeenBdeLeadIds(keyLower);
      const unseen = getUnseenBdeLeadIds(keyLower);
      let changed = false;

      if (unseen.size > 0) {
        for (const id of Array.from(unseen)) {
          seen.add(id);
          unseen.delete(id);
          changed = true;
        }
      }
      for (const rawId of leadIds || []) {
        const idStr = String(rawId);
        if (!seen.has(idStr)) {
          seen.add(idStr);
          changed = true;
        }
      }
      if (changed) {
        localStorage.setItem(
          `${UNSEEN_BDE_LEADS_PREFIX}${keyLower}`,
          JSON.stringify(Array.from(unseen)),
        );
        localStorage.setItem(
          `${SEEN_BDE_LEADS_PREFIX}${keyLower}`,
          JSON.stringify(Array.from(seen)),
        );
        window.dispatchEvent(new Event("leadgen_notifications_read_change"));
      }
    }
  } catch (_e) {}
}

export function getUnseenAllocatedLeadCount(bdeName, bdeNotifications = [], readIds = new Set()) {
  if (!bdeName) return 0;
  const unseen = getUnseenBdeLeadIds(bdeName);
  const seen = getSeenBdeLeadIds(bdeName);
  const counted = new Set(unseen);

  for (const n of bdeNotifications || []) {
    if (
      n &&
      (n.type === "lead_allocated" || String(n.id).startsWith("alloc_")) &&
      n.leadId != null &&
      !readIds.has(String(n.id)) &&
      !seen.has(String(n.leadId))
    ) {
      counted.add(String(n.leadId));
    }
  }
  return counted.size;
}

export function getStoredReadNotificationIds() {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const stored = JSON.parse(
        localStorage.getItem("leadgen_read_notification_ids") || "[]",
      );
      if (Array.isArray(stored)) return new Set(stored.map(String));
    }
  } catch (_e) {}
  return new Set();
}

export function saveStoredReadNotificationIds(idsSet) {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const arr = Array.from(idsSet).map(String);
      localStorage.setItem("leadgen_read_notification_ids", JSON.stringify(arr));
      window.dispatchEvent(
        new CustomEvent("leadgen_notifications_read_change", { detail: arr }),
      );
    }
  } catch (_e) {}
}

export function markNotificationsAsRead(idList) {
  const current = getStoredReadNotificationIds();
  idList.forEach((id) => current.add(String(id)));
  saveStoredReadNotificationIds(current);
  return current;
}

/**
 * Returns notifications scoped to the logged-in role and individual persona.
 * - Master Admin sees all macro / supervisory team notifications across all users.
 * - Research Analysts see only their own batch reviews, approvals, rejections, and assignments.
 * - BDEs see only their assigned leads, upcoming/overdue follow-ups, and personal credit balance.
 */
export function getNotificationsForUser(role, userName, extraNotifs = []) {
  const normalizedRole = (role || "").toLowerCase();
  const normalizedUser = (userName || "").toLowerCase();

  let customNotifs = [];
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      customNotifs = JSON.parse(
        localStorage.getItem("leadgen_custom_notifications") || "[]",
      );
    }
  } catch (_e) {}

  const extraList = Array.isArray(extraNotifs) ? extraNotifs : [];
  const customList = Array.isArray(customNotifs) ? customNotifs : [];
  const rawNotifs = [...customList, ...extraList, ...NOTIFICATIONS];

  // Deduplicate notifications by category (alloc vs remind) + leadId + targetUser
  const seenKeys = new Set();
  const allNotifs = [];
  for (const n of rawNotifs) {
    if (!n) continue;
    const targetKey = (n.targetUser || "").toLowerCase();
    const kind =
      n.type ||
      (String(n.id).startsWith("remind_")
        ? "remind"
        : String(n.id).startsWith("alloc_")
          ? "alloc"
          : "lead");
    const key = n.leadId ? `${kind}_${n.leadId}_${targetKey}` : String(n.id);
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      allNotifs.push(n);
    }
  }

  if (normalizedRole === "admin" || normalizedRole.includes("admin")) {
    return allNotifs.filter((n) => n.role === "admin");
  }

  if (
    normalizedRole === "ra" ||
    normalizedRole.includes("research") ||
    normalizedRole.includes("analyst")
  ) {
    return allNotifs.filter(
      (n) =>
        n.role === "ra" &&
        (!n.targetUser ||
          (normalizedUser && n.targetUser.toLowerCase() === normalizedUser)),
    );
  }

  if (
    normalizedRole === "bde" ||
    normalizedRole.includes("business") ||
    normalizedRole.includes("executive")
  ) {
    return allNotifs.filter(
      (n) =>
        n.role === "bde" &&
        (!n.targetUser ||
          (normalizedUser && n.targetUser.toLowerCase() === normalizedUser)),
    );
  }

  return allNotifs.filter((n) => n.role === "admin");
}

export function formatDate(iso) {
  if (!iso) return "—";
  try {
    const clean = typeof iso === "string" ? iso.split("T")[0] : "";
    const [y, m, d] = (
      clean ||
      (iso instanceof Date && !isNaN(iso.getTime())
        ? iso.toISOString().split("T")[0]
        : String(iso))
    )
      .split("-")
      .map(Number);
    if (!y || isNaN(d) || isNaN(m)) {
      const parsed = new Date(iso);
      if (!isNaN(parsed.getTime())) {
        const months = [
          "Jan", "Feb", "Mar", "Apr", "May", "Jun",
          "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
        ];
        return `${String(parsed.getDate()).padStart(2, "0")}-${months[parsed.getMonth()]}-${parsed.getFullYear()}`;
      }
      return "—";
    }
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    return `${String(d ?? 1).padStart(2, "0")}-${months[(m ?? 1) - 1] ?? ""}-${y ?? ""}`;
  } catch {
    return "—";
  }
}

export const fmt = (n) => {
  if (n === null || n === undefined) return "0";
  const num = typeof n === "number" ? n : Number(n);
  return isNaN(num) ? "0" : num.toLocaleString("en-IN");
};
export const pct = (num, den) => {
  const n = Number(num) || 0;
  const d = Number(den) || 0;
  return d === 0 ? 0 : (n / d) * 100;
};
