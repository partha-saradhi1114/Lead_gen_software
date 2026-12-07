import { getAuthToken } from "./leadgen/roles";

function getBaseUrl() {
  if (import.meta.env?.VITE_API_URL) {
    const raw = import.meta.env.VITE_API_URL.replace(/\/+$/, "");
    return raw.endsWith("/api") ? raw : `${raw}/api`;
  }
  if (
    typeof window !== "undefined" &&
    window.location &&
    window.location.origin &&
    window.location.origin !== "null"
  ) {
    return "/api";
  }
  return "http://localhost:5005/api";
}

async function request(path, options = {}) {
  try {
    const token = getAuthToken();
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const url = `${getBaseUrl()}${path}`;
    const res = await fetch(url, {
      ...options,
      headers,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || err.error || `HTTP ${res.status}`);
    }

    return await res.json();
  } catch (error) {
    // Only warn when not running inside automated test environments to keep test logs pristine
    if (
      typeof window === "undefined" ||
      (typeof process !== "undefined" && process.env?.NODE_ENV === "test")
    ) {
      // Graceful fallback for test runner
    } else {
      console.warn(`[API] ${path} request note:`, error.message);
    }
    throw error;
  }
}

export const api = {
  // Auth
  login: (email, password) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  getMe: () => request("/auth/me"),
  getUsers: () => request("/auth/users"),

  // System
  checkHealth: () => request("/health"),
  getFullState: () => request("/leads/full-state"),

  // Leads
  getLeads: (query) => {
    const params = new URLSearchParams();
    if (query?.status) params.set("status", query.status);
    if (query?.source) params.set("source", query.source);
    if (query?.category) params.set("category", query.category);
    if (query?.researcher) params.set("researcher", query.researcher);
    if (query?.assignedBde) params.set("assignedBde", query.assignedBde);
    if (query?.search) params.set("search", query.search);
    if (query?.limit) params.set("limit", String(query.limit));
    if (query?.offset) params.set("offset", String(query.offset));
    return request(`/leads?${params.toString()}`);
  },
  getLeadById: (id) => request(`/leads/${id}`),
  getBatches: () => request("/leads/batches"),
  getCredits: () => request("/leads/credits"),
  approveLeads: (ids, reviewedBy) =>
    request("/leads/approve", {
      method: "POST",
      body: JSON.stringify({ ids, reviewedBy }),
    }),
  rejectLeads: (ids, reason, reviewedBy) =>
    request("/leads/reject", {
      method: "POST",
      body: JSON.stringify({ ids, reason, reviewedBy }),
    }),
  allocateCredits: (bde, amount) =>
    request("/leads/allocate", {
      method: "POST",
      body: JSON.stringify({ bde, amount }),
    }),
  assignLeads: (leadIds, bde, assignedBy) =>
    request("/leads/assign", {
      method: "POST",
      body: JSON.stringify({ leadIds, bde, assignedBy }),
    }),
  uploadBatch: (batch, rows) =>
    request("/leads/upload", {
      method: "POST",
      body: JSON.stringify({ batch, rows }),
    }),
  getTeam: () => request("/team"),
  addTeamMember: (member) =>
    request("/team", {
      method: "POST",
      body: JSON.stringify(member),
    }),
  updateTeamMember: (idOrEmail, updates) =>
    request(`/team/${encodeURIComponent(idOrEmail)}`, {
      method: "PATCH",
      body: JSON.stringify(updates),
    }),
  updateMemberDownloadPermission: (idOrEmail, allowDownload) =>
    request(`/team/${encodeURIComponent(idOrEmail)}/download-permission`, {
      method: "PATCH",
      body: JSON.stringify({ allowDownload }),
    }),
  getBdes: () => request("/team/bdes"),
  getKpis: () => request("/stats/kpis"),

  // BDE Actions
  unlockLead: (id, bde) =>
    request(`/leads/${id}/unlock`, {
      method: "POST",
      body: JSON.stringify({ bde }),
    }),
  updateLead: (id, updates) =>
    request(`/leads/${id}`, {
      method: "PATCH",
      body: JSON.stringify(updates),
    }),
  requestCredits: (bde, amount, reason) =>
    request("/leads/credits/request", {
      method: "POST",
      body: JSON.stringify({ bde, amount, reason }),
    }),
  getSettings: () => request("/settings"),
  updateSettings: (section, values) =>
    request("/settings", {
      method: "POST",
      body: JSON.stringify({ section, values }),
    }),

  // Download Permission Requests (Support Admin -> Master Admin)
  getDownloadRequests: () => request("/leads/download-requests"),
  createDownloadRequest: (payload) =>
    request("/leads/download-requests", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  approveDownloadRequest: (requestId, reviewedBy) =>
    request(`/leads/download-requests/${requestId}/approve`, {
      method: "POST",
      body: JSON.stringify({ reviewedBy }),
    }),
  rejectDownloadRequest: (requestId, reviewedBy, rejectionReason) =>
    request(`/leads/download-requests/${requestId}/reject`, {
      method: "POST",
      body: JSON.stringify({ reviewedBy, rejectionReason }),
    }),
  consumeDownloadRequest: (requestId) =>
    request(`/leads/download-requests/${requestId}/consume`, {
      method: "POST",
    }),

  // Notifications
  getNotifications: () => request("/notifications"),
  createNotification: (payload) =>
    request("/notifications", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  markNotificationsRead: (ids, userKey) =>
    request("/notifications/read", {
      method: "POST",
      body: JSON.stringify({ ids, userKey }),
    }),
};
