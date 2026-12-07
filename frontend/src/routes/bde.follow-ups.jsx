import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Check,
  Pencil,
  PhoneCall,
} from "lucide-react";
import { toast } from "sonner";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { DataTable, EmptyState } from "@/components/common/DataTable";
import { CompanyName } from "@/components/common/CompanyName";
import {
  DownloadLeadsButton,
  ExportApprovalDialog,
  useExportPermission,
} from "@/components/common/ExportApprovalDialog";
import { TabPills, Toolbar } from "@/components/common/Toolbar";
import { Button } from "@/components/ui/button";
import { StageBadge, mask } from "@/components/bde/StageBadge";
import { UpdateLeadDialog } from "@/components/bde/UpdateLeadDialog";
import { useBdeData } from "@/components/bde/useBdeData";
import { currentDate, fmt, formatDate } from "@/lib/leadgen/data";
import { exportRows } from "@/lib/leadgen/excel";

const LABEL = {
  overdue: "Overdue",
  today: "Today",
  upcoming: "Upcoming",
  done: "Completed",
};

export default function BdeFollowUps() {
  const { rows, dispatch, bde } = useBdeData();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const targetLeadId = searchParams.get("leadId");
  const [exporting, setExporting] = useState(false);
  const {
    requiresApproval,
    approvedRequest,
    pendingRequest,
    guardExport,
    dialogProps,
  } = useExportPermission("BDE Follow-ups", { forceBdeGate: true });

  // Keep track of follow-ups locked after pressing Done once
  const [lockedLeadIds, setLockedLeadIds] = useState(() => {
    try {
      const bdeKey = (bde || "").toLowerCase();
      const stored = JSON.parse(
        localStorage.getItem(`leadgen_bde_locked_followups_${bdeKey}`) || "[]",
      );
      return new Set(Array.isArray(stored) ? stored.map(String) : []);
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    try {
      const bdeKey = (bde || "").toLowerCase();
      const stored = JSON.parse(
        localStorage.getItem(`leadgen_bde_locked_followups_${bdeKey}`) || "[]",
      );
      setLockedLeadIds(
        new Set(Array.isArray(stored) ? stored.map(String) : []),
      );
    } catch {
      setLockedLeadIds(new Set());
    }
  }, [bde]);

  const targetRow = useMemo(() => {
    if (!targetLeadId) return null;
    return rows.find((r) => String(r.leadId) === String(targetLeadId)) ?? null;
  }, [rows, targetLeadId]);

  const requestedTabParam = searchParams.get("tab");
  const [tab, setTab] = useState(() => {
    if (
      requestedTabParam &&
      ["overdue", "today", "upcoming", "done"].includes(requestedTabParam)
    ) {
      return requestedTabParam;
    }
    if (targetLeadId) {
      const match = rows.find(
        (r) => String(r.leadId) === String(targetLeadId),
      );
      if (match?.bucket && match.bucket !== "done") return match.bucket;
      return "today";
    }
    const overdueCount = rows.filter(
      (r) => r.followUp && r.bucket === "overdue",
    ).length;
    if (overdueCount === 0) {
      const todayCount = rows.filter(
        (r) => r.followUp && (r.bucket === "today" || r.adminReminded),
      ).length;
      if (todayCount > 0) return "today";
    }
    return "overdue";
  });

  useEffect(() => {
    if (
      requestedTabParam &&
      ["overdue", "today", "upcoming", "done"].includes(requestedTabParam)
    ) {
      setTab(requestedTabParam);
    }
  }, [requestedTabParam]);

  const [editId, setEditId] = useState(null);

  useEffect(() => {
    if (
      requestedTab &&
      ["overdue", "today", "upcoming", "done"].includes(requestedTab)
    ) {
      setTab(requestedTab);
    }
  }, [requestedTab]);

  const withFu = useMemo(() => {
    const base = rows
      .map((r) => {
        const isLocked =
          lockedLeadIds.has(String(r.leadId)) ||
          Boolean(r.followUp?.done) ||
          Boolean(r.lead?.followUpDone);
        if (isLocked) {
          return {
            ...r,
            adminReminded: false,
            followUp: {
              ...(r.followUp || {}),
              done: true,
              doneOn: r.followUp?.doneOn || currentDate(),
            },
            bucket: "done",
          };
        }
        return r;
      })
      .filter((r) => r.followUp);

    if (
      targetRow &&
      !base.some((r) => String(r.leadId) === String(targetLeadId))
    ) {
      const todayIso = currentDate();
      const isTargetLocked =
        lockedLeadIds.has(String(targetLeadId)) ||
        Boolean(targetRow.followUp?.done);
      const enrichedTarget = {
        ...targetRow,
        adminReminded: isTargetLocked ? false : targetRow.adminReminded,
        followUp: {
          on: targetRow.lead?.followUpDate || todayIso,
          note:
            targetRow.lead?.notes ||
            "Admin Reminder: Immediate action required!",
          done: Boolean(isTargetLocked),
          doneOn: isTargetLocked ? todayIso : undefined,
        },
        bucket: isTargetLocked ? "done" : targetRow.bucket || "today",
      };
      return [enrichedTarget, ...base];
    }
    return base;
  }, [rows, targetRow, targetLeadId, lockedLeadIds]);

  const list = useMemo(
    () =>
      withFu
        .filter((r) => {
          const isDone =
            Boolean(r.followUp?.done) || lockedLeadIds.has(String(r.leadId));
          if (tab === "done") {
            return isDone;
          }
          if (isDone) {
            return false;
          }
          if (targetLeadId && String(r.leadId) === String(targetLeadId))
            return true;
          if (r.adminReminded && (tab === "today" || tab === "overdue"))
            return true;
          return r.bucket === tab;
        })
        .sort((a, b) => {
          if (targetLeadId && String(a.leadId) === String(targetLeadId))
            return -1;
          if (targetLeadId && String(b.leadId) === String(targetLeadId))
            return 1;
          if (a.adminReminded && !b.adminReminded) return -1;
          if (!a.adminReminded && b.adminReminded) return 1;
          return (a.followUp?.on || "") < (b.followUp?.on || "") ? -1 : 1;
        }),
    [withFu, tab, targetLeadId, lockedLeadIds],
  );
  const editing = rows.find((r) => r.leadId === editId) ?? null;

  const done = (r) => {
    const idStr = String(r.leadId);
    setLockedLeadIds((prev) => {
      if (prev.has(idStr)) return prev;
      const next = new Set(prev);
      next.add(idStr);
      return next;
    });
    dispatch({
      type: "bdeCompleteFollowUp",
      bde,
      leadId: r.leadId,
      followUp: r.followUp,
    });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("leadgen_notifications_read_change"));
    }
    toast.success(`Follow-up with ${r.lead.company} marked done`);
  };

  const activeFollowUp = targetRow && targetRow.followUp ? targetRow : null;
  const isActiveDone =
    Boolean(activeFollowUp) &&
    (Boolean(activeFollowUp.followUp?.done) ||
      lockedLeadIds.has(String(activeFollowUp?.leadId)));

  const handleExportFollowUps = async () => {
    await guardExport({
      recordCount: list.length,
      filterSummary: `Tab: ${LABEL[tab] || tab}`,
      onApprovedExport: async () => {
        try {
          setExporting(true);
          const exportData = list.map((r, idx) => ({
            "S.No": idx + 1,
            Company: r.lead?.company || "Individual · N/A",
            Contact: r.lead?.contact || "—",
            Phone: r.unlocked ? r.lead?.phone || "—" : mask(r.lead?.phone || ""),
            Note: r.followUp?.note || "—",
            Stage: r.stage || "New",
            Date: formatDate(
              tab === "done"
                ? (r.followUp?.doneOn ?? r.followUp?.on)
                : r.followUp?.on,
            ),
          }));
          await exportRows("BDE_Follow_Ups.xlsx", "FollowUps", exportData);
          toast.success(`Exported ${exportData.length} follow-ups`);
        } catch (err) {
          toast.error(err?.message || "Failed to export follow-ups");
        } finally {
          setExporting(false);
        }
      },
    });
  };

  return (
    <Panel>
      <PanelHeader
        title="My Follow-ups"
        subtitle="Complete a call, or update the lead to reschedule"
        actions={
          <DownloadLeadsButton
            requiresApproval={requiresApproval}
            approvedRequest={approvedRequest}
            pendingRequest={pendingRequest}
            exporting={exporting}
            disabled={list.length === 0}
            onClick={handleExportFollowUps}
            directLabel="Download Follow-ups"
            requestLabel="Request Follow-up Download"
          />
        }
      />

      {/* If directed to a specific follow-up from notifications, show its full details card */}
      {activeFollowUp && (
        <div className="mx-4 mt-4 rounded-xl border border-red-300 bg-red-50/70 dark:bg-red-950/20 p-4 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-bold text-foreground">
                  {activeFollowUp.lead.company}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-red-100 border border-red-300 px-2 py-0.5 text-[10px] font-bold text-red-700">
                  ⚠️ Priority Follow-up Selected
                </span>
                <StageBadge stage={activeFollowUp.stage} />
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-0.5">
                <div>
                  <span className="text-foreground/70">Contact:</span>{" "}
                  <strong className="text-foreground">
                    {activeFollowUp.lead.contact}
                  </strong>
                </div>
                <div>
                  <span className="text-foreground/70">Phone:</span>{" "}
                  <a
                    href={`tel:${activeFollowUp.lead.phone}`}
                    className="font-semibold text-primary underline hover:text-primary/80"
                  >
                    {activeFollowUp.lead.phone || "No phone"}
                  </a>
                </div>
                <div>
                  <span className="text-foreground/70">Due Date:</span>{" "}
                  <strong className="text-foreground">
                    {formatDate(activeFollowUp.followUp.on)}
                  </strong>
                </div>
              </div>

              {activeFollowUp.followUp.note && (
                <div className="mt-2 text-xs text-foreground bg-background/80 rounded-md p-2 border border-border/80">
                  <span className="font-semibold text-muted-foreground mr-1">
                    Call Note:
                  </span>
                  {activeFollowUp.followUp.note}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 pt-1">
              <Button
                size="sm"
                variant="destructive"
                className="gap-1.5 text-xs font-semibold shadow-xs"
                onClick={() => setEditId(activeFollowUp.leadId)}
              >
                <PhoneCall className="size-3.5" /> Call & Update
              </Button>
              <Button
                size="sm"
                variant={isActiveDone ? "outline" : "success-soft"}
                className={`gap-1.5 text-xs ${
                  isActiveDone
                    ? "opacity-60 cursor-not-allowed border-emerald-300 text-emerald-800 bg-emerald-50 dark:bg-emerald-950/20"
                    : "cursor-pointer"
                }`}
                disabled={isActiveDone}
                onClick={() => done(activeFollowUp)}
              >
                <Check className="size-3.5" />
                {isActiveDone ? "Completed" : "Mark Done"}
              </Button>
            </div>
          </div>
        </div>
      )}

      <Toolbar>
        <TabPills
          value={tab}
          onChange={(nextTab) => {
            setTab(nextTab);
            const next = new URLSearchParams(searchParams);
            next.set("tab", nextTab);
            setSearchParams(next, { replace: true });
          }}
          tabs={Object.keys(LABEL).map((k) => ({
            key: k,
            label: LABEL[k],
            count: withFu.filter((r) => r.bucket === k).length,
          }))}
        />
      </Toolbar>
      <DataTable
        rows={list}
        rowKey={(r) => r.leadId}
        resetKey={tab}
        empty={
          <EmptyState
            title={`No ${LABEL[tab].toLowerCase()} follow-ups`}
            hint="Schedule one from My Leads when updating a lead."
          />
        }
        columns={[
          {
            key: "c",
            header: "Company",
            className: "max-w-56 truncate font-semibold",
            render: (r) => (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={String(r.leadId) === String(targetLeadId) ? "font-bold text-primary underline" : ""}>
                  <CompanyName lead={r.lead} />
                </span>
                {r.adminReminded && (
                  <span className="inline-flex items-center rounded-full bg-red-100 border border-red-300 px-1.5 py-0.2 text-[9px] font-bold text-red-700">
                    ⚠️ Immediate action required!
                  </span>
                )}
                {String(r.leadId) === String(targetLeadId) && (
                  <span className="inline-flex items-center rounded-full bg-blue-100 border border-blue-300 px-1.5 py-0.2 text-[9px] font-bold text-blue-700">
                    Selected
                  </span>
                )}
              </div>
            ),
          },
          {
            key: "p",
            header: "Contact",
            className: "whitespace-nowrap",
            render: (r) => r.lead.contact,
          },
          {
            key: "ph",
            header: "Phone",
            className: "num whitespace-nowrap text-muted-foreground",
            render: (r) => (
              <a
                href={`tel:${r.lead.phone}`}
                className="hover:underline text-foreground/90 font-medium"
              >
                {r.lead.phone}
              </a>
            ),
          },
          {
            key: "n",
            header: "Note",
            className: "max-w-56 truncate text-muted-foreground",
            render: (r) => r.followUp.note,
          },
          {
            key: "s",
            header: "Stage",
            render: (r) => <StageBadge stage={r.stage} />,
          },
          {
            key: "d",
            header: tab === "done" ? "Completed" : "Due",
            className:
              "whitespace-nowrap " +
              (tab === "overdue"
                ? "font-semibold text-destructive"
                : "text-muted-foreground"),
            render: (r) =>
              formatDate(
                tab === "done"
                  ? (r.followUp.doneOn ?? r.followUp.on)
                  : r.followUp.on,
              ),
          },
          {
            key: "x",
            header: "Action",
            align: "right",
            render: (r) =>
              tab === "done" ? (
                <div className="flex justify-end">
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-800/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                    <Check className="size-3" /> Completed
                  </span>
                </div>
              ) : (
                <div className="flex justify-end gap-1.5">
                  <Button
                    size="xs"
                    variant="success-soft"
                    onClick={() => done(r)}
                  >
                    <Check /> Done
                  </Button>
                  <Button
                    size="xs"
                    variant="soft"
                    onClick={() => setEditId(r.leadId)}
                  >
                    <Pencil /> Update
                  </Button>
                </div>
              ),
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
