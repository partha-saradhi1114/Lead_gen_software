import { useCallback, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  Lock,
  RefreshCw,
  Send,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useLeadGen } from "@/lib/leadgen/store";
import {
  getStoredUser,
  isSupportAdmin,
  normalizeUserRole,
} from "@/lib/leadgen/roles";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

/**
 * Reusable hook enforcing Master Admin one-time download approval for Support Admins, BDEs, and Research Analysts.
 * Master Admin exports directly without friction.
 */
export function useExportPermission(sourcePage, options = {}) {
  const { state, dispatch } = useLeadGen();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [pendingContext, setPendingContext] = useState({
    recordCount: 0,
    filterSummary: "",
  });
  const exportCallbackRef = useRef(null);

  const storedUser = getStoredUser();
  const normRole = normalizeUserRole(storedUser);
  const supportAdmin = isSupportAdmin(storedUser);
  const isBde = normRole === "bde" || Boolean(options.forceBdeGate);
  const isRa = Boolean(options.forceRaGate) && !supportAdmin && !isBde;

  const userName =
    options.requesterName ||
    storedUser.name ||
    (isBde ? "BDE" : isRa ? "Research Analyst" : "Support Admin");
  const userEmail = (storedUser.email || "").toLowerCase();
  const matchedTeamMember = (state?.team || []).find(
    (m) =>
      (userEmail && m?.email?.toLowerCase() === userEmail) ||
      (storedUser?.name &&
        m?.name?.toLowerCase() === storedUser.name.toLowerCase()),
  );
  const directDownloadEnabled =
    (supportAdmin || isBde || isRa) &&
    Boolean(matchedTeamMember?.allowDownload ?? storedUser?.allowDownload);
  const requiresApproval =
    (supportAdmin || isBde || isRa) && !directDownloadEnabled;
  const requesterRole =
    isBde && !supportAdmin
      ? "bde"
      : isRa && !supportAdmin
        ? "ra"
        : "support_admin";
  const requesterRoleLabel =
    requesterRole === "bde"
      ? "BDE"
      : requesterRole === "ra"
        ? "Research Analyst"
        : "Support Admin";

  const myRequests = useMemo(() => {
    const all = state?.downloadRequests || [];
    return all.filter((r) => {
      if (userEmail && r.requestedByEmail) {
        return r.requestedByEmail.toLowerCase() === userEmail;
      }
      return (r.requestedBy || "").toLowerCase() === userName.toLowerCase();
    });
  }, [state?.downloadRequests, userEmail, userName]);

  const pageRequests = useMemo(
    () => myRequests.filter((r) => r.sourcePage === sourcePage),
    [myRequests, sourcePage],
  );

  const approvedRequest = useMemo(
    () => pageRequests.find((r) => r.status === "approved") || null,
    [pageRequests],
  );

  const pendingRequest = useMemo(
    () => pageRequests.find((r) => r.status === "pending") || null,
    [pageRequests],
  );

  const refreshRequests = useCallback(async () => {
    setRefreshing(true);
    try {
      const list = await api.getDownloadRequests();
      if (Array.isArray(list)) {
        dispatch({ type: "hydrate", state: { downloadRequests: list } });
      }
    } catch {
      // Local state fallback already persisted
    } finally {
      setRefreshing(false);
    }
  }, [dispatch]);

  const executeWithConsume = useCallback(
    async (reqToConsume, onApprovedExport) => {
      await onApprovedExport();
      dispatch({ type: "consumeDownload", requestId: reqToConsume.id });
      toast.info("One-time download permission used", {
        description:
          "Your next export will require a fresh approval from Master Admin.",
      });
    },
    [dispatch],
  );

  const guardExport = useCallback(
    async ({ recordCount = 0, filterSummary = "", onApprovedExport }) => {
      if (!requiresApproval) {
        await onApprovedExport();
        return true;
      }

      if (approvedRequest) {
        await executeWithConsume(approvedRequest, onApprovedExport);
        return true;
      }

      exportCallbackRef.current = onApprovedExport;
      setPendingContext({ recordCount, filterSummary });
      setOpen(true);
      return false;
    },
    [requiresApproval, approvedRequest, executeWithConsume],
  );

  const submitRequest = () => {
    if (!reason.trim()) {
      toast.error("Please enter a reason for downloading these leads");
      return;
    }
    dispatch({
      type: "requestDownload",
      request: {
        requestedBy: userName,
        requestedByEmail: userEmail,
        requestedByRole: requesterRole,
        sourcePage,
        recordCount: pendingContext.recordCount,
        filterSummary: pendingContext.filterSummary,
        reason: reason.trim(),
      },
    });
    setReason("");
    toast.success("Download permission request sent to Master Admin");
  };

  const downloadNowFromDialog = async () => {
    if (!approvedRequest || !exportCallbackRef.current) return;
    setOpen(false);
    await executeWithConsume(approvedRequest, exportCallbackRef.current);
  };

  return {
    isSupportAdmin: supportAdmin,
    requiresApproval,
    approvedRequest,
    pendingRequest,
    myRequests,
    guardExport,
    dialogProps: {
      open,
      onOpenChange: setOpen,
      sourcePage,
      requesterRoleLabel,
      recordCount: pendingContext.recordCount,
      filterSummary: pendingContext.filterSummary,
      reason,
      setReason,
      approvedRequest,
      pendingRequest,
      recentRequests: pageRequests.slice(0, 3),
      refreshing,
      onRefresh: refreshRequests,
      onSubmitRequest: submitRequest,
      onDownloadNow: downloadNowFromDialog,
    },
  };
}

export function ExportApprovalDialog({
  open,
  onOpenChange,
  sourcePage,
  requesterRoleLabel = "Support Admin",
  recordCount,
  filterSummary,
  reason,
  setReason,
  approvedRequest,
  pendingRequest,
  recentRequests = [],
  refreshing,
  onRefresh,
  onSubmitRequest,
  onDownloadNow,
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="size-4 text-amber-600" />
            Master Admin Download Permission
          </DialogTitle>
          <DialogDescription>
            {requesterRoleLabel}s must request one-time approval from the Master
            Admin before every lead export.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Source Screen</span>
              <span className="font-semibold text-foreground">{sourcePage}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Leads to Export</span>
              <span className="font-semibold text-foreground">
                {recordCount} records
              </span>
            </div>
            {filterSummary && (
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground shrink-0">Filters</span>
                <span className="truncate font-medium text-foreground">
                  {filterSummary}
                </span>
              </div>
            )}
          </div>

          {approvedRequest ? (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50/80 p-3.5 text-xs space-y-2">
              <div className="flex items-center gap-2 font-semibold text-emerald-800">
                <CheckCircle2 className="size-4 text-emerald-600" />
                One-Time Download Approved by {approvedRequest.reviewedBy || "Master Admin"}
              </div>
              <p className="text-emerald-700">
                Your download request is approved for a single export. Clicking
                download below will generate the Excel file and consume this
                permission.
              </p>
            </div>
          ) : pendingRequest ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50/80 p-3.5 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold text-amber-900">
                  <Clock className="size-4 text-amber-600" />
                  Awaiting Master Admin Approval
                </span>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={onRefresh}
                  disabled={refreshing}
                  className="h-7 gap-1 text-[11px]"
                >
                  <RefreshCw
                    className={`size-3 ${refreshing ? "animate-spin" : ""}`}
                  />
                  Check Status
                </Button>
              </div>
              <p className="text-amber-800">
                Reason: &ldquo;{pendingRequest.reason}&rdquo; · Submitted on{" "}
                {pendingRequest.requestedOn}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="export-reason">
                Reason for Export <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="export-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Preparing weekly client review sheet for Healthcare vertical"
                rows={3}
              />
            </div>
          )}

          {recentRequests.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Recent Requests for {sourcePage}
              </div>
              <div className="space-y-1.5 max-h-32 overflow-auto">
                {recentRequests.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-medium text-foreground">
                        {r.reason}
                      </span>
                      <span className="ml-1.5 text-muted-foreground">
                        ({r.recordCount} leads)
                      </span>
                    </div>
                    <StatusPill status={r.status} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {approvedRequest ? (
            <Button
              onClick={onDownloadNow}
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <Download className="size-4" />
              Download Approved File (1-Time)
            </Button>
          ) : !pendingRequest ? (
            <Button onClick={onSubmitRequest} className="gap-1.5">
              <Send className="size-4" />
              Send Request to Master Admin
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function StatusPill({ status }) {
  if (status === "approved") {
    return (
      <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-100 text-[10px]">
        <CheckCircle2 className="mr-1 size-3" /> Approved
      </Badge>
    );
  }
  if (status === "rejected") {
    return (
      <Badge className="bg-red-100 text-red-800 border-red-200 hover:bg-red-100 text-[10px]">
        <XCircle className="mr-1 size-3" /> Rejected
      </Badge>
    );
  }
  if (status === "consumed") {
    return (
      <Badge variant="outline" className="text-[10px] text-muted-foreground">
        Used (1-Time)
      </Badge>
    );
  }
  return (
    <Badge className="bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-100 text-[10px]">
      <ShieldAlert className="mr-1 size-3" /> Pending
    </Badge>
  );
}

/**
 * Shared download/request-permission action button for BDE, RA, and Admin views.
 */
export function DownloadLeadsButton({
  requiresApproval,
  approvedRequest,
  pendingRequest,
  exporting = false,
  disabled = false,
  onClick,
  directLabel = "Download Leads",
  requestLabel = "Request Lead Download",
  size = "sm",
  variant = "outline",
  className = "",
}) {
  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      disabled={exporting || disabled}
      onClick={onClick}
      className={`gap-1.5 ${
        requiresApproval && !approvedRequest
          ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
          : requiresApproval && approvedRequest
            ? "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
            : ""
      } ${className}`.trim()}
    >
      {requiresApproval && !approvedRequest ? (
        <Lock className="size-3.5" />
      ) : (
        <Download className="size-3.5" />
      )}
      {exporting
        ? "Exporting..."
        : requiresApproval
          ? approvedRequest
            ? "Download Approved (.xlsx · 1-Time)"
            : pendingRequest
              ? "Awaiting Master Approval..."
              : requestLabel
          : directLabel}
    </Button>
  );
}
