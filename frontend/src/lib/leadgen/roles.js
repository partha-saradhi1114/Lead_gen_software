export function getAuthToken() {
  if (typeof window === "undefined") return null;
  try {
    const sess = window.sessionStorage?.getItem("token");
    if (sess) return sess;
  } catch {
    // ignore sessionStorage errors
  }
  try {
    return window.localStorage?.getItem("token") || null;
  } catch {
    return null;
  }
}

export function getStoredUser() {
  if (typeof window === "undefined") return {};
  try {
    const sessRaw = window.sessionStorage?.getItem("user");
    if (sessRaw) {
      return JSON.parse(sessRaw) || {};
    }
  } catch {
    // ignore sessionStorage errors
  }
  try {
    return JSON.parse(window.localStorage?.getItem("user") || "{}") || {};
  } catch {
    return {};
  }
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage?.removeItem("token");
    window.sessionStorage?.removeItem("user");
  } catch {
    // ignore sessionStorage errors
  }
  try {
    window.localStorage?.removeItem("token");
    window.localStorage?.removeItem("user");
  } catch {
    // ignore localStorage errors
  }
}

export function setAuthSession(token, user, { remember = false } = {}) {
  if (typeof window === "undefined") return;
  clearAuthSession();
  const target = remember ? window.localStorage : window.sessionStorage;
  try {
    if (target) {
      target.setItem("token", token);
      target.setItem("user", JSON.stringify(user));
    }
  } catch {
    // fall back to localStorage if sessionStorage is unavailable
    try {
      window.localStorage?.setItem("token", token);
      window.localStorage?.setItem("user", JSON.stringify(user));
    } catch {
      // ignore storage quota errors
    }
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
