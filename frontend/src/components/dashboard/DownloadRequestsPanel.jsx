import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useLeadGen } from "@/lib/leadgen/store";
import {
  getStoredUser,
  isMasterAdmin,
  isSupportAdmin,
  normalizeUserRole,
} from "@/lib/leadgen/roles";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

export function DownloadRequestsList({ memberFilter = null }) {
  const { state, dispatch } = useLeadGen();
  const storedUser = getStoredUser();
  const masterAdmin = isMasterAdmin(storedUser);
  const supportAdmin = isSupportAdmin(storedUser);
  const [rejectReasons, setRejectReasons] = useState({});
  const [processedIds, setProcessedIds] = useState(() => new Set());

  useEffect(() => {
    api
      .getDownloadRequests()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          dispatch({ type: "hydrate", state: { downloadRequests: list } });
        }
      })
      .catch(() => {});
  }, [dispatch]);

  const matchesPerson = (req, person) => {
    if (!person) return false;
    const reqEmail = (req.requestedByEmail || "").toLowerCase().trim();
    const pEmail = (person.email || "").toLowerCase().trim();
    if (reqEmail && pEmail && reqEmail === pEmail) return true;
    const reqName = (req.requestedBy || "").toLowerCase().trim();
    const pName = (person.name || "").toLowerCase().trim();
    return Boolean(reqName && pName && reqName === pName);
  };

  const allRequests = state?.downloadRequests || [];
  const visibleRequests = memberFilter
    ? allRequests.filter((r) => matchesPerson(r, memberFilter))
    : masterAdmin
      ? allRequests
      : allRequests.filter((r) => matchesPerson(r, storedUser));

  const handleApprove = (req) => {
    if (!masterAdmin || req.status !== "pending" || processedIds.has(req.id)) {
      return;
    }
    setProcessedIds((prev) => new Set(prev).add(req.id));
    dispatch({
      type: "approveDownload",
      requestId: req.id,
      reviewedBy: storedUser.name || "Master Admin",
    });
    toast.success(`Approved 1-time download for ${req.requestedBy}`, {
      description: `${req.sourcePage} (${req.recordCount} leads)`,
    });
  };

  const handleReject = (req) => {
    if (!masterAdmin || req.status !== "pending" || processedIds.has(req.id)) {
      return;
    }
    setProcessedIds((prev) => new Set(prev).add(req.id));
    const reason =
      (rejectReasons[req.id] || "").trim() || "Declined by Master Admin";
    dispatch({
      type: "rejectDownload",
      requestId: req.id,
      reviewedBy: storedUser.name || "Master Admin",
      rejectionReason: reason,
    });
    toast.info(`Declined download request from ${req.requestedBy}`);
  };

  if (visibleRequests.length === 0) {
    return (
      <div className="py-10 text-center text-muted-foreground text-sm">
        <ShieldCheck className="mx-auto size-8 text-muted-foreground/50 mb-2" />
        {memberFilter
          ? `No download permission requests from ${memberFilter.name} yet.`
          : !masterAdmin
            ? "You haven't requested any lead downloads yet."
            : "No download permission requests yet."}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {memberFilter && !masterAdmin && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900">
          Only the <strong>Master Admin</strong> can approve or reject lead
          download permission requests.
        </div>
      )}
      {visibleRequests.map((req) => {
        const isPending = req.status === "pending";
        const isApproved = req.status === "approved";
        const isRejected = req.status === "rejected";
        return (
          <div
            key={req.id}
            className={`rounded-xl border p-4 transition-all ${
              isPending
                ? "border-amber-300 bg-amber-50/60 dark:bg-amber-950/20"
                : isApproved
                  ? "border-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/20"
                  : "border-border bg-card"
            }`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <FileSpreadsheet className="size-4 text-primary" />
                  <span className="text-sm font-bold text-foreground">
                    {req.requestedBy}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    requested export from <strong>{req.sourcePage}</strong>
                  </span>
                  <RequestBadge status={req.status} />
                </div>

                <p className="text-xs text-foreground/90">
                  <strong>Reason:</strong> {req.reason}
                </p>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3" /> {req.requestedOn}
                  </span>
                  <span>·</span>
                  <span>{req.recordCount} leads</span>
                  {req.filterSummary && (
                    <>
                      <span>·</span>
                      <span>Filters: {req.filterSummary}</span>
                    </>
                  )}
                  {req.reviewedBy && (
                    <>
                      <span>·</span>
                      <span>
                        Reviewed by {req.reviewedBy} ({req.reviewedOn})
                      </span>
                    </>
                  )}
                  {isRejected && req.rejectionReason && (
                    <>
                      <span>·</span>
                      <span className="text-red-600 font-medium">
                        Note: {req.rejectionReason}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {masterAdmin && isPending && (
                <div className="flex flex-col gap-2 sm:items-end shrink-0">
                  <div className="flex items-center gap-2">
                    <Button
                      size="xs"
                      disabled={processedIds.has(req.id)}
                      onClick={() => handleApprove(req)}
                      className="gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      <CheckCircle2 className="size-3.5" /> Approve (1-Time)
                    </Button>
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={processedIds.has(req.id)}
                      onClick={() => handleReject(req)}
                      className="gap-1 border-red-200 text-red-700 hover:bg-red-50"
                    >
                      <XCircle className="size-3.5" /> Reject
                    </Button>
                  </div>
                  <Input
                    value={rejectReasons[req.id] || ""}
                    onChange={(e) =>
                      setRejectReasons((prev) => ({
                        ...prev,
                        [req.id]: e.target.value,
                      }))
                    }
                    placeholder="Optional rejection note..."
                    className="h-7 w-full sm:w-56 text-xs bg-background"
                  />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DownloadRequestsBanner() {
  const { state, dispatch } = useLeadGen();
  const storedUser = getStoredUser();
  const masterAdmin = isMasterAdmin(storedUser);
  const supportAdmin = isSupportAdmin(storedUser);
  const normRole = normalizeUserRole(storedUser);
  const isRequesterRole = supportAdmin || normRole === "bde" || normRole === "ra";
  const requests = state?.downloadRequests || [];
  const [approvedBannerIds, setApprovedBannerIds] = useState(() => new Set());

  useEffect(() => {
    if (!masterAdmin && !isRequesterRole) return;
    api
      .getDownloadRequests()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          dispatch({ type: "hydrate", state: { downloadRequests: list } });
        }
      })
      .catch(() => {});
  }, [masterAdmin, isRequesterRole, dispatch]);

  if (masterAdmin) {
    const pending = requests.filter((r) => r.status === "pending");
    if (pending.length === 0) return null;
    const latest = pending[0];
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50/80 px-4 py-3 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-amber-500 text-white">
            <ShieldAlert className="size-4" />
          </div>
          <div>
            <div className="font-bold text-amber-950">
              {pending.length} Lead Download Request
              {pending.length > 1 ? "s" : ""} Pending Approval
            </div>
            <div className="text-amber-800">
              Latest: <strong>{latest.requestedBy}</strong> requested{" "}
              {latest.recordCount} leads from {latest.sourcePage} — &ldquo;
              {latest.reason}&rdquo;
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="xs"
            disabled={approvedBannerIds.has(latest.id) || latest.status !== "pending"}
            onClick={() => {
              if (approvedBannerIds.has(latest.id) || latest.status !== "pending") {
                return;
              }
              setApprovedBannerIds((prev) => new Set(prev).add(latest.id));
              dispatch({
                type: "approveDownload",
                requestId: latest.id,
                reviewedBy: storedUser.name || "Master Admin",
              });
              toast.success(
                `Approved 1-time download for ${latest.requestedBy}`,
              );
            }}
            className="gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <CheckCircle2 className="size-3.5" /> Approve Latest
          </Button>
          <Button asChild size="xs" variant="outline" className="gap-1">
            <Link to="/notifications?tab=downloads">
              Manage All ({pending.length}) <ArrowRight className="size-3" />
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  if (isRequesterRole) {
    const approved = requests.filter(
      (r) =>
        r.status === "approved" &&
        ((r.requestedBy || "").toLowerCase() ===
          (storedUser.name || "").toLowerCase() ||
          (storedUser.email &&
            r.requestedByEmail?.toLowerCase() ===
              storedUser.email.toLowerCase())),
    );
    if (approved.length === 0) return null;
    const ready = approved[0];
    const targetUrl =
      ready.sourcePage === "RA My Uploads"
        ? "/ra/uploads"
        : ready.sourcePage === "RA Approval Status"
          ? "/ra/status"
          : ready.sourcePage === "RA Reports"
            ? "/ra/reports"
            : ready.sourcePage === "BDE My Leads"
              ? "/bde/leads"
              : ready.sourcePage === "BDE Follow-ups"
                ? "/bde/follow-ups"
                : "/reports";
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50/80 px-4 py-3 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Download className="size-4" />
          </div>
          <div>
            <div className="font-bold text-emerald-950">
              One-Time Download Approved ({ready.sourcePage})
            </div>
            <div className="text-emerald-800">
              Master Admin approved your export of {ready.recordCount} leads. Go
              to {ready.sourcePage} to download once.
            </div>
          </div>
        </div>
        <Button
          asChild
          size="xs"
          className="gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          <Link to={targetUrl}>
            Go to {ready.sourcePage} <ArrowRight className="size-3" />
          </Link>
        </Button>
      </div>
    );
  }

  return null;
}

function RequestBadge({ status }) {
  if (status === "approved") {
    return (
      <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100 text-[10px]">
        Approved · Ready (1-Time)
      </Badge>
    );
  }
  if (status === "rejected") {
    return (
      <Badge className="bg-red-100 text-red-800 border-red-200 hover:bg-red-100 text-[10px]">
        Rejected
      </Badge>
    );
  }
  if (status === "consumed") {
    return (
      <Badge variant="outline" className="text-[10px] text-muted-foreground">
        Downloaded (Used)
      </Badge>
    );
  }
  return (
    <Badge className="bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-100 text-[10px]">
      Pending Master Approval
    </Badge>
  );
}
