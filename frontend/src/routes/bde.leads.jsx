import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Eye, EyeOff, LockOpen, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { DataTable, EmptyState } from "@/components/common/DataTable";
import { CompanyName } from "@/components/common/CompanyName";
import {
  DownloadLeadsButton,
  ExportApprovalDialog,
  useExportPermission,
} from "@/components/common/ExportApprovalDialog";
import { SearchBox, Toolbar } from "@/components/common/Toolbar";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StageBadge, mask } from "@/components/bde/StageBadge";
import { SearchableStageSelect } from "@/components/bde/SearchableStageSelect";
import { UpdateLeadDialog } from "@/components/bde/UpdateLeadDialog";
import { useBdeData } from "@/components/bde/useBdeData";
import { useUnlock } from "@/components/bde/useUnlock";
import {
  UNLOCK_COST,
  isConnected,
  isInterested,
  normalizeStage,
} from "@/lib/leadgen/bde";
import { fmt, formatDate, markBdeLeadsSeen } from "@/lib/leadgen/data";
import { exportRows } from "@/lib/leadgen/excel";

const BDE_CATEGORY_OPTIONS = [
  "Student/Corporate training",
  "Health camp",
  "Health insurance",
  "Corporate firm",
  "Others",
];

function matchesSelectedCategory(leadCategory, selectedCategory) {
  if (!selectedCategory) return true;
  const raw = String(leadCategory || "").trim().toLowerCase();
  const sel = selectedCategory.toLowerCase();
  if (raw === sel) return true;
  if (sel === "health insurance" && raw === "health/insurance") return true;
  if (sel === "health camp" && raw === "healthcare & pharma") return true;
  if (sel === "student/corporate training" && raw === "students / education") return true;
  if (sel === "others") {
    return ![
      "student/corporate training",
      "students / education",
      "health camp",
      "healthcare & pharma",
      "health insurance",
      "health/insurance",
      "corporate firm",
    ].includes(raw);
  }
  return false;
}

export default function BdeLeads() {
  const data = useBdeData();
  const { rows, kpis, dispatch, bde } = data;
  const unlock = useUnlock(data);
  const [exporting, setExporting] = useState(false);
  const {
    requiresApproval,
    approvedRequest,
    pendingRequest,
    guardExport,
    dialogProps,
  } = useExportPermission("BDE My Leads", { forceBdeGate: true });

  useEffect(() => {
    if (bde) {
      markBdeLeadsSeen(
        bde,
        rows.map((r) => r.leadId),
      );
    }
  }, [bde, rows]);
  const [searchParams, setSearchParams] = useSearchParams();
  const filterParam = searchParams.get("filter") || "";
  const stageParam = searchParams.get("stage") || "";
  const categoryParam = searchParams.get("category") || "";
  const [q, setQ] = useState("");
  const [stage, setStage] = useState(() => stageParam || "all");
  const [category, setCategory] = useState(() => categoryParam || "");

  useEffect(() => {
    setStage(stageParam || "all");
  }, [stageParam]);

  useEffect(() => {
    setCategory(categoryParam || "");
  }, [categoryParam]);
  const [editId, setEditId] = useState(null);
  const [viewedOpenIds, setViewedOpenIds] = useState(() => new Set());
  const editing = rows.find((r) => r.leadId === editId) ?? null;

  const toggleViewed = (row) => {
    const leadId = row.leadId;
    setViewedOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(leadId)) {
        next.delete(leadId);
      } else {
        next.add(leadId);
      }
      return next;
    });
  };

  const isLeadViewedMode = (r) =>
    r.isViewed ||
    (bde?.toLowerCase() === "billa" && r.unlocked) ||
    (r.unlocked && !r.unlockedByMe);

  /** Extract who unlocked/viewed and their exact recorded unlock timestamp */
  const getViewerInfo = (r) => {
    const unlockHistoryList = Array.isArray(r.lead?.unlockHistory)
      ? r.lead.unlockHistory.filter((h) => h && (h.bdeName || h.unlockedAt))
      : [];
    const currentBdeLower = (bde || "").trim().toLowerCase();
    const otherHistory = unlockHistoryList.filter(
      (h) => h.bdeName && h.bdeName.trim().toLowerCase() !== currentBdeLower,
    );
    const matchedHistory =
      otherHistory.length > 0
        ? otherHistory[otherHistory.length - 1]
        : unlockHistoryList[unlockHistoryList.length - 1] || null;

    // Viewer name: from unlockHistory or lead.unlockedBy array
    const unlockers = Array.isArray(r.lead?.unlockedBy)
      ? r.lead.unlockedBy
          .map((u) => (typeof u === "object" ? u?.name || "" : String(u || "")))
          .filter(Boolean)
      : [];
    const otherUnlocker = unlockers.find(
      (name) => name.trim().toLowerCase() !== currentBdeLower,
    );
    const viewerName =
      matchedHistory?.bdeName || otherUnlocker || unlockers[0] || "Unknown";

    // Match timestamp to the specific viewer whose name is shown
    const viewerHistory = unlockHistoryList.find(
      (h) =>
        h.bdeName &&
        h.bdeName.trim().toLowerCase() === viewerName.trim().toLowerCase() &&
        h.unlockedAt,
    );

    const acts = Array.isArray(r.activity) ? r.activity : [];
    const unlockAct = acts.find(
      (a) =>
        a.text &&
        (a.text.includes("Contact unlocked") ||
          a.text.toLowerCase().includes("unlocked")),
    );
    const rawDate =
      viewerHistory?.unlockedAt ||
      matchedHistory?.unlockedAt ||
      r.lead?.unlockedAt ||
      r.unlockedAt ||
      unlockAct?.timestamp ||
      unlockAct?.on ||
      "";
    let viewedDate = "";
    let viewedTime = "";

    const hasTime =
      typeof rawDate === "string" &&
      (rawDate.includes("T") || rawDate.includes(":"));

    if (rawDate) {
      try {
        const parsed = new Date(rawDate);
        if (!isNaN(parsed.getTime())) {
          viewedDate = parsed.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          });
          if (hasTime) {
            viewedTime = parsed.toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            });
          }
        } else {
          viewedDate = String(rawDate);
        }
      } catch {
        viewedDate = String(rawDate);
      }
    }

    if (!viewedTime && unlockAct?.time) {
      viewedTime = unlockAct.time;
    }

    return { viewerName, viewedDate, viewedTime };
  };

  const shouldShowContactDetails = (r) => {
    if (!r.unlocked) return false;
    if (!isLeadViewedMode(r)) return true; // Update mode: details shown
    return viewedOpenIds.has(r.leadId); // Viewed mode: shown only if eye is open
  };

  const categoryOptions = BDE_CATEGORY_OPTIONS;

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (stage === "all" ||
          r.stage === stage ||
          normalizeStage(r.stage) === stage) &&
        (!filterParam ||
          stage !== "all" ||
          (filterParam === "connected" && isConnected(r.stage)) ||
          (filterParam === "interested" && isInterested(r.stage))) &&
        matchesSelectedCategory(r.lead?.category || data.category, category) &&
        (!s ||
          (r.lead?.company || "").toLowerCase().includes(s) ||
          (r.lead?.contact || "").toLowerCase().includes(s)),
    );
  }, [rows, q, stage, filterParam, category, data.category]);

  const handleExportLeads = async () => {
    const filterSummary = [
      stage !== "all" ? `Stage: ${stage}` : "All stages",
      category ? `Category: ${category}` : "All categories",
      q ? `Search: ${q}` : "",
    ]
      .filter(Boolean)
      .join(" · ");

    await guardExport({
      recordCount: list.length,
      filterSummary,
      onApprovedExport: async () => {
        try {
          setExporting(true);
          const exportData = list.map((r, idx) => {
            const revealed = shouldShowContactDetails(r);
            return {
              "S.No": idx + 1,
              Company: r.lead?.company || "Individual · N/A",
              Contact: r.lead?.contact || "—",
              Category: r.lead?.category || data.category || "—",
              Phone: revealed ? r.lead?.phone || "—" : mask(r.lead?.phone || ""),
              Email: revealed ? r.lead?.email || "—" : mask(r.lead?.email || ""),
              Assigned: formatDate(r.assignedOn),
              Stage: r.stage || "New",
              "Next Follow-up":
                r.followUp && !r.followUp.done
                  ? formatDate(r.followUp.on)
                  : r.lead?.followUpDate
                    ? formatDate(r.lead.followUpDate)
                    : "—",
            };
          });
          await exportRows("BDE_My_Leads.xlsx", "Leads", exportData);
          toast.success(`Exported ${exportData.length} assigned leads`);
        } catch (err) {
          toast.error(err?.message || "Failed to export leads");
        } finally {
          setExporting(false);
        }
      },
    });
  };

  return (
    <Panel>
      <PanelHeader
        title={`My Assigned Leads (${fmt(list.length)}${list.length !== rows.length ? ` of ${fmt(rows.length)}` : ""})`}
        subtitle={`${(data.categories?.length || 0) > 1 ? "Verticals" : "Vertical"}: ${data.category || "Students / Education"} · Unlocking a contact uses ${UNLOCK_COST} credit · ${fmt(kpis.available)} credits available`}
        actions={
          <DownloadLeadsButton
            requiresApproval={requiresApproval}
            approvedRequest={approvedRequest}
            pendingRequest={pendingRequest}
            exporting={exporting}
            disabled={list.length === 0}
            onClick={handleExportLeads}
          />
        }
      />
      <Toolbar>
        <SearchBox
          value={q}
          onChange={setQ}
          placeholder="Search company or contact…"
        />
        <SearchableStageSelect
          value={stage}
          onChange={(nextStage) => {
            setStage(nextStage);
            if (filterParam) {
              const next = new URLSearchParams(searchParams);
              next.delete("filter");
              setSearchParams(next, { replace: true });
            }
          }}
          allOption="All stages"
          allValue="all"
          compact
        />
        {(filterParam === "connected" || filterParam === "interested") &&
          stage === "all" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 border border-primary/25 px-2.5 py-1 text-[11px] font-semibold text-primary">
              {filterParam === "connected" ? "Connected leads" : "Interested leads"}
              <button
                type="button"
                aria-label="Clear lead status filter"
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.delete("filter");
                  setSearchParams(next, { replace: true });
                }}
                className="ml-0.5 rounded-full hover:bg-primary/20 p-0.5"
              >
                <X className="size-3" />
              </button>
            </span>
          )}
        <div className="flex items-center gap-1">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="h-8 w-48 text-xs" aria-label="Category filter">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              {categoryOptions.map((c) => (
                <SelectItem key={c} value={c} className="text-xs">
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {category && (
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              aria-label="Clear category filter"
              title="Reset to all categories"
              onClick={() => setCategory("")}
            >
              <X className="size-3.5 text-muted-foreground" />
            </Button>
          )}
        </div>
      </Toolbar>
      <DataTable
        rows={list}
        rowKey={(r) => r.leadId}
        resetKey={`${q}|${stage}|${category}|${filterParam}`}
        empty={
          <EmptyState
            title="No leads match"
            hint="Change the search or filters."
          />
        }
        columns={[
          {
            key: "c",
            header: "Company",
            className: "max-w-48 truncate font-semibold",
            render: (r) => (
              <div className="font-semibold">
                <CompanyName lead={r.lead} />
              </div>
            ),
          },
          {
            key: "p",
            header: "Contact",
            className: "whitespace-nowrap",
            render: (r) => r.lead?.contact || "—",
          },
          {
            key: "cat",
            header: "Category",
            className: "whitespace-nowrap",
            render: (r) => (
              <span className="inline-block rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                {r.lead?.category || data.category || "—"}
              </span>
            ),
          },
          {
            key: "ph",
            header: "Phone",
            className: "num whitespace-nowrap text-muted-foreground",
            render: (r) =>
              shouldShowContactDetails(r)
                ? (r.lead?.phone || "—")
                : mask(r.lead?.phone || ""),
          },
          {
            key: "e",
            header: "Email",
            className: "max-w-44 truncate text-muted-foreground",
            render: (r) =>
              shouldShowContactDetails(r)
                ? (r.lead?.email || "—")
                : mask(r.lead?.email || ""),
          },
          {
            key: "a",
            header: "Assigned",
            className: "whitespace-nowrap text-muted-foreground",
            render: (r) => formatDate(r.assignedOn),
          },
          {
            key: "s",
            header: "Stage",
            render: (r) => <StageBadge stage={r.stage} />,
          },
          {
            key: "f",
            header: "Next follow-up",
            className: "whitespace-nowrap text-muted-foreground",
            render: (r) =>
              r.followUp && !r.followUp.done
                ? formatDate(r.followUp.on)
                : r.lead?.followUpDate
                  ? formatDate(r.lead.followUpDate)
                  : "—",
          },
          {
            key: "x",
            header: "Action",
            align: "right",
            render: (r) => {
              if (!r.unlocked) {
                return (
                  <Button size="xs" onClick={() => unlock(r)}>
                    <LockOpen /> Unlock
                  </Button>
                );
              }

              if (isLeadViewedMode(r)) {
                const isEyeOpen = viewedOpenIds.has(r.leadId);
                const { viewerName, viewedDate, viewedTime } = getViewerInfo(r);
                return (
                  <div className="flex flex-col items-end gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="xs"
                        variant={isEyeOpen ? "soft" : "outline"}
                        onClick={() => toggleViewed(r)}
                        title={isEyeOpen ? "Click to hide contact details" : "Click to view contact details"}
                        className="gap-1.5"
                      >
                        {isEyeOpen ? (
                          <>
                            <Eye className="size-3.5" /> Viewed
                          </>
                        ) : (
                          <>
                            <EyeOff className="size-3.5" /> View
                          </>
                        )}
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() => setEditId(r.leadId)}
                        title="Update lead notes/stage"
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="size-3.5" /> Update
                      </Button>
                    </div>
                    {isEyeOpen && (
                      <div className="text-[10px] text-muted-foreground leading-tight text-right">
                        <span>Recently viewed by: <strong>{viewerName}</strong></span>
                        {(viewedDate || viewedTime) && (
                          <span className="ml-1">
                            · {[viewedDate, viewedTime].filter(Boolean).join(", ")}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <Button
                  size="xs"
                  variant="soft"
                  onClick={() => setEditId(r.leadId)}
                >
                  <Pencil /> Update
                </Button>
              );
            },
          },
        ]}
      />
      <UpdateLeadDialog
        row={editing}
        onClose={() => setEditId(null)}
        dispatch={dispatch}
        bde={bde}
      />
      <ExportApprovalDialog {...dialogProps} />
    </Panel>
  );
}
