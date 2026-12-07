import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from "react";
import { api } from "../api";
import { toast } from "sonner";
import {
  LEAD_CATEGORIES,
  SEED_BDES,
  SEED_CREDITS,
  SEED_TEAM,
  getMemberCategory,
} from "./data";
import {
  clearAuthSession,
  getAuthToken,
  isAnyAdmin,
  isMasterAdmin,
  syncStoredUserProfile,
} from "./roles";
import { leadGenReducer, selectKpis } from "./reducer";

export const DEFAULT_SETTINGS = {
  general: {
    workspaceName: "Lead Generation Software",
    orgDomain: "leadgen.pro",
    contactEmail: "admin@leadgen.pro",
    timezone: "Asia/Kolkata",
    currency: "INR",
  },
  credits: {
    costPerUnlock: 10,
    defaultMonthlyQuota: 500,
    lowCreditThreshold: 50,
    autoDebitOnUnlock: true,
    requireApprovalForTopup: false,
  },
  rules: {
    strictPhoneValidation: true,
    requireBusinessEmail: true,
    autoDeduplicate: true,
    maxBatchSize: 500,
    autoArchiveRejectedAfterDays: 30,
  },
  notifications: {
    emailOnUpload: true,
    emailOnReview: false,
    lowCreditAlerts: true,
    dailyDigest: true,
    inAppPopups: true,
  },
};

export function loadStoredSettings() {
  try {
    const raw =
      typeof window !== "undefined"
        ? localStorage.getItem("leadgen_settings")
        : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        general: { ...DEFAULT_SETTINGS.general, ...(parsed.general || {}) },
        credits: { ...DEFAULT_SETTINGS.credits, ...(parsed.credits || {}) },
        rules: { ...DEFAULT_SETTINGS.rules, ...(parsed.rules || {}) },
        notifications: {
          ...DEFAULT_SETTINGS.notifications,
          ...(parsed.notifications || {}),
        },
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_SETTINGS;
}

export function loadStoredTeam() {
  try {
    const raw =
      typeof window !== "undefined"
        ? localStorage.getItem("leadgen_team")
        : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const existingEmails = new Set(
          SEED_TEAM.map((m) => m.email?.toLowerCase()),
        );
        const custom = parsed.filter(
          (m) => m && m.email && !existingEmails.has(m.email.toLowerCase()),
        );
        const enrichedCustom = custom.map((m) => {
          const category = getMemberCategory(m);
          return {
            ...m,
            category,
            department: category,
          };
        });
        const enrichedSeed = SEED_TEAM.map((m) => {
          const category = getMemberCategory(m);
          return {
            ...m,
            category,
            department: category,
          };
        });
        return [...enrichedSeed, ...enrichedCustom];
      }
    }
  } catch {
    // ignore
  }
  return SEED_TEAM.map((m) => {
    const category = getMemberCategory(m);
    return {
      ...m,
      category,
      department: category,
    };
  });
}

export function loadStoredDownloadRequests() {
  try {
    const raw =
      typeof window !== "undefined"
        ? localStorage.getItem("leadgen_download_requests")
        : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

const WORKSPACE_STATE_KEY = "leadgen_workspace_state";

function loadStoredWorkspaceState() {
  try {
    const raw =
      typeof window !== "undefined"
        ? localStorage.getItem(WORKSPACE_STATE_KEY)
        : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && Array.isArray(parsed.leads)) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function initState() {
  const stored = loadStoredWorkspaceState();
  const baseBdes = SEED_BDES.map((b) => ({ ...b }));
  return {
    leads: stored?.leads || [],
    bdes: Array.isArray(stored?.bdes) ? stored.bdes : baseBdes,
    credits: stored?.credits || { ...SEED_CREDITS },
    team: loadStoredTeam(),
    batches: Array.isArray(stored?.batches) ? stored.batches : [],
    dateRange: stored?.dateRange || "Last 30 Days",
    nextId: typeof stored?.nextId === "number" ? stored.nextId : 1,
    assignments: Array.isArray(stored?.assignments) ? stored.assignments : [],
    creditLog: Array.isArray(stored?.creditLog) ? stored.creditLog : [],
    creditRequests: Array.isArray(stored?.creditRequests) ? stored.creditRequests : [],
    notifications: Array.isArray(stored?.notifications) ? stored.notifications : [],
    downloadRequests: loadStoredDownloadRequests(),
    settings: loadStoredSettings(),
  };
}

let defaultFallback = null;
export function getFallbackStore() {
  if (!defaultFallback) {
    const state = initState();
    defaultFallback = {
      state,
      dispatch: (action) => {
        if (defaultFallback.state) {
          defaultFallback.state = leadGenReducer(defaultFallback.state, action);
          defaultFallback.kpis = selectKpis(defaultFallback.state);
        }
      },
      kpis: selectKpis(state),
    };
  }
  return defaultFallback;
}

export const LeadGenContext = createContext(null);

export function LeadGenProvider({ children }) {
  const [state, localDispatch] = useReducer(
    leadGenReducer,
    undefined,
    initState,
  );
  const stateRef = useRef(state);
  stateRef.current = state;
  const mutationEpochRef = useRef(0);
  const pendingMutationsRef = useRef(0);
  const syncInFlightRef = useRef(false);
  const resyncTimerRef = useRef(null);

  const isTestEnv =
    typeof import.meta !== "undefined" && import.meta.env?.MODE === "test";

  const sanitizeServerState = useCallback((serverState, currentTeam = []) => {
    const batchUploaderById = new Map();
    if (Array.isArray(serverState.batches)) {
      for (const b of serverState.batches) {
        const bid = b.id || b.batchId;
        const bName = [b.uploaderName, b.uploadedBy, b.researcher].find(
          (v) =>
            typeof v === "string" &&
            v.trim() &&
            !/^[0-9a-fA-F]{24}$/.test(v.trim()) &&
            !["research analyst", "ra", "researcher", "unknown"].includes(
              v.trim().toLowerCase(),
            ),
        );
        if (bid && bName) batchUploaderById.set(bid, bName.trim());
      }
    }

    const isValidUploaderName = (val) =>
      typeof val === "string" &&
      val.trim().length > 0 &&
      !/^[0-9a-fA-F]{24}$/.test(val.trim()) &&
      !["research analyst", "ra", "researcher", "unknown"].includes(
        val.trim().toLowerCase(),
      );

    const sanitizedLeads = serverState.leads.map((l, idx) => {
      const cleanName =
        (isValidUploaderName(l.uploaderName) && l.uploaderName.trim()) ||
        (isValidUploaderName(l.uploadedBy) && l.uploadedBy.trim()) ||
        (isValidUploaderName(l.researcher) && l.researcher.trim()) ||
        (l.batchId && batchUploaderById.get(l.batchId)) ||
        "Research Analyst";

      const category =
        l.category ||
        (l.industry === "Higher Education" ||
        (l.company && l.company.includes("University")) ||
        (l.company && l.company.includes("College"))
          ? "Students / Education"
          : LEAD_CATEGORIES[idx % LEAD_CATEGORIES.length]);

      return {
        ...l,
        category,
        uploadedBy: cleanName,
        uploaderName: cleanName,
      };
    });

    const sanitizedBatches = Array.isArray(serverState.batches)
      ? serverState.batches.map((b) => ({
          ...b,
          id: b.id || b.batchId,
          totalRecords: b.totalRecords ?? b.totalRows ?? 0,
          validRecords: b.validRecords ?? b.totalRows ?? 0,
          duplicates: b.duplicates ?? 0,
          invalidRecords: b.invalidRecords ?? 0,
        }))
      : undefined;

    const sanitizedTeam = Array.isArray(serverState.team)
      ? serverState.team.map((m) => {
          const localMember = (currentTeam || []).find(
            (tm) =>
              tm.email?.toLowerCase() === m.email?.toLowerCase() ||
              tm.name?.toLowerCase() === m.name?.toLowerCase(),
          );
          const category =
            (m.category && m.category.trim()) ||
            (localMember?.category && localMember.category.trim()) ||
            getMemberCategory(m);
          return {
            ...m,
            category,
            department: category,
            status: m.status || (m.active === false ? "Inactive" : "Active"),
            active:
              m.active !== false &&
              String(m.status || "Active").toLowerCase() !== "inactive",
            ...(localMember?.password && !m.password
              ? { password: localMember.password }
              : {}),
            phone:
              (m.phone && m.phone !== "+91 90000 00000"
                ? m.phone
                : localMember?.phone) ||
              m.phone ||
              "+91 90000 00000",
          };
        })
      : undefined;

    const currentLocalSettings = loadStoredSettings();
    const serverSettings = serverState.settings;
    let mergedSettings = currentLocalSettings;
    if (serverSettings && typeof serverSettings === "object") {
      mergedSettings = {
        ...currentLocalSettings,
        ...serverSettings,
        general: {
          ...currentLocalSettings.general,
          ...(serverSettings.general || {}),
          workspaceName:
            currentLocalSettings.general?.workspaceName &&
            currentLocalSettings.general?.workspaceName !== "Lead Generation Software" &&
            serverSettings.general?.workspaceName === "Lead Generation Software"
              ? currentLocalSettings.general.workspaceName
              : serverSettings.general?.workspaceName ||
                currentLocalSettings.general?.workspaceName,
        },
      };
    }

    return {
      ...serverState,
      leads: sanitizedLeads,
      ...(sanitizedBatches ? { batches: sanitizedBatches } : {}),
      ...(sanitizedTeam ? { team: sanitizedTeam } : {}),
      ...(Array.isArray(serverState.downloadRequests)
        ? { downloadRequests: serverState.downloadRequests }
        : {}),
      settings: mergedSettings,
    };
  }, []);

  const syncFullStateFromServer = useCallback(
    ({ force = false } = {}) => {
      const isTestEnv =
        typeof import.meta !== "undefined" && import.meta.env?.MODE === "test";
      if (!getAuthToken() && !isTestEnv) return;
      if (syncInFlightRef.current && !force) return;
      const startEpoch = mutationEpochRef.current;
      syncInFlightRef.current = true;
      return api
        .getFullState()
        .then((serverState) => {
          if (!serverState || !Array.isArray(serverState.leads)) return;
          if (
            !force &&
            (pendingMutationsRef.current > 0 ||
              mutationEpochRef.current !== startEpoch)
          ) {
            return;
          }
          const sanitized = sanitizeServerState(
            serverState,
            stateRef.current?.team || [],
          );
          if (Array.isArray(sanitized.team) && sanitized.team.length > 0) {
            syncStoredUserProfile(sanitized.team);
          }
          localDispatch({
            type: "hydrate",
            state: sanitized,
          });
        })
        .catch((err) => {
          const msg = String(err?.message || "");
          if (
            msg.includes("This account is deactivated") ||
            msg.includes("Session is no longer valid") ||
            msg.includes("Invalid or expired authorization token")
          ) {
            clearAuthSession();
            if (typeof window !== "undefined") {
              window.dispatchEvent(new Event("leadgen_auth_change"));
            }
          }
        })
        .finally(() => {
          syncInFlightRef.current = false;
        });
    },
    [sanitizeServerState],
  );

  useEffect(() => {
    const isTestEnv =
      typeof import.meta !== "undefined" && import.meta.env?.MODE === "test";

    const syncWorkspace = () => {
      if (!getAuthToken() && !isTestEnv) return;
      syncFullStateFromServer({ force: true });

      api
        .getSettings?.()
        .then((serverSettings) => {
          if (
            serverSettings &&
            typeof serverSettings === "object" &&
            Object.keys(serverSettings).length > 0
          ) {
            const currentStored = loadStoredSettings();
            for (const [section, values] of Object.entries(serverSettings)) {
              if (values && typeof values === "object") {
                const cleanValues = { ...values };
                if (
                  section === "general" &&
                  currentStored.general?.workspaceName &&
                  currentStored.general.workspaceName !== "Lead Generation Software" &&
                  cleanValues.workspaceName === "Lead Generation Software"
                ) {
                  cleanValues.workspaceName = currentStored.general.workspaceName;
                  if (isMasterAdmin()) {
                    api.updateSettings?.("general", {
                      workspaceName: cleanValues.workspaceName,
                    }).catch(() => {});
                  }
                }
                localDispatch({
                  type: "updateSettings",
                  section,
                  values: cleanValues,
                });
              }
            }
          }
        })
        .catch(() => {});
    };

    syncWorkspace();

    if (!isTestEnv && typeof window !== "undefined") {
      window.addEventListener("leadgen_auth_change", syncWorkspace);
      return () => window.removeEventListener("leadgen_auth_change", syncWorkspace);
    }
  }, [syncFullStateFromServer]);

  // Synchronize settings changes to localStorage and dynamic document tab title
  useEffect(() => {
    if (state.settings) {
      try {
        localStorage.setItem(
          "leadgen_settings",
          JSON.stringify(state.settings),
        );
      } catch (_e) {
        // ignore localStorage errors
      }
      if (typeof document !== "undefined") {
        document.title = "Lead Generation Software";
      }
    }
  }, [state.settings]);

  // Synchronize team changes to localStorage
  useEffect(() => {
    if (state.team && Array.isArray(state.team)) {
      try {
        localStorage.setItem("leadgen_team", JSON.stringify(state.team));
      } catch (_e) {
        // ignore
      }
    }
  }, [state.team]);

  // Synchronize download requests to localStorage & listen across browser tabs
  useEffect(() => {
    if (Array.isArray(state.downloadRequests)) {
      try {
        localStorage.setItem(
          "leadgen_download_requests",
          JSON.stringify(state.downloadRequests),
        );
      } catch (_e) {
        // ignore
      }
    }
  }, [state.downloadRequests]);

  // Persist live leads, batches, assignments, credits, and creditLog across reloads
  useEffect(() => {
    try {
      localStorage.setItem(
        WORKSPACE_STATE_KEY,
        JSON.stringify({
          leads: state.leads || [],
          bdes: state.bdes || [],
          credits: state.credits || { ...SEED_CREDITS },
          batches: state.batches || [],
          dateRange: state.dateRange || "Last 30 Days",
          nextId: state.nextId || 1,
          assignments: state.assignments || [],
          creditLog: state.creditLog || [],
          creditRequests: state.creditRequests || [],
          notifications: state.notifications || [],
        }),
      );
    } catch (_e) {
      // ignore storage quota errors
    }
  }, [
    state.leads,
    state.bdes,
    state.credits,
    state.batches,
    state.dateRange,
    state.nextId,
    state.assignments,
    state.creditLog,
    state.creditRequests,
    state.notifications,
  ]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (e) => {
      if (e.key === "leadgen_download_requests" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            localDispatch({ type: "hydrate", state: { downloadRequests: parsed } });
          }
        } catch {}
      }
      if (e.key === "leadgen_team" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            localDispatch({ type: "hydrate", state: { team: parsed } });
          }
        } catch {}
      }
      if (e.key === "leadgen_custom_notifications" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            localDispatch({ type: "hydrate", state: { notifications: parsed } });
          }
        } catch {}
      }
      if (e.key === WORKSPACE_STATE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === "object" && Array.isArray(parsed.leads)) {
            localDispatch({ type: "hydrate", state: parsed });
          }
        } catch {}
      }
    };
    window.addEventListener("storage", onStorage);

    const syncFromServerOnActive = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      syncFullStateFromServer();
      api
        .getNotifications?.()
        .then((res) => {
          if (Array.isArray(res?.notifications) && res.notifications.length > 0) {
            localDispatch({
              type: "hydrate",
              state: { notifications: res.notifications },
            });
          }
        })
        .catch(() => {});
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        syncFromServerOnActive();
      }
    };

    if (!isTestEnv) {
      window.addEventListener("focus", syncFromServerOnActive);
      document.addEventListener("visibilitychange", handleVisibilityChange);
      window.addEventListener("leadgen_auth_change", syncFromServerOnActive);
      window.addEventListener("leadgen_sync_request", syncFromServerOnActive);
    }
    const pollTimer = !isTestEnv
      ? window.setInterval(syncFromServerOnActive, 15000)
      : null;

    return () => {
      window.removeEventListener("storage", onStorage);
      if (!isTestEnv) {
        window.removeEventListener("focus", syncFromServerOnActive);
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        window.removeEventListener("leadgen_auth_change", syncFromServerOnActive);
        window.removeEventListener("leadgen_sync_request", syncFromServerOnActive);
      }
      if (pollTimer) window.clearInterval(pollTimer);
      if (resyncTimerRef.current) window.clearTimeout(resyncTimerRef.current);
    };
  }, [isTestEnv, syncFullStateFromServer]);

  const runTrackedMutation = (promise, { onError } = {}) => {
    pendingMutationsRef.current += 1;
    Promise.resolve(promise)
      .catch((err) => {
        if (!isTestEnv && typeof onError === "function") {
          onError(err);
        }
      })
      .finally(() => {
        pendingMutationsRef.current = Math.max(0, pendingMutationsRef.current - 1);
        if (!isTestEnv && pendingMutationsRef.current === 0) {
          if (resyncTimerRef.current) window.clearTimeout(resyncTimerRef.current);
          resyncTimerRef.current = window.setTimeout(() => {
            if (pendingMutationsRef.current === 0) {
              syncFullStateFromServer();
            }
          }, 150);
        }
      });
  };

  const dispatch = (action) => {
    if (action.type !== "hydrate" && action.type !== "setDateRange") {
      mutationEpochRef.current += 1;
    }
    if (action.type === "requestDownload") {
      const tempId = action.request?.id || `dlreq-${Date.now()}`;
      const enrichedAction = {
        ...action,
        request: { ...action.request, id: tempId },
      };
      localDispatch(enrichedAction);
      runTrackedMutation(
        api
          .createDownloadRequest?.(enrichedAction.request)
          .then((res) => {
            if (res?.request) {
              localDispatch({
                type: "syncDownloadRequest",
                tempId,
                request: res.request,
              });
            }
          }),
      );
      return;
    }

    // Immediate responsive local state update
    localDispatch(action);

    // Sync mutations with Express backend
    switch (action.type) {
      case "approve":
        runTrackedMutation(api.approveLeads(action.ids, action.approvedBy));
        break;
      case "reject":
        runTrackedMutation(
          api.rejectLeads(action.ids, action.reason, action.rejectedBy),
        );
        break;
      case "changeReviewStatus":
        if (action.status === "approved") {
          runTrackedMutation(api.approveLeads(action.ids, action.reviewedBy));
        } else if (action.status === "rejected" && action.reason) {
          runTrackedMutation(
            api.rejectLeads(action.ids, action.reason, action.reviewedBy),
          );
        } else {
          runTrackedMutation(
            Promise.all(
              (action.ids || []).map((id) =>
                api.updateLead(id, {
                  status: action.status,
                  rejectionReason: null,
                  rejectedBy: null,
                  rejectedAt: null,
                  approvedBy: null,
                  approvedAt: null,
                  reviewedOn: null,
                }),
              ),
            ),
          );
        }
        break;
      case "allocate":
        runTrackedMutation(api.allocateCredits(action.bde, action.amount));
        break;
      case "allocateLeads":
        runTrackedMutation(
          api.assignLeads(action.leadIds, action.bde, action.assignedBy),
        );
        break;
      case "addMember":
        runTrackedMutation(api.addTeamMember(action.member), {
          onError: (err) => {
            const msg = err?.message || "Failed to save team member on server";
            toast.error(msg);
          },
        });
        break;
      case "updateMember":
        if (isAnyAdmin()) {
          runTrackedMutation(
            api.updateTeamMember?.(
              action.id || action.originalEmail || action.member?.email,
              {
                ...(action.member || {}),
                ...(action.originalEmail ? { originalEmail: action.originalEmail } : {}),
              },
            ),
            {
              onError: (err) => {
                const msg = err?.message || "Failed to update team member on server";
                toast.error(
                  msg.includes("404")
                    ? "Backend server route missing (HTTP 404). Please restart the backend server."
                    : msg,
                );
              },
            },
          );
        }
        break;
      case "updateMemberDownloadPermission":
        if (isMasterAdmin()) {
          runTrackedMutation(
            api.updateMemberDownloadPermission?.(
              action.id || action.email,
              action.allowDownload,
            ),
          );
        }
        break;
      case "submitBatch":
        runTrackedMutation(
          api.uploadBatch(action.batch, action.rows).then((res) => {
            if (Array.isArray(res?.leads) && res.leads.length > 0) {
              localDispatch({
                type: "syncUploadedBatch",
                batchId: action.batch?.id,
                batch: res.batch,
                serverLeads: res.leads,
              });
            }
            return res;
          }),
        );
        break;
      case "resubmit":
        runTrackedMutation(
          api.updateLead(action.id, {
            ...action.changes,
            status: "pending",
            rejectionReason: null,
            rejectedBy: null,
            rejectedAt: null,
            reviewedOn: null,
          }),
        );
        break;
      case "bdeUnlock":
      case "bde/unlock":
        runTrackedMutation(api.unlockLead(action.leadId, action.bde));
        break;
      case "bdeUpdate":
      case "bde/updateLead":
        runTrackedMutation(
          api.updateLead(action.leadId, {
            stage: action.stage,
            ...(action.note !== undefined
              ? { notes: action.note }
              : action.notes !== undefined
                ? { notes: action.notes }
                : {}),
            ...(action.followUpOn !== undefined
              ? { followUpDate: action.followUpOn || null, followUpDone: false }
              : action.followUpDate !== undefined
                ? { followUpDate: action.followUpDate || null, followUpDone: false }
                : {}),
          }),
        );
        break;
      case "bdeCompleteFollowUp":
        runTrackedMutation(
          api.updateLead(action.leadId, {
            followUpDone: true,
            followUpDate: null,
            adminReminded: false,
            notes: action.note,
          }),
        );
        break;
      case "bdeRemindCall": {
        const bdeTarget =
          action.bde && action.bde !== "Unassigned"
            ? action.bde
            : action.assignedName || "BDE";
        runTrackedMutation(
          Promise.all([
            api.createNotification?.({
              id: `remind_${String(action.leadId)}`,
              type: "admin_reminder",
              role: "bde",
              targetUser: bdeTarget,
              leadId: action.leadId,
              company: action.company || "",
              title: `Immediate action required: Follow up with ${action.company || "lead"}!`,
              message: `Admin requested an immediate call with ${action.company || "lead"} (${action.contact || ""}).`,
              tone: "red",
              urgent: true,
              actionUrl: "/bde/follow-ups",
              actionLabel: "Follow-ups",
            }),
            api.updateLead(action.leadId, {
              adminReminded: true,
              followUpDone: false,
            }),
          ]),
        );
        break;
      }
      case "bdeRequestCredits":
      case "bde/requestCredits":
        runTrackedMutation(
          api.requestCredits(action.bde, action.amount, action.reason),
        );
        break;
      case "updateSettings":
        if (isMasterAdmin()) {
          api.updateSettings?.(action.section, action.values).catch(() => {});
        }
        break;
      case "approveDownload":
        runTrackedMutation(
          api.approveDownloadRequest?.(action.requestId, action.reviewedBy),
        );
        break;
      case "rejectDownload":
        runTrackedMutation(
          api.rejectDownloadRequest?.(
            action.requestId,
            action.reviewedBy,
            action.rejectionReason,
          ),
        );
        break;
      case "consumeDownload":
        runTrackedMutation(api.consumeDownloadRequest?.(action.requestId));
        break;
      default:
        break;
    }
  };

  const kpis = useMemo(() => selectKpis(state), [state]);
  const syncState = useCallback(
    () => syncFullStateFromServer({ force: true }),
    [syncFullStateFromServer],
  );
  const value = useMemo(
    () => ({ state, dispatch, kpis, syncState }),
    [state, kpis, syncState],
  );
  return (
    <LeadGenContext.Provider value={value}>{children}</LeadGenContext.Provider>
  );
}

export function useLeadGen() {
  const ctx = useContext(LeadGenContext);
  if (!ctx) {
    return getFallbackStore();
  }
  return ctx;
}
