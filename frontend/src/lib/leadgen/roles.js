export function getStoredUser() {
  try {
    if (typeof window === "undefined") return {};
    return JSON.parse(localStorage.getItem("user") || "{}") || {};
  } catch {
    return {};
  }
}

export function normalizeUserRole(user) {
  if (!user) return null;
  const raw = String(user.role || "").toLowerCase().trim();
  if (raw === "support_admin" || raw.includes("support")) {
    return "support_admin";
  }
  if (raw.includes("admin") || String(user.name || "").toLowerCase() === "sriram") {
    return "admin";
  }
  if (raw.includes("ra") || raw.includes("analyst") || raw.includes("research")) {
    return "ra";
  }
  if (raw.includes("bde") || raw.includes("business")) {
    return "bde";
  }
  return null;
}

export function isMasterAdmin(user = getStoredUser()) {
  return normalizeUserRole(user) === "admin";
}

export function isSupportAdmin(user = getStoredUser()) {
  return normalizeUserRole(user) === "support_admin";
}

export function isAnyAdmin(user = getStoredUser()) {
  const role = normalizeUserRole(user);
  return role === "admin" || role === "support_admin";
}

export function getRoleDisplayLabel(user = getStoredUser(), fallbackPathRole = "admin") {
  const norm = normalizeUserRole(user);
  if (norm === "support_admin") return "Support Admin";
  if (norm === "admin") return "Master Admin";
  if (norm === "ra") return "Research Analyst";
  if (norm === "bde") return "Business Development Executive";

  if (fallbackPathRole === "ra") return "Research Analyst";
  if (fallbackPathRole === "bde") return "Business Development Executive";
  return "Master Admin";
}
