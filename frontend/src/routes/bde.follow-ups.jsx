import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Check,
  Download,
  Loader2,
  Lock,
  Pencil,
  PhoneCall,
} from "lucide-react";
import { toast } from "sonner";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { DataTable, EmptyState } from "@/components/common/DataTable";
import { TabPills, Toolbar } from "@/components/common/Toolbar";
import { Button } from "@/components/ui/button";
import { StageBadge } from "@/components/bde/StageBadge";
import { UpdateLeadDialog } from "@/components/bde/UpdateLeadDialog";
import { useBdeData } from "@/components/bde/useBdeData";
<<<<<<< HEAD
import { formatDate, TODAY } from "@/lib/leadgen/data";
=======
import { TODAY, fmt, formatDate } from "@/lib/leadgen/data";
import { exportRows } from "@/lib/leadgen/excel";
import {
  ExportApprovalDialog,
  useExportPermission,
} from "@/components/common/ExportApprovalDialog";
>>>>>>> 963c68c02c486aec2ff84a22cda6fcd401c3df33

const LABEL = {
  overdue: "Overdue",
  today: "Today",
  upcoming: "Upcoming",
  done: "Completed",
};

export default function BdeFollowUps() {
  const { rows, dispatch, bde } = useBdeData();
  const [searchParams] = useSearchParams();
  const targetLeadId = searchParams.get("leadId");
  const [exporting, setExporting] = useState(false);
  const {
    requiresApproval,
    approvedRequest,
    pendingRequest,
    guardExport,
    dialogProps,
  } = useExportPermission("BDE Follow-ups", {
    requesterName: bde,
    forceBdeGate: true,
  });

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

  const targetRow = useMemo(() => {
    if (!targetLeadId) return null;
    return rows.find((r) => String(r.leadId) === String(targetLeadId)) ?? null;
  }, [rows, targetLeadId]);

  const [tab, setTab] = useState(() => {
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

  const [editId, setEditId] = useState(null);

  const withFu = useMemo(() => {
    const base = rows
      .map((r) => {
        const isLocked =
          lockedLeadIds.has(String(r.leadId)) || Boolean(r.followUp?.done);
        if (isLocked) {
          return {
            ...r,
            adminReminded: false,
            followUp: {
              ...(r.followUp || {}),
              done: true,
              doneOn: r.followUp?.doneOn || TODAY,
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
      const isTargetLocked =
        lockedLeadIds.has(String(targetLeadId)) ||
        Boolean(targetRow.followUp?.done);
      const enrichedTarget = {
        ...targetRow,
        adminReminded: isTargetLocked ? false : targetRow.adminReminded,
        followUp: {
          on: targetRow.lead?.followUpDate || TODAY,
          note:
            targetRow.lead?.notes ||
            "Admin Reminder: Immediate action required!",
          done: Boolean(isTargetLocked),
          doneOn: isTargetLocked ? TODAY : undefined,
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
    const leadKey = String(r.leadId);
    // Lock after pressing 1 time: if already locked or completed, ignore subsequent presses!
    if (lockedLeadIds.has(leadKey) || r.followUp?.done) {
      return;
    }

    // 1. Immediately lock the button so multiple clicks cannot fire
    setLockedLeadIds((prev) => {
      const next = new Set(prev);
      next.add(leadKey);
      try {
        const bdeKey = (bde || "").toLowerCase();
        localStorage.setItem(
          `leadgen_bde_locked_followups_${bdeKey}`,
          JSON.stringify(Array.from(next)),
        );
      } catch {}
      return next;
    });

    // 2. Clear from admin reminded map if present
    try {
      const remindedMap = JSON.parse(
        localStorage.getItem("leadgen_admin_reminded_leads") || "{}",
      );
      if (remindedMap[leadKey]) {
        delete remindedMap[leadKey];
        localStorage.setItem(
          "leadgen_admin_reminded_leads",
          JSON.stringify(remindedMap),
        );
      }
    } catch {}

    // 3. Dispatch to state and backend
    dispatch({ type: "bdeCompleteFollowUp", bde, leadId: r.leadId });
    toast.success(`Follow-up with ${r.lead.company} marked done`);
  };

  const activeFollowUp = targetRow && targetRow.followUp ? targetRow : null;
  const isActiveDone =
    Boolean(activeFollowUp) &&
    (Boolean(activeFollowUp.followUp?.done) ||
      lockedLeadIds.has(String(activeFollowUp?.leadId)));

  const handleExportFollowUps = async () => {
    if (withFu.length === 0) {
      return void toast.error("No follow-up leads available to export");
    }
    await guardExport({
      recordCount: withFu.length,
      filterSummary: `BDE: ${bde} · All follow-up leads (${withFu.length})`,
      onApprovedExport: async () => {
        setExporting(true);
        try {
          await exportRows(
            `bde_follow_up_leads_${new Date().toISOString().slice(0, 10)}.xlsx`,
            "Follow-up Leads",
            withFu.map((r) => ({
              Company: r.lead?.company || "",
              "Contact Person": r.lead?.contact || "",
              Phone: r.lead?.phone || "",
              Email: r.lead?.email || "",
              Category: r.lead?.category || "",
              Stage: r.stage || "",
              "Follow-up Status": r.followUp?.done
                ? "Completed"
                : LABEL[r.bucket] || "Scheduled",
              "Due Date": r.followUp?.on ? formatDate(r.followUp.on) : "",
              "Call Note": r.followUp?.note || "",
            })),
          );
          toast.success(`Exported ${fmt(withFu.length)} follow-up leads`);
        } catch {
          toast.error("Failed to export follow-up leads");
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
          <Button
            size="sm"
            variant={
              requiresApproval && !approvedRequest ? "outline" : "default"
            }
            onClick={handleExportFollowUps}
            disabled={exporting}
            className={
              approvedRequest
                ? "gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                : pendingRequest
                  ? "gap-1.5 border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                  : "gap-1.5"
            }
          >
            {exporting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : requiresApproval && !approvedRequest ? (
              <Lock className="size-3.5" />
            ) : (
              <Download className="size-3.5" />
            )}
            {exporting
              ? "Exporting..."
              : requiresApproval
                ? approvedRequest
                  ? "Download Follow-ups (1-Time)"
                  : pendingRequest
                    ? "Awaiting Master Approval..."
                    : "Request Follow-up Download"
                : "Export Follow-ups"}
          </Button>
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
          onChange={setTab}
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
                  {r.lead.company}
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
            render: (r) => {
              const isDone =
                Boolean(r.followUp?.done) ||
                lockedLeadIds.has(String(r.leadId));
              if (tab === "done") {
                return (
                  <div className="flex justify-end">
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={true}
                      className="opacity-75 cursor-not-allowed border-emerald-300 text-emerald-800 bg-emerald-50 dark:bg-emerald-950/20 gap-1 text-xs"
                    >
                      <Check className="size-3" /> Completed
                    </Button>
                  </div>
                );
              }
              return (
                <div className="flex justify-end gap-1.5">
                  <Button
                    size="xs"
                    variant={isDone ? "outline" : "success-soft"}
                    disabled={isDone}
                    className={
                      isDone
                        ? "opacity-60 cursor-not-allowed border-emerald-300 text-emerald-800 bg-emerald-50 dark:bg-emerald-950/20 gap-1"
                        : "cursor-pointer"
                    }
                    onClick={() => done(r)}
                  >
                    <Check className="size-3" />
                    {isDone ? "Completed" : "Done"}
                  </Button>
                  <Button
                    size="xs"
                    variant="soft"
                    onClick={() => setEditId(r.leadId)}
                  >
                    <Pencil className="size-3" /> Update
                  </Button>
                </div>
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
