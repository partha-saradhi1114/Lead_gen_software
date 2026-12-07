import React, { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
} from "react-router-dom";
import { LeadGenProvider, useLeadGen } from "@/lib/leadgen/store";
import {
  clearAuthSession,
  getAuthToken,
  getStoredUser,
  normalizeUserRole,
} from "@/lib/leadgen/roles";
import { Toaster } from "@/components/ui/sonner";
import { AppLayout } from "@/components/layout/AppLayout";

// Master Admin routes
import Dashboard from "./routes/index";
import LeadsReviewPage from "./routes/leads-review";
import LeadAllocationPage from "./routes/lead-allocation";
import CreditsPage from "./routes/credits";
import ResearchAnalystsPage from "./routes/research-analysts";
import TeamPage from "./routes/team";
import OperationsPage from "./routes/operations";
import ReportsPage from "./routes/reports";
import SettingsPage from "./routes/settings";
import AdminNotificationsPage from "./routes/notifications";

// Research Analyst (RA) routes
import RaDashboard from "./routes/ra.index";
import RaUploadPage from "./routes/ra.upload";
import MyUploads from "./routes/ra.uploads";
import ApprovalStatus from "./routes/ra.status";
import RejectedLeads from "./routes/ra.rejected";
import RaReportsPage from "./routes/ra.reports";
import RaNotifications from "./routes/ra.notifications";

// Business Development Executive (BDE) routes
import BdeDashboard from "./routes/bde.index";
import BdeLeads from "./routes/bde.leads";
import BdeCredits from "./routes/bde.credits";
import BdeFollowUps from "./routes/bde.follow-ups";
import BdeNotifications from "./routes/bde.notifications";

// Login route
import LoginPage from "./routes/login";

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
          <h2 className="text-xl font-bold text-foreground">
            Something went wrong
          </h2>
          <p className="mt-2 max-w-md text-xs text-muted-foreground">
            {this.state.error?.message || "An unexpected error occurred."}
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.href =
                window.location.pathname + "?t=" + Date.now();
            }}
            className="mt-4 rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">
          Page not found
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ProtectedRoute({ children }) {
  const [, setAuthVersion] = useState(0);
  useEffect(() => {
    const onAuthChange = () => setAuthVersion((v) => v + 1);
    window.addEventListener("leadgen_auth_change", onAuthChange);
    return () => window.removeEventListener("leadgen_auth_change", onAuthChange);
  }, []);

  const token = getAuthToken();
  const user = getStoredUser();
  const location = useLocation();
  const { state } = useLeadGen();

  const matchedMember = (state?.team || []).find(
    (m) =>
      (user?.email && m?.email?.toLowerCase() === user.email.toLowerCase()) ||
      (user?.id && m?.id && String(m.id) === String(user.id)),
  );
  const isDeactivated =
    user?.active === false ||
    String(user?.status || "Active").toLowerCase() === "inactive" ||
    Boolean(
      matchedMember &&
        (matchedMember.active === false ||
          String(matchedMember.status || "Active").toLowerCase() === "inactive"),
    );

  useEffect(() => {
    if (token && isDeactivated) {
      clearAuthSession();
    }
  }, [token, isDeactivated]);

  if (!token || isDeactivated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

export function RoleRoute({ allowedRoles, masterOnly = false, children }) {
  const user = getStoredUser();

  const exactRole = normalizeUserRole(user);
  const routeRole = exactRole === "support_admin" ? "admin" : exactRole;

  if (!routeRole) {
    return <Navigate to="/login" replace />;
  }

  if (masterOnly && exactRole !== "admin") {
    return (
      <div className="mx-auto my-12 max-w-md rounded-xl border bg-card p-6 text-center shadow-xs space-y-3">
        <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="size-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <h2 className="text-lg font-bold text-foreground">
          Restricted Access · Master Admin Only
        </h2>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Workspace Settings are restricted to the Master Admin. Support Admins
          do not have access to modify global system settings.
        </p>
        <div className="pt-1">
          <Link
            to="/"
            className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const isAllowed = allowedRoles.some(
    (r) => r.toLowerCase() === routeRole || r.toLowerCase() === exactRole,
  );
  if (!isAllowed) {
    if (routeRole === "ra") return <Navigate to="/ra" replace />;
    if (routeRole === "bde") return <Navigate to="/bde" replace />;
    return <Navigate to="/login" replace />;
  }

  return children;
}

export function DashboardRoute() {
  const user = getStoredUser();

  const exactRole = normalizeUserRole(user);
  if (exactRole === "admin" || exactRole === "support_admin") {
    return <Dashboard />;
  }
  if (exactRole === "ra") {
    return <Navigate to="/ra" replace />;
  }
  if (exactRole === "bde") {
    return <Navigate to="/bde" replace />;
  }
  return <Navigate to="/login" replace />;
}

function RouteSync() {
  const { pathname } = useLocation();
  const { syncState } = useLeadGen();
  const isTestEnv =
    typeof import.meta !== "undefined" && import.meta.env?.MODE === "test";

  useEffect(() => {
    if (!isTestEnv && pathname !== "/login") {
      syncState?.();
    }
  }, [pathname, isTestEnv, syncState]);

  return null;
}

export function AppRoutes() {
  return (
    <>
      <RouteSync />
      <Routes>
      {/* Standalone Login Page */}
      <Route path="/login" element={<LoginPage />} />

      {/* Main Application with Sidebar & Header Shell (Protected) */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        {/* Master Admin (Strictly Admin only) */}
        <Route path="/" element={<DashboardRoute />} />
        <Route path="/leads-review" element={<RoleRoute allowedRoles={["admin"]}><LeadsReviewPage /></RoleRoute>} />
        <Route path="/lead-allocation" element={<RoleRoute allowedRoles={["admin"]}><LeadAllocationPage /></RoleRoute>} />
        <Route path="/credits" element={<RoleRoute allowedRoles={["admin"]}><CreditsPage /></RoleRoute>} />
        <Route path="/research-analysts" element={<RoleRoute allowedRoles={["admin"]}><ResearchAnalystsPage /></RoleRoute>} />
        <Route path="/team" element={<RoleRoute allowedRoles={["admin"]}><TeamPage /></RoleRoute>} />
        <Route path="/operations" element={<RoleRoute allowedRoles={["admin"]}><OperationsPage /></RoleRoute>} />
        <Route path="/reports" element={<RoleRoute allowedRoles={["admin"]}><ReportsPage /></RoleRoute>} />
        <Route path="/settings" element={<RoleRoute allowedRoles={["admin"]} masterOnly><SettingsPage /></RoleRoute>} />
        <Route path="/notifications" element={<RoleRoute allowedRoles={["admin"]}><AdminNotificationsPage /></RoleRoute>} />

        {/* Research Analyst (RA) */}
        <Route path="/ra" element={<RoleRoute allowedRoles={["ra", "admin"]}><RaDashboard /></RoleRoute>} />
        <Route path="/ra/upload" element={<RoleRoute allowedRoles={["ra", "admin"]}><RaUploadPage /></RoleRoute>} />
        <Route path="/ra/uploads" element={<RoleRoute allowedRoles={["ra", "admin"]}><MyUploads /></RoleRoute>} />
        <Route path="/ra/status" element={<RoleRoute allowedRoles={["ra", "admin"]}><ApprovalStatus /></RoleRoute>} />
        <Route path="/ra/rejected" element={<RoleRoute allowedRoles={["ra", "admin"]}><RejectedLeads /></RoleRoute>} />
        <Route path="/ra/reports" element={<RoleRoute allowedRoles={["ra", "admin"]}><RaReportsPage /></RoleRoute>} />
        <Route path="/ra/notifications" element={<RoleRoute allowedRoles={["ra", "admin"]}><RaNotifications /></RoleRoute>} />

        {/* Business Development Executive (BDE) */}
        <Route path="/bde" element={<RoleRoute allowedRoles={["bde", "admin"]}><BdeDashboard /></RoleRoute>} />
        <Route path="/bde/leads" element={<RoleRoute allowedRoles={["bde", "admin"]}><BdeLeads /></RoleRoute>} />
        <Route path="/bde/credits" element={<RoleRoute allowedRoles={["bde", "admin"]}><BdeCredits /></RoleRoute>} />
        <Route path="/bde/follow-ups" element={<RoleRoute allowedRoles={["bde", "admin"]}><BdeFollowUps /></RoleRoute>} />
        <Route path="/bde/notifications" element={<RoleRoute allowedRoles={["bde", "admin"]}><BdeNotifications /></RoleRoute>} />
      </Route>

      {/* 404 Catch-All */}
      <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <LeadGenProvider>
          <AppRoutes />
          <Toaster position="top-right" richColors closeButton />
        </LeadGenProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
