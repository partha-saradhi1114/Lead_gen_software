export function toIstDateIso(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: process.env.APP_TIMEZONE || "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function normalizeRoleSlug(role = "") {
  const lower = String(role || "").toLowerCase().trim();
  if (lower === "support_admin" || lower.includes("support")) {
    return "support_admin";
  }
  if (lower === "admin" || lower.includes("admin")) {
    return "admin";
  }
  if (
    lower === "ra" ||
    lower.includes("research") ||
    lower.includes("analyst")
  ) {
    return "ra";
  }
  return "bde";
}

export function roleDisplayLabel(role = "") {
  const slug = normalizeRoleSlug(role);
  if (slug === "admin") return "Master Admin";
  if (slug === "support_admin") return "Support Admin";
  if (slug === "ra") return "Research Analyst";
  return "BDE";
}

export function formatIndianPhone(phone) {
  if (!phone || !String(phone).trim()) {
    return { valid: true, formatted: "" };
  }
  const cleanPhone = String(phone).trim();
  if (/[a-zA-Z]/.test(cleanPhone)) {
    return { valid: false, error: "Mobile number cannot contain alphabets" };
  }
  let digits = cleanPhone.replace(/\D/g, "");
  if (digits.startsWith("91") && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith("0") && digits.length === 11) digits = digits.slice(1);
  if (digits.length !== 10) {
    return {
      valid: false,
      error: `Mobile number must consist of exactly 10 digits (currently ${digits.length})`,
    };
  }
  if (!/^[6-9]/.test(digits)) {
    return { valid: false, error: "Mobile number must start with 6, 7, 8, or 9" };
  }
  return { valid: true, formatted: `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` };
}

export function validateEmailFormat(email) {
  const clean = String(email ?? "").trim();
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!clean || !emailRegex.test(clean) || clean.includes("..") || clean.includes(" ")) {
    return {
      valid: false,
      error: "Please enter a valid email address in proper format",
    };
  }
  return { valid: true, email: clean.toLowerCase() };
}

export function downloadRouteForSource(sourcePage = "", roleSlug = "support_admin") {
  const src = String(sourcePage || "").toLowerCase();
  if (src.includes("bde") && src.includes("follow")) {
    return { actionUrl: "/bde/follow-ups", actionLabel: "Open Follow-ups" };
  }
  if (src.includes("bde") || roleSlug === "bde") {
    return { actionUrl: "/bde/leads", actionLabel: "Open My Leads" };
  }
  if (src.includes("ra approval") || src.includes("status")) {
    return { actionUrl: "/ra/status", actionLabel: "Open Approval Status" };
  }
  if (src.includes("ra my uploads") || src.includes("upload")) {
    return { actionUrl: "/ra/uploads", actionLabel: "Open My Uploads" };
  }
  if (src.includes("ra report") || roleSlug === "ra") {
    return { actionUrl: "/ra/reports", actionLabel: "Open Reports" };
  }
  return { actionUrl: "/reports", actionLabel: "Open Reports" };
}

export function buildDownloadPermissionNotification(member) {
  const roleSlug = normalizeRoleSlug(member?.role);
  if (roleSlug === "admin") return null;
  const notifRole = roleSlug === "support_admin" ? "admin" : roleSlug;
  const { actionUrl, actionLabel } = downloadRouteForSource("", roleSlug);
  const enabled = Boolean(member?.allowDownload);
  return {
    id: `dl_perm_${Date.now()}_${String(member?.email || member?.name || "member").toLowerCase().replace(/\s+/g, "_")}`,
    type: "download_permission_updated",
    role: notifRole,
    targetRole: roleSlug,
    targetUser: member?.name || "",
    targetEmail: member?.email || "",
    title: enabled
      ? "Direct lead download permission enabled"
      : "Direct lead download permission disabled",
    message: enabled
      ? "Master Admin granted direct lead download permission without approval requests."
      : "Master Admin updated your download permission to require Master approval.",
    tone: enabled ? "green" : "amber",
    actionUrl,
    actionLabel,
  };
}

export function buildDownloadRequestDecisionNotification(req, outcome, reviewedBy = "Master Admin") {
  const roleSlug = normalizeRoleSlug(req?.requestedByRole);
  const notifRole = roleSlug === "support_admin" ? "admin" : roleSlug;
  const { actionUrl, actionLabel } = downloadRouteForSource(req?.sourcePage, roleSlug);
  const approved = outcome === "approved";
  return {
    id: `dl_${approved ? "approved" : "rejected"}_${req.id}`,
    type: approved ? "download_approved" : "download_rejected",
    role: notifRole,
    targetRole: roleSlug,
    targetUser: req.requestedBy,
    targetEmail: req.requestedByEmail || "",
    requestId: req.id,
    title: approved
      ? `Download request approved for ${req.sourcePage}`
      : `Download request declined for ${req.sourcePage}`,
    message: approved
      ? `${reviewedBy} approved your 1-time export from ${req.sourcePage}.`
      : `${reviewedBy} declined export from ${req.sourcePage}: ${req.rejectionReason || "Declined by Master Admin"}`,
    tone: approved ? "green" : "red",
    actionUrl,
    actionLabel,
  };
}

export function isLeadUnlocked(lead) {
  if (!lead) return false;
  if (lead.unlocked) return true;
  if (Array.isArray(lead.unlockedBy) && lead.unlockedBy.length > 0) return true;
  return false;
}

export function maskLeadForCaller(lead, caller) {
  if (!lead || !caller || caller.role !== "bde") return lead;
  if (isLeadUnlocked(lead)) return lead;
  return {
    ...lead,
    phone: "Locked",
    email: "Locked",
    linkedin: "",
    website: "",
    companyAddress: "",
    contactLocked: true,
  };
}

export function maskLeadsForCaller(leads = [], caller) {
  if (!Array.isArray(leads) || !caller || caller.role !== "bde") return leads;
  return leads.map((l) => maskLeadForCaller(l, caller));
}

export function matchesDownloadRequestOwner(reqRecord, caller) {
  if (!reqRecord || !caller) return false;
  const callerEmail = String(caller.email || "").toLowerCase().trim();
  const callerName = String(caller.name || "").toLowerCase().trim();
  const reqEmail = String(reqRecord.requestedByEmail || "").toLowerCase().trim();
  const reqName = String(reqRecord.requestedBy || "").toLowerCase().trim();
  if (callerEmail && reqEmail && callerEmail === reqEmail) return true;
  return Boolean(callerName && reqName && callerName === reqName);
}
