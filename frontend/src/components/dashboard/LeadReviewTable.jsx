import { Fragment, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Eye,
  Filter,
  Pencil,
  Search,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Pager } from "@/components/common/Pager";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLeadGen } from "@/lib/leadgen/store";
import { api } from "@/lib/api";
import {
  LEAD_CATEGORIES,
  LEAD_SOURCES,
  fmt,
  formatDate,
} from "@/lib/leadgen/data";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./RaPerformanceCard";
import { RejectLeadDialog } from "./RejectLeadDialog";
import { CompanyName } from "@/components/common/CompanyName";
import { isCompanyCountryDisabledCategory } from "@/lib/leadgen/validation";

const TABS = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

const SOURCE_TONE = {
  Web: "bg-tint-blue text-tint-blue-foreground",
  Event: "bg-tint-violet text-tint-violet-foreground",
  Referral: "bg-tint-green text-tint-green-foreground",
  LinkedIn: "bg-tint-cyan text-tint-cyan-foreground",
  "Cold Call": "bg-tint-amber text-tint-amber-foreground",
  "Manual Entry": "bg-tint-cyan text-tint-cyan-foreground",
};

const GENERIC_UPLOADER_LABELS = new Set([
  "research analyst",
  "ra",
  "researcher",
  "unknown",
]);

export function getResearcherDisplayName(lead) {
  const candidates = [lead?.uploaderName, lead?.uploadedBy, lead?.researcher];
  for (const raw of candidates) {
    if (!raw || typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (/^[0-9a-fA-F]{24}$/.test(trimmed) || trimmed.length > 20) continue;
    if (GENERIC_UPLOADER_LABELS.has(trimmed.toLowerCase())) continue;
    return trimmed;
  }
  return "Research Analyst";
}

function getCurrentApproverName() {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      if (user?.name) return user.name;
    }
  } catch {
    // ignore storage errors
  }
  return "Sriram";
}

function hasTimeComponent(rawTimestamp) {
  return (
    Boolean(rawTimestamp) &&
    typeof rawTimestamp === "string" &&
    (rawTimestamp.includes("T") || rawTimestamp.includes(":"))
  );
}

function formatReviewTime(rawTimestamp) {
  if (hasTimeComponent(rawTimestamp)) {
    const parsed = new Date(rawTimestamp);
    if (!isNaN(parsed.getTime())) {
      return parsed.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    }
  }
  return "—";
}

function getApprovalMeta(lead) {
  const approverName = lead?.approvedBy || "Sriram";
  const rawTimestamp = lead?.approvedAt || lead?.reviewedOn || lead?.updatedAt || lead?.uploadedOn;
  let approvedDate = rawTimestamp ? formatDate(rawTimestamp) : "—";

  if (rawTimestamp) {
    const parsed = new Date(rawTimestamp);
    if (!isNaN(parsed.getTime())) {
      approvedDate = parsed.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    }
  }

  const timeSource =
    lead?.approvedAt ||
    (hasTimeComponent(lead?.reviewedOn) ? lead.reviewedOn : lead?.updatedAt);
  const approvedTime = formatReviewTime(timeSource);
  return { approverName, approvedDate, approvedTime };
}

function getRejectionMeta(lead) {
  const rejectedBy = lead?.rejectedBy || "Sriram";
  const timeSource =
    lead?.rejectedAt ||
    (hasTimeComponent(lead?.reviewedOn) ? lead.reviewedOn : lead?.updatedAt);
  const rejectedTime = formatReviewTime(timeSource);
  return { rejectedBy, rejectedTime };
}

function PendingActionMenu({
  lead,
  hasAdditional = false,
  onApprove,
  onReject,
  triggerClassName = "h-7 gap-1 px-2.5 text-[11px]",
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="xs"
          variant="outline"
          className={triggerClassName}
          aria-label="Action"
          title={
            hasAdditional
              ? `Review ${lead.allLeadIds.length} leads for ${lead.company}`
              : "Review lead"
          }
        >
          Action <ChevronDown className="size-3" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-40 p-1.5 space-y-1">
        <Button
          type="button"
          size="xs"
          variant="success-soft"
          className="w-full justify-start"
          aria-label="Approve"
          onClick={() => {
            setOpen(false);
            onApprove();
          }}
        >
          <Check />
          {hasAdditional ? `Approve (${lead.allLeadIds.length})` : "Approve"}
        </Button>
        <Button
          type="button"
          size="xs"
          variant="danger-soft"
          className="w-full justify-start"
          aria-label="Reject"
          onClick={() => {
            setOpen(false);
            onReject();
          }}
        >
          <X />
          Reject
        </Button>
      </PopoverContent>
    </Popover>
  );
}

function StatusEditMenu({ status, onMoveToPending, onApprove, onReject }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          className="size-6 text-muted-foreground hover:text-foreground"
          aria-label="Change status"
          title="Change status"
        >
          <Pencil className="size-3" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-36 p-1.5 space-y-1">
        {status !== "approved" && (
          <Button
            type="button"
            size="xs"
            variant="success-soft"
            className="w-full justify-start"
            onClick={() => {
              setOpen(false);
              onApprove();
            }}
          >
            <Check />
            Approved
          </Button>
        )}
        {status !== "rejected" && (
          <Button
            type="button"
            size="xs"
            variant="danger-soft"
            className="w-full justify-start"
            onClick={() => {
              setOpen(false);
              onReject();
            }}
          >
            <X />
            Rejected
          </Button>
        )}
        {status !== "pending" && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            className="w-full justify-start"
            onClick={() => {
              setOpen(false);
              onMoveToPending();
            }}
          >
            <ClipboardList className="size-3.5" />
            Pending
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}

function UploadedViewCell({ lead }) {
  const { approverName, approvedDate, approvedTime } = getApprovalMeta(lead);
  const { rejectedBy, rejectedTime } = getRejectionMeta(lead);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="xs"
          variant="outline"
          className="h-7 gap-1 px-2 text-[11px]"
        >
          <Eye className="size-3.5" /> View
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60 p-3 text-xs space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Uploaded Date</span>
          <span className="font-medium text-foreground">
            {formatDate(lead.uploadedOn)}
          </span>
        </div>
        {lead.status === "approved" && (
          <>
            <div className="border-t border-border/60 pt-1.5 flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Approved By</span>
              <span className="font-semibold text-foreground">
                {approverName}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Approved Date</span>
              <span className="font-medium text-foreground">
                {approvedDate}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Approved Time</span>
              <span className="font-medium text-foreground">
                {approvedTime}
              </span>
            </div>
          </>
        )}
        {lead.status === "rejected" && (
          <>
            <div className="border-t border-border/60 pt-1.5 flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Rejected By</span>
              <span className="font-semibold text-foreground">
                {rejectedBy}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Rejected Time</span>
              <span className="font-medium text-foreground">
                {rejectedTime}
              </span>
            </div>
          </>
        )}
        {lead.status === "pending" && (
          <div className="border-t border-border/60 pt-1.5 flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Status</span>
            <span className="font-medium text-amber-600">Pending Review</span>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function LeadReviewTable({ pageSize = 6, className }) {
  const { state, dispatch, kpis } = useLeadGen();
  const [searchParams] = useSearchParams();
  const urlTab = searchParams.get("tab");
  const [tab, setTab] = useState(() =>
    urlTab && TABS.some((t) => t.key === urlTab) ? urlTab : "pending",
  );
  useEffect(() => {
    if (urlTab && TABS.some((t) => t.key === urlTab)) {
      setTab(urlTab);
    }
  }, [urlTab]);
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("all");
  const [category, setCategory] = useState("all");
  const [uploader, setUploader] = useState("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(new Set());
  const [expanded, setExpanded] = useState(new Set());
  const [rejectTarget, setRejectTarget] = useState(null);
  const [bulkApprove, setBulkApprove] = useState(false);
  const [statusConfirm, setStatusConfirm] = useState(null);
  const [detail, setDetail] = useState(null);

  const counts = {
    pending: kpis.pending,
    approved: kpis.approved,
    rejected: kpis.rejected,
  };

  const researcherOptions = useMemo(() => {
    const names = new Set();
    for (const m of state.team || []) {
      if (m?.role === "Research Analyst" && m?.name?.trim()) {
        names.add(m.name.trim());
      }
    }
    for (const l of state.leads || []) {
      const name = getResearcherDisplayName(l);
      if (name && !GENERIC_UPLOADER_LABELS.has(name.toLowerCase())) {
        names.add(name);
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [state.team, state.leads]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.leads.filter(
      (l) =>
        l.status === tab &&
        (source === "all" || l.source === source) &&
        (category === "all" ||
          (l.category || "Students / Education") === category) &&
        (uploader === "all" || getResearcherDisplayName(l) === uploader) &&
        (!q ||
          (l.company || "").toLowerCase().includes(q) ||
          (l.contact || "").toLowerCase().includes(q) ||
          (l.email || "").toLowerCase().includes(q) ||
          (l.phone || "").replace(/\s/g, "").includes(q.replace(/\s/g, ""))),
    );
  }, [state.leads, tab, query, source, category, uploader]);

  // Group multiple leads belonging to the same company (keep empty-company individual leads separate)
  const groupedLeads = useMemo(() => {
    const map = new Map();
    for (const lead of filtered) {
      const rawCompany = (lead.company || "").trim();
      const compKey = rawCompany
        ? rawCompany.toLowerCase()
        : `__individual_${lead.id}`;
      if (!map.has(compKey)) {
        map.set(compKey, {
          ...lead,
          additionalLeads: [],
          allLeadIds: [lead.id],
        });
      } else {
        const primary = map.get(compKey);
        primary.additionalLeads.push(lead);
        primary.allLeadIds.push(lead.id);
      }
    }
    return Array.from(map.values());
  }, [filtered]);

  const pages = Math.max(1, Math.ceil(groupedLeads.length / pageSize));
  const current = Math.min(page, pages);
  const rows = groupedLeads.slice((current - 1) * pageSize, current * pageSize);

  useEffect(() => {
    setPage(1);
    setSelected(new Set());
    setExpanded(new Set());
  }, [tab, query, source, uploader, category]);

  const pendingRows = rows.filter((r) => r.status === "pending");
  const allPendingIdsOnPage = pendingRows.flatMap((r) => r.allLeadIds);
  const allOnPage =
    allPendingIdsOnPage.length > 0 &&
    allPendingIdsOnPage.every((id) => selected.has(id));
  const someOnPage = allPendingIdsOnPage.some((id) => selected.has(id));

  const activeFilters =
    (source !== "all" ? 1 : 0) +
    (category !== "all" ? 1 : 0) +
    (uploader !== "all" ? 1 : 0);

  const toggleGroup = (row) =>
    setSelected((s) => {
      const n = new Set(s);
      const isAllSelected = row.allLeadIds.every((id) => n.has(id));
      if (isAllSelected) {
        row.allLeadIds.forEach((id) => n.delete(id));
      } else {
        row.allLeadIds.forEach((id) => n.add(id));
      }
      return n;
    });

  const toggleSingle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const toggleAll = () =>
    setSelected((s) => {
      const n = new Set(s);
      if (allOnPage) {
        allPendingIdsOnPage.forEach((id) => n.delete(id));
      } else {
        allPendingIdsOnPage.forEach((id) => n.add(id));
      }
      return n;
    });

  const toggleExpand = (id) =>
    setExpanded((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const approve = (ids) => {
    const approvedBy = getCurrentApproverName();
    const approvedAt = new Date().toISOString();
    dispatch({ type: "approve", ids, approvedBy, approvedAt });
    api
      .approveLeads(ids, approvedBy)
      .catch((err) =>
        console.warn("[API] approveLeads sync failed:", err.message),
      );
    setSelected((s) => {
      const n = new Set(s);
      ids.forEach((id) => n.delete(id));
      return n;
    });
    toast.success(
      ids.length > 1 ? `${ids.length} leads approved` : "Lead approved",
      {
        description:
          ids.length === 1
            ? state.leads.find((l) => l.id === ids[0])?.company
            : "Moved to the Approved list.",
      },
    );
  };

  const changeStatus = (ids, nextStatus, reason) => {
    const reviewedBy = getCurrentApproverName();
    const reviewedAt = new Date().toISOString();
    dispatch({
      type: "changeReviewStatus",
      ids,
      status: nextStatus,
      reason,
      reviewedBy,
      reviewedAt,
    });
    if (nextStatus === "approved") {
      api
        .approveLeads(ids, reviewedBy)
        .catch((err) =>
          console.warn("[API] approveLeads sync failed:", err.message),
        );
    } else if (nextStatus === "rejected" && reason) {
      api
        .rejectLeads(ids, reason, reviewedBy)
        .catch((err) =>
          console.warn("[API] rejectLeads sync failed:", err.message),
        );
    }
    const label =
      nextStatus === "approved"
        ? "Approved"
        : nextStatus === "rejected"
          ? "Rejected"
          : "Pending";
    toast.success(
      ids.length > 1
        ? `${ids.length} leads moved to ${label}`
        : `Lead moved to ${label}`,
      {
        description:
          nextStatus === "rejected" && reason
            ? reason
            : `Updated status to ${label}.`,
      },
    );
  };

  const reject = (leads, reason) => {
    const ids = leads.map((l) => l.id);
    const allPending = leads.every((l) => l.status === "pending");
    if (!allPending) {
      changeStatus(ids, "rejected", reason);
      setRejectTarget(null);
      return;
    }
    const rejectedBy = getCurrentApproverName();
    const rejectedAt = new Date().toISOString();
    dispatch({ type: "reject", ids, reason, rejectedBy, rejectedAt });
    api
      .rejectLeads(ids, reason, rejectedBy)
      .catch((err) =>
        console.warn("[API] rejectLeads sync failed:", err.message),
      );
    setSelected((s) => {
      const n = new Set(s);
      ids.forEach((id) => n.delete(id));
      return n;
    });
    setRejectTarget(null);
    toast.error(
      leads.length > 1 ? `${leads.length} leads rejected` : "Lead rejected",
      {
        description: reason,
      },
    );
  };

  const selectedLeads = state.leads.filter((l) => selected.has(l.id));

  return (
    <Panel className={className}>
      <PanelHeader
        title={`Latest Leads for Review (${fmt(kpis.pending)})`}
        subtitle="Verify researcher uploads before they reach BDEs"
        icon={
          <div className="flex size-8 items-center justify-center rounded-lg bg-tint-amber text-tint-amber-foreground">
            <ClipboardList className="size-4" />
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2 border-b px-4 pb-2.5">
        <div className="flex rounded-lg bg-muted p-0.5">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                tab === t.key
                  ? "bg-card text-foreground shadow-card"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}{" "}
              <span className="num ml-0.5 text-muted-foreground">
                ({fmt(counts[t.key])})
              </span>
            </button>
          ))}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search company, contact, email…"
              className="h-8 w-56 pl-8 text-xs"
            />
          </div>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 text-xs">
                <Filter /> Filters
                {activeFilters > 0 && (
                  <span className="num rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">
                    {activeFilters}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 space-y-3">
              <div className="space-y-1">
                <div className="text-xs font-medium">Source</div>
                <Select value={source} onValueChange={setSource}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All sources</SelectItem>
                    {LEAD_SOURCES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <div className="text-xs font-medium">Category / Vertical</div>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All categories</SelectItem>
                    {LEAD_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <div className="text-xs font-medium">Uploaded by</div>
                <Select value={uploader} onValueChange={setUploader}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All researchers</SelectItem>
                    {researcherOptions.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="w-full text-xs"
                disabled={activeFilters === 0}
                onClick={() => {
                  setSource("all");
                  setCategory("all");
                  setUploader("all");
                }}
              >
                Clear filters
              </Button>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {tab === "pending" && selected.size > 0 && (
        <div className="flex items-center gap-2 border-b bg-primary-soft px-4 py-2 text-xs">
          <span className="num font-semibold text-primary">
            {selected.size} selected
          </span>
          <button
            className="text-muted-foreground hover:underline"
            onClick={() => setSelected(new Set())}
          >
            Clear
          </button>
          <div className="ml-auto flex gap-2">
            <Button
              size="xs"
              variant="success"
              onClick={() => setBulkApprove(true)}
            >
              <Check /> Bulk Approve
            </Button>
            <Button
              size="xs"
              variant="destructive"
              onClick={() => setRejectTarget(selectedLeads)}
            >
              <X /> Bulk Reject
            </Button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="bg-muted/70 text-[11px] uppercase tracking-wide text-muted-foreground">
              {tab === "pending" && (
                <th className="w-10 py-2 pl-4 pr-1 text-left">
                  <Checkbox
                    aria-label="Select all on this page"
                    disabled={pendingRows.length === 0}
                    checked={
                      allOnPage ? true : someOnPage ? "indeterminate" : false
                    }
                    onCheckedChange={toggleAll}
                  />
                </th>
              )}
              <th
                className={cn(
                  "whitespace-nowrap py-2 text-left font-semibold normal-case",
                  tab === "pending" ? "px-2" : "pl-4 pr-2",
                )}
              >
                S.No
              </th>
              <th className="whitespace-nowrap px-2 py-2 text-left font-semibold">
                Company / Entity
              </th>
              <th className="whitespace-nowrap px-2 py-2 text-left font-semibold">
                Contact Person
              </th>
              <th className="whitespace-nowrap px-2 py-2 text-left font-semibold">
                Phone
              </th>
              <th className="whitespace-nowrap px-2 py-2 text-left font-semibold">
                Email
              </th>
              <th className="whitespace-nowrap px-2 py-2 text-left font-semibold">
                Category
              </th>
              <th className="whitespace-nowrap px-2 py-2 text-left font-semibold">
                Source
              </th>
              <th className="whitespace-nowrap px-2 py-2 text-left font-semibold">
                Uploaded By
              </th>
              {tab !== "pending" && (
                <th className="whitespace-nowrap px-2 py-2 text-left font-semibold">
                  Uploaded
                </th>
              )}
              <th className="sticky right-0 bg-muted py-2 pl-3 pr-4 text-right font-semibold shadow-[-8px_0_12px_-10px_var(--color-foreground)]">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l, i) => {
              const hasAdditional = l.additionalLeads?.length > 0;
              const isExpanded = expanded.has(l.id);
              const isRowChecked = l.allLeadIds.every((id) => selected.has(id));
              const isRowIndeterminate =
                !isRowChecked && l.allLeadIds.some((id) => selected.has(id));

              return (
                <Fragment key={l.id}>
                  <tr
                    className={cn(
                      "border-b border-border/70 transition-colors hover:bg-muted/40",
                      (isRowChecked || isRowIndeterminate) && "bg-primary-soft/60",
                    )}
                  >
                    {tab === "pending" && (
                      <td className="py-2 pl-4 pr-1">
                        <Checkbox
                          aria-label={`Select ${l.company || l.contact || "lead"}`}
                          disabled={l.status !== "pending"}
                          checked={
                            isRowChecked
                              ? true
                              : isRowIndeterminate
                                ? "indeterminate"
                                : false
                          }
                          onCheckedChange={() => toggleGroup(l)}
                        />
                      </td>
                    )}
                    <td
                      className={cn(
                        "num py-2 text-muted-foreground",
                        tab === "pending" ? "px-2" : "pl-4 pr-2",
                      )}
                    >
                      {(current - 1) * pageSize + i + 1}
                    </td>
                    <td className="max-w-48 px-2 py-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {hasAdditional && (
                          <button
                            type="button"
                            onClick={() => toggleExpand(l.id)}
                            className="size-5 inline-flex items-center justify-center rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                            title={isExpanded ? "Collapse additional leads" : "Expand additional leads"}
                          >
                            {isExpanded ? (
                              <ChevronDown className="size-3.5 text-primary" />
                            ) : (
                              <ChevronRight className="size-3.5" />
                            )}
                          </button>
                        )}
                        <button
                          className="font-semibold text-left truncate hover:text-primary hover:underline cursor-pointer"
                          onClick={() => setDetail(l)}
                        >
                          <CompanyName lead={l} />
                        </button>
                        {hasAdditional && (
                          <button
                            type="button"
                            onClick={() => toggleExpand(l.id)}
                            className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400 border border-amber-500/30 transition-colors cursor-pointer"
                            title="Click to view additional leads for this company"
                          >
                            +{l.additionalLeads.length} Additional Lead{l.additionalLeads.length > 1 ? "s" : ""}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-2 py-2">{l.contact}</td>
                    <td className="num whitespace-nowrap px-2 py-2 text-muted-foreground">
                      {l.phone}
                    </td>
                    <td className="max-w-40 truncate px-2 py-2 text-muted-foreground">
                      {l.email}
                    </td>
                    <td className="px-2 py-2">
                      <span className="whitespace-nowrap rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-foreground">
                        {l.category || "Students / Education"}
                      </span>
                    </td>
                    <td className="px-2 py-2">
                      <span
                        className={cn(
                          "whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold",
                          SOURCE_TONE[l.source],
                        )}
                      >
                        {l.source}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-2">
                      {getResearcherDisplayName(l)}
                    </td>
                    {tab !== "pending" && (
                      <td className="num whitespace-nowrap px-2 py-2 text-muted-foreground">
                        <UploadedViewCell lead={l} />
                      </td>
                    )}
                    <td className="sticky right-0 bg-card py-2 pl-3 pr-4 text-right shadow-[-8px_0_12px_-10px_var(--color-foreground)]">
                      {l.status === "pending" ? (
                        <div className="flex justify-end">
                          <PendingActionMenu
                            lead={l}
                            hasAdditional={hasAdditional}
                            onApprove={() =>
                              setStatusConfirm({
                                action: "approved",
                                ids: l.allLeadIds,
                                fromPending: true,
                              })
                            }
                            onReject={() =>
                              setStatusConfirm({
                                action: "rejected",
                                leads: [l, ...(l.additionalLeads || [])],
                              })
                            }
                          />
                        </div>
                      ) : (
                        <div className="flex flex-col items-end gap-0.5">
                          <div className="flex items-center justify-end gap-1">
                            <StatusBadge status={l.status} />
                            <StatusEditMenu
                              status={l.status}
                              onApprove={() =>
                                setStatusConfirm({
                                  action: "approved",
                                  ids: l.allLeadIds,
                                  fromPending: false,
                                })
                              }
                              onReject={() =>
                                setStatusConfirm({
                                  action: "rejected",
                                  leads: [l, ...(l.additionalLeads || [])],
                                })
                              }
                              onMoveToPending={() =>
                                setStatusConfirm({
                                  action: "pending",
                                  ids: l.allLeadIds,
                                })
                              }
                            />
                          </div>
                          {l.rejectionReason && (
                            <span
                              className="max-w-40 truncate text-[11px] text-muted-foreground"
                              title={l.rejectionReason}
                            >
                              {l.rejectionReason}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>

                  {/* Expandable sub-table for additional leads under this company */}
                  {hasAdditional && isExpanded && (
                    <tr className="border-b border-border/80 bg-muted/20">
                      <td colSpan={10} className="py-2.5 px-3 pl-8 sm:pl-12">
                        <div className="rounded-lg border border-amber-500/20 bg-card/90 p-3 shadow-xs">
                          <div className="flex items-center justify-between pb-2 mb-2 border-b border-border/50">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-foreground">
                                Additional Leads for <span className="text-primary">{l.company}</span>
                              </span>
                              <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                                {l.additionalLeads.length} additional contact{l.additionalLeads.length > 1 ? "s" : ""}
                              </span>
                            </div>
                            {tab === "pending" && (
                              <div className="flex items-center gap-1.5">
                                <Button
                                  size="xs"
                                  variant="success-soft"
                                  className="h-6 text-[11px] px-2"
                                  onClick={() => approve(l.additionalLeads.map((a) => a.id))}
                                >
                                  <Check className="size-3 mr-1" /> Approve All Additional
                                </Button>
                              </div>
                            )}
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="text-[10px] uppercase text-muted-foreground bg-muted/40">
                                  <th className="py-1 px-2 text-left w-6">#</th>
                                  <th className="py-1 px-2 text-left">Contact Person</th>
                                  <th className="py-1 px-2 text-left">Phone</th>
                                  <th className="py-1 px-2 text-left">Email</th>
                                  <th className="py-1 px-2 text-left">Category</th>
                                  <th className="py-1 px-2 text-left">Source</th>
                                  <th className="py-1 px-2 text-left">Uploaded By</th>
                                  {tab !== "pending" && (
                                    <th className="py-1 px-2 text-left">Uploaded</th>
                                  )}
                                  <th className="py-1 px-2 text-right">Action</th>
                                </tr>
                              </thead>
                              <tbody>
                                {l.additionalLeads.map((extra, idx) => (
                                  <tr
                                    key={extra.id}
                                    className={cn(
                                      "border-t border-border/40 hover:bg-muted/40 transition-colors",
                                      selected.has(extra.id) && "bg-primary-soft/50",
                                    )}
                                  >
                                    <td className="py-1.5 px-2 text-muted-foreground font-mono">
                                      {idx + 1}
                                    </td>
                                    <td className="py-1.5 px-2 font-medium">
                                      <button
                                        type="button"
                                        onClick={() => setDetail(extra)}
                                        className="hover:text-primary hover:underline cursor-pointer"
                                      >
                                        {extra.contact}
                                      </button>
                                    </td>
                                    <td className="py-1.5 px-2 font-mono text-muted-foreground">
                                      {extra.phone}
                                    </td>
                                    <td className="py-1.5 px-2 text-muted-foreground">
                                      {extra.email}
                                    </td>
                                    <td className="py-1.5 px-2">
                                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
                                        {extra.category || "Students / Education"}
                                      </span>
                                    </td>
                                    <td className="py-1.5 px-2">
                                      <span
                                        className={cn(
                                          "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                                          SOURCE_TONE[extra.source],
                                        )}
                                      >
                                        {extra.source}
                                      </span>
                                    </td>
                                    <td className="py-1.5 px-2">
                                      {getResearcherDisplayName(extra)}
                                    </td>
                                    {tab !== "pending" && (
                                      <td className="py-1.5 px-2 text-muted-foreground">
                                        <UploadedViewCell lead={extra} />
                                      </td>
                                    )}
                                    <td className="py-1.5 px-2 text-right">
                                      {extra.status === "pending" ? (
                                        <div className="flex justify-end">
                                          <PendingActionMenu
                                            lead={extra}
                                            onApprove={() =>
                                              setStatusConfirm({
                                                action: "approved",
                                                ids: [extra.id],
                                                fromPending: true,
                                              })
                                            }
                                            onReject={() =>
                                              setStatusConfirm({
                                                action: "rejected",
                                                leads: [extra],
                                              })
                                            }
                                            triggerClassName="h-6 gap-1 px-2 text-[10px]"
                                          />
                                        </div>
                                      ) : (
                                        <div className="flex items-center justify-end gap-1">
                                          <StatusBadge status={extra.status} />
                                          <StatusEditMenu
                                            status={extra.status}
                                            onApprove={() =>
                                              setStatusConfirm({
                                                action: "approved",
                                                ids: [extra.id],
                                                fromPending: false,
                                              })
                                            }
                                            onReject={() =>
                                              setStatusConfirm({
                                                action: "rejected",
                                                leads: [extra],
                                              })
                                            }
                                            onMoveToPending={() =>
                                              setStatusConfirm({
                                                action: "pending",
                                                ids: [extra.id],
                                              })
                                            }
                                          />
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={10}
                  className="px-4 py-10 text-center text-sm text-muted-foreground"
                >
                  No leads match your search or filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs text-muted-foreground">
        <span className="num">
          Showing {groupedLeads.length === 0 ? 0 : (current - 1) * pageSize + 1}–
          {Math.min(current * pageSize, groupedLeads.length)} of{" "}
          {fmt(groupedLeads.length)} companies
          {filtered.length > groupedLeads.length && (
            <span className="ml-1 text-muted-foreground/80">
              ({fmt(filtered.length)} total leads)
            </span>
          )}
        </span>
        <Pager current={current} pages={pages} onChange={setPage} />
      </div>

      <ConfirmDialog
        open={bulkApprove}
        onOpenChange={setBulkApprove}
        title={`Approve ${selected.size} leads?`}
        description="Approved leads become available for allocation to BDEs."
        confirmLabel="Approve leads"
        tone="success"
        onConfirm={() => approve([...selected])}
      />
      <ConfirmDialog
        open={!!statusConfirm}
        onOpenChange={(o) => !o && setStatusConfirm(null)}
        title={
          statusConfirm?.action === "approved"
            ? "Are you sure you want to approve this lead?"
            : statusConfirm?.action === "rejected"
              ? "Are you sure you want to reject this lead?"
              : "Are you sure you want to move this lead to Pending status?"
        }
        description={
          statusConfirm?.action === "approved"
            ? "Approved leads become available for allocation to BDEs."
            : statusConfirm?.action === "rejected"
              ? "Confirming will let you submit the rejection for this lead."
              : "This lead will be moved back to the Pending review queue."
        }
        confirmLabel="Confirm"
        tone={
          statusConfirm?.action === "approved"
            ? "success"
            : statusConfirm?.action === "rejected"
              ? "destructive"
              : "default"
        }
        onConfirm={() => {
          if (!statusConfirm) return;
          if (statusConfirm.action === "approved") {
            if (statusConfirm.fromPending) {
              approve(statusConfirm.ids);
            } else {
              changeStatus(statusConfirm.ids, "approved");
            }
          } else if (statusConfirm.action === "rejected") {
            setRejectTarget(statusConfirm.leads);
          } else if (statusConfirm.action === "pending") {
            changeStatus(statusConfirm.ids, "pending");
          }
          setStatusConfirm(null);
        }}
      />
      <RejectLeadDialog
        open={!!rejectTarget}
        onOpenChange={(o) => !o && setRejectTarget(null)}
        count={rejectTarget?.length ?? 0}
        companyName={
          rejectTarget?.length === 1
            ? (rejectTarget[0]?.company?.trim() || rejectTarget[0]?.contact)
            : undefined
        }
        onConfirm={(reason) => rejectTarget && reject(rejectTarget, reason)}
      />
      <LeadDetailDialog
        lead={
          detail
            ? (state.leads.find((l) => l.id === detail.id) ?? detail)
            : null
        }
        additionalLeads={
          detail
            ? (groupedLeads.find((g) => g.id === detail.id)?.additionalLeads ||
               ((detail.company || "").trim()
                 ? state.leads.filter(
                     (l) =>
                       (l.company || "").trim().toLowerCase() ===
                         (detail.company || "").trim().toLowerCase() &&
                       l.id !== detail.id,
                   )
                 : []))
            : []
        }
        onClose={() => setDetail(null)}
        onApprove={(l) =>
          setStatusConfirm({
            action: "approved",
            ids: [l.id],
            fromPending: l.status === "pending",
          })
        }
        onReject={(l) =>
          setStatusConfirm({
            action: "rejected",
            leads: [l],
          })
        }
      />
    </Panel>
  );
}

function LeadDetailDialog({ lead, additionalLeads = [], onClose, onApprove, onReject }) {
  const companyDisabled = isCompanyCountryDisabledCategory(lead?.category);
  const naPlaceholder = companyDisabled ? "N/A (Not required)" : "—";
  return (
    <Dialog open={!!lead} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        {lead && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {lead.company?.trim() || lead.contact || "Individual Lead"}{" "}
                <StatusBadge status={lead.status} />
              </DialogTitle>
              <DialogDescription>
                Lead #{lead.id} · uploaded by {getResearcherDisplayName(lead)}
              </DialogDescription>
            </DialogHeader>
            <dl className="grid grid-cols-[120px_1fr] gap-y-2 text-[13px]">
              {[
                ["Company / Entity", lead.company?.trim() || naPlaceholder],
                ["Category", lead.category],
                ["Contact Person", lead.contact],
                ["Phone Number", lead.phone],
                ["Business Email", lead.email || "—"],
                ["Country", lead.country?.trim() || (companyDisabled ? naPlaceholder : "India")],
                ["State / City", lead.stateCity || lead.location || naPlaceholder],
                ["Address", lead.companyAddress || naPlaceholder],
                ["Website", lead.website || "—"],
                ["LinkedIn", lead.linkedin || "—"],
                ["Description", lead.description || lead.notes || "—"],
                ["Source", lead.source || "Excel Upload"],
                ["Uploaded on", formatDate(lead.uploadedOn)],
                ...(lead.rejectionReason
                  ? [["Reason", lead.rejectionReason]]
                  : []),
              ].map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="font-medium break-words">{v}</dd>
                </div>
              ))}
            </dl>

            {additionalLeads.length > 0 && (
              <div className="mt-3 pt-3 border-t border-border/70 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Users className="size-3.5 text-primary" />
                    Additional Leads for {lead.company} ({additionalLeads.length})
                  </h4>
                </div>
                <div className="rounded-md border border-border/60 divide-y divide-border/40 text-xs">
                  {additionalLeads.map((extra) => (
                    <div key={extra.id} className="p-2 flex items-center justify-between gap-2 hover:bg-muted/30">
                      <div>
                        <div className="font-medium text-foreground">{extra.contact}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {extra.phone} · {extra.email || "No email"} · {extra.category}
                        </div>
                      </div>
                      <StatusBadge status={extra.status} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {lead.status === "pending" && (
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="danger-soft"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onReject(lead);
                  }}
                >
                  <X /> Reject
                </Button>
                <Button
                  variant="success"
                  size="sm"
                  onClick={() => {
                    onApprove(lead);
                    onClose();
                  }}
                >
                  <Check /> Approve
                </Button>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
