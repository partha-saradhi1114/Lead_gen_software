import { getStoredUser } from "./roles";

export const LEAD_SOURCES = [
  "Web",
  "Event",
  "Referral",
  "LinkedIn",
  "Cold Call",
];
export const LEAD_CATEGORIES = [
  "Student/Corporate training",
  "Health camp",
  "Health insurance",
  "Corporate firm",
  "Others",
];
export const BDE_CATEGORIES = {
  "Ravi Kumar": "Student/Corporate training",
  "Anitha Reddy": "Health camp",
  "Kiran Varma": "Corporate firm",
  "Megha S": "Health insurance",
  "Sidhu": "Corporate firm",
  "meghana": "Health insurance",
  "sree": "Student/Corporate training",
  "anthony": "Corporate firm",
  "Harry": "Health camp",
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
    [
      "Student/Corporate training",
      "Health camp",
      "Health insurance",
      "Health/Insurance",
      "Corporate firm",
      "Others",
    ].includes(member.department.trim())
  ) {
    return member.department.trim();
  }
  const categories = [
    "Student/Corporate training",
    "Health camp",
    "Health insurance",
    "Corporate firm",
  ];
  const hash = (member.name || "")
    .split("")
    .reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return categories[hash % categories.length];
}
export const RESEARCHER_CATEGORIES = {
  "Priya M": LEAD_CATEGORIES,
  "Arjun K": LEAD_CATEGORIES,
  "Neha R": LEAD_CATEGORIES,
  "Sneha T": LEAD_CATEGORIES,
  "Rahul P": LEAD_CATEGORIES,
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

function getReadNotificationStorageKey() {
  try {
    const u = getStoredUser();
    const identity = String(u?.email || u?.name || "").trim().toLowerCase();
    if (identity) {
      return `leadgen_read_notification_ids_${identity}`;
    }
  } catch (_e) {}
  return "leadgen_read_notification_ids";
}

export function getStoredReadNotificationIds() {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const key = getReadNotificationStorageKey();
      const stored = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(stored)) return new Set(stored.map(String));
    }
  } catch (_e) {}
  return new Set();
}

export function saveStoredReadNotificationIds(idsSet) {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const key = getReadNotificationStorageKey();
      const arr = Array.from(idsSet).map(String);
      localStorage.setItem(key, JSON.stringify(arr));
      window.dispatchEvent(
        new CustomEvent("leadgen_notifications_read_change", { detail: arr }),
      );
    }
  } catch (_e) {}
}

export function markNotificationsAsRead(idList) {
  const current = getStoredReadNotificationIds();
  (idList || []).forEach((id) => current.add(String(id)));
  saveStoredReadNotificationIds(current);
  return current;
}

export function isNotificationRead(notif, readSet, storedUser = null) {
  if (!notif) return true;
  if (readSet && readSet.has(String(notif.id))) return true;
  if (Array.isArray(notif.readBy) && notif.readBy.length > 0) {
    const user = storedUser || getStoredUser();
    const keys = [user?.email, user?.name]
      .filter(Boolean)
      .map((x) => String(x).trim().toLowerCase());
    if (keys.some((k) => notif.readBy.includes(k))) return true;
  }
  return false;
}

export function pushCustomNotifications(list = []) {
  const items = (Array.isArray(list) ? list : [list]).filter(
    (n) => n && n.title && n.role,
  );
  if (items.length === 0) return [];
  const normalized = items.map((n) => ({
    time: "Just now",
    tone: "blue",
    readBy: [],
    createdAt: new Date().toISOString(),
    ...n,
    id: String(
      n.id || `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ),
  }));
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const ids = new Set(normalized.map((n) => String(n.id)));
      const stored = JSON.parse(
        localStorage.getItem("leadgen_custom_notifications") || "[]",
      );
      const filtered = Array.isArray(stored)
        ? stored.filter((n) => !ids.has(String(n.id)))
        : [];
      localStorage.setItem(
        "leadgen_custom_notifications",
        JSON.stringify([...normalized, ...filtered].slice(0, 200)),
      );
    }
  } catch (_e) {}
  return normalized;
}

const TEMP_REQUEST_ID_RE = /^(dlreq|req)-\d+$/i;
const TEMP_NOTIF_ID_RE = /^(dl_req_dlreq-|cred_req_req-|credit_req_req-)/i;

function isTempNotif(n) {
  if (!n) return false;
  if (TEMP_NOTIF_ID_RE.test(String(n.id || ""))) return true;
  if (n.requestId && TEMP_REQUEST_ID_RE.test(String(n.requestId))) return true;
  return false;
}

function getNotifTimestamp(n) {
  if (!n?.createdAt) return null;
  const ms = new Date(n.createdAt).getTime();
  return Number.isNaN(ms) ? null : ms;
}

export function reconcileCustomNotification(oldId, nextId, updates = {}) {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    const raw = localStorage.getItem("leadgen_custom_notifications");
    if (!raw) return;
    const stored = JSON.parse(raw);
    if (!Array.isArray(stored)) return;
    const oldStr = String(oldId);
    const nextStr = String(nextId);
    const updated = [];
    const seen = new Set();
    for (const item of stored) {
      if (!item) continue;
      const itemId = String(item.id || "");
      const isMatch =
        itemId === oldStr ||
        (updates.tempRequestId && String(item.requestId || "") === String(updates.tempRequestId));
      const nextItem = isMatch
        ? { ...item, ...updates, id: nextStr }
        : item;
      delete nextItem.tempRequestId;
      const key = String(nextItem.id || "");
      if (key && seen.has(key)) continue;
      if (key) seen.add(key);
      updated.push(nextItem);
    }
    localStorage.setItem(
      "leadgen_custom_notifications",
      JSON.stringify(updated.slice(0, 200)),
    );
  } catch (_e) {
    // ignore storage failures
  }
}

export function dedupeNotifications(list = []) {
  const ordered = [...(list || [])].filter(Boolean).sort((a, b) => {
    const aTemp = isTempNotif(a) ? 1 : 0;
    const bTemp = isTempNotif(b) ? 1 : 0;
    return aTemp - bTemp;
  });

  const byId = new Map();
  const bySemantic = new Map();
  const out = [];

  for (const n of ordered) {
    if (!n || !n.id) continue;
    const idKey = String(n.id);
    if (byId.has(idKey)) continue;

    const targetKey = (n.targetUser || n.targetEmail || "").trim().toLowerCase();
    const kind =
      n.type ||
      (idKey.startsWith("remind_")
        ? "remind"
        : idKey.startsWith("alloc_")
          ? "alloc"
          : "lead");

    if (n.leadId) {
      const leadKey = `lead:${n.role || ""}_${kind}_${n.leadId}_${targetKey}`;
      if (bySemantic.has(leadKey)) continue;
      bySemantic.set(leadKey, n);
    } else {
      const sig = [
        n.role || "",
        n.targetRole || "",
        n.type || "",
        targetKey,
        n.title || "",
        n.message || "",
      ].join("|");
      const existing = bySemantic.get(sig);
      if (existing) {
        const bothCanonicalRequests =
          existing.requestId &&
          n.requestId &&
          !TEMP_REQUEST_ID_RE.test(String(existing.requestId)) &&
          !TEMP_REQUEST_ID_RE.test(String(n.requestId)) &&
          String(existing.requestId) !== String(n.requestId);
        if (!bothCanonicalRequests) {
          const tsA = getNotifTimestamp(existing);
          const tsB = getNotifTimestamp(n);
          const oneIsTemp = isTempNotif(existing) || isTempNotif(n);
          const closeInTime =
            tsA === null || tsB === null || Math.abs(tsA - tsB) <= 60000;
          if (oneIsTemp || closeInTime) {
            if (Array.isArray(n.readBy) && n.readBy.length > 0) {
              const mergedRead = new Set([
                ...(Array.isArray(existing.readBy) ? existing.readBy : []),
                ...n.readBy,
              ]);
              existing.readBy = Array.from(mergedRead);
            }
            continue;
          }
        }
      } else {
        bySemantic.set(sig, n);
      }
    }

    byId.set(idKey, n);
    out.push(n);
  }

  return out.slice(0, 200);
}

export function getAssignedBdeList(lead) {
  if (!lead) return [];
  const raw = [];
  if (lead.assignedName && String(lead.assignedName).trim()) {
    raw.push(String(lead.assignedName).trim());
  }
  if (Array.isArray(lead.assignedBdes)) {
    for (const b of lead.assignedBdes) {
      if (b && String(b).trim()) raw.push(String(b).trim());
    }
  }
  if (
    raw.length === 0 &&
    lead.assignedTo &&
    typeof lead.assignedTo === "string" &&
    !/^[0-9a-fA-F]{24}$/.test(lead.assignedTo.trim())
  ) {
    raw.push(lead.assignedTo.trim());
  }
  const seen = new Set();
  const out = [];
  for (const name of raw) {
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(name);
    }
  }
  return out;
}

export function mergeNotificationLists(incoming = [], existing = []) {
  return dedupeNotifications([...(incoming || []), ...(existing || [])]);
}

export function buildLeadReviewNotifications(
  leads = [],
  outcome,
  reviewedBy = "Master Admin",
  reason = "",
) {
  const byUploader = new Map();
  for (const l of leads) {
    const uploader = l?.uploaderName || l?.uploadedBy || l?.researcher || "";
    if (!uploader || uploader.toLowerCase() === "research analyst") continue;
    const arr = byUploader.get(uploader) || [];
    arr.push(l);
    byUploader.set(uploader, arr);
  }
  const now = Date.now();
  const notifs = [];
  for (const [uploader, items] of byUploader.entries()) {
    const sample = items[0]?.company || items[0]?.contact || "Lead";
    const key = uploader.toLowerCase().replace(/\s+/g, "_");
    if (outcome === "approved") {
      notifs.push({
        id: `approve_${now}_${key}`,
        type: "lead_approved",
        role: "ra",
        targetUser: uploader,
        leadId: items.length === 1 ? items[0]?.id : undefined,
        company: sample,
        title:
          items.length === 1
            ? `Lead approved by ${reviewedBy}: ${sample}`
            : `${items.length} leads approved by ${reviewedBy}`,
        message:
          items.length === 1
            ? `${sample} passed verification and is ready for BDE allocation.`
            : `${items.length} submitted leads passed verification and are ready for BDE allocation.`,
        tone: "green",
        actionUrl: "/ra/status?tab=approved",
        actionLabel: "Approval Status",
      });
    } else if (outcome === "rejected") {
      notifs.push({
        id: `reject_${now}_${key}`,
        type: "lead_rejected",
        role: "ra",
        targetUser: uploader,
        leadId: items.length === 1 ? items[0]?.id : undefined,
        company: sample,
        urgent: true,
        title:
          items.length === 1
            ? `Lead rejected by ${reviewedBy}: ${sample}`
            : `${items.length} leads rejected by ${reviewedBy}`,
        message: `Reason: ${reason || "Needs correction"}. Open Rejected Leads to correct and resubmit.`,
        tone: "red",
        actionUrl: "/ra/rejected",
        actionLabel: "Review Rejected",
      });
    }
  }
  return notifs;
}

/**
 * Returns notifications scoped to the logged-in role and individual persona.
 * - Master Admin sees all macro / supervisory team notifications across all users.
 * - Research Analysts see only their own batch reviews, approvals, rejections, and assignments.
 * - BDEs see only their assigned leads, upcoming/overdue follow-ups, and personal credit balance.
 */
export function getNotificationsForUser(
  role,
  userName,
  extraNotifs = [],
  userEmail = "",
) {
  const normalizedRole = (role || "").toLowerCase();
  const normalizedUser = (userName || "").trim().toLowerCase();
  const normalizedEmail = (userEmail || "").trim().toLowerCase();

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
  const allNotifs = dedupeNotifications([
    ...extraList,
    ...customList,
    ...NOTIFICATIONS,
  ]);

  const matchesTargetUser = (n) => {
    if (!n.targetUser && !n.targetEmail) return true;
    const byName =
      n.targetUser &&
      normalizedUser &&
      n.targetUser.trim().toLowerCase() === normalizedUser;
    const byEmail =
      n.targetEmail &&
      normalizedEmail &&
      n.targetEmail.trim().toLowerCase() === normalizedEmail;
    return Boolean(byName || byEmail);
  };

  const isCallerSupportAdmin =
    normalizedRole === "support_admin" || normalizedRole.includes("support");

  if (isCallerSupportAdmin) {
    return allNotifs.filter(
      (n) =>
        (n.role === "admin" || n.role === "support_admin") &&
        n.targetRole !== "master_admin" &&
        matchesTargetUser(n),
    );
  }

  if (normalizedRole === "admin" || normalizedRole.includes("admin")) {
    return allNotifs.filter(
      (n) =>
        n.role === "admin" &&
        (!n.targetRole || n.targetRole === "master_admin") &&
        matchesTargetUser(n),
    );
  }

  if (
    normalizedRole === "ra" ||
    normalizedRole.includes("research") ||
    normalizedRole.includes("analyst")
  ) {
    return allNotifs.filter((n) => n.role === "ra" && matchesTargetUser(n));
  }

  if (
    normalizedRole === "bde" ||
    normalizedRole.includes("business") ||
    normalizedRole.includes("executive")
  ) {
    return allNotifs.filter((n) => n.role === "bde" && matchesTargetUser(n));
  }

  return allNotifs.filter((n) => n.role === "admin" && matchesTargetUser(n));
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
