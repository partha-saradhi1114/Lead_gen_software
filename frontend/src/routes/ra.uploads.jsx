import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Download, Eye, Loader2, Lock, PencilLine, Upload } from "lucide-react";
import { toast } from "sonner";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { DataTable, EmptyState } from "@/components/common/DataTable";
import { CompanyName } from "@/components/common/CompanyName";
import { FilterSelect, SearchBox, Toolbar } from "@/components/common/Toolbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BATCH_STATUSES, BatchStatusBadge } from "@/components/ra/badges";
import { useRaData } from "@/components/ra/useRaData";
import { StatusBadge } from "@/components/dashboard/RaPerformanceCard";
import { fmt, formatDate } from "@/lib/leadgen/data";
import { exportRows } from "@/lib/leadgen/excel";
import {
  ExportApprovalDialog,
  useExportPermission,
} from "@/components/common/ExportApprovalDialog";

export default function MyUploads() {
  const { ra, batches, leads } = useRaData();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [open, setOpen] = useState(null);
  const [exporting, setExporting] = useState(false);

  const {
    requiresApproval,
    approvedRequest,
    pendingRequest,
    guardExport,
    dialogProps,
  } = useExportPermission("RA My Uploads", {
    requesterName: ra,
    forceRaGate: true,
  });

  const displayFileName = (b) => {
    if (b.fileName && b.fileName !== "Single Lead Manual Entry") {
      return b.fileName;
    }
    const firstLead = leads.find((l) => l.batchId === b.id);
    return firstLead?.company || firstLead?.contact || b.category || b.fileName || "—";
  };



  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return batches.filter(
      (b) =>
        (!s || displayFileName(b).toLowerCase().includes(s)) &&
        (status === "all" || b.status === status) &&
        (!from || b.uploadedOn >= from) &&
        (!to || b.uploadedOn <= to),
    );
  }, [batches, leads, q, status, from, to]);

  const exportableLeads = useMemo(() => {
    if (!q && status === "all" && !from && !to) return leads;
    const batchIds = new Set(rows.map((b) => b.id || b.batchId));
    return leads.filter((l) => batchIds.has(l.batchId));
  }, [leads, rows, q, status, from, to]);

  const exportLeadList = async (targetLeads, filePrefix, filterSummary) => {
    if (!targetLeads || targetLeads.length === 0) {
      return void toast.error("No uploaded leads available to download");
    }
    await guardExport({
      recordCount: targetLeads.length,
      filterSummary,
      onApprovedExport: async () => {
        setExporting(true);
        try {
          await exportRows(
            `${filePrefix}_${new Date().toISOString().slice(0, 10)}.xlsx`,
            "Uploaded Leads",
            targetLeads.map((l) => ({
              Company: l.company || "",
              "Contact Person": l.contact || "",
              Category: l.category || "",
              Phone: l.phone || "",
              Email: l.email || "",
              Website: l.website || "",
              Country: l.country || "India",
              "State / City": l.stateCity || l.location || "",
              "Batch ID": l.batchId || "",
              Status: (l.status || "pending").toUpperCase(),
              "Upload Date": l.uploadedOn ? formatDate(l.uploadedOn) : "",
              "Admin Remarks": l.rejectionReason || "",
            })),
          );
          toast.success(`Downloaded ${fmt(targetLeads.length)} uploaded leads`);
        } catch {
          toast.error("Download failed. Please try again.");
        } finally {
          setExporting(false);
        }
      },
    });
  };

  return (
    <Panel>
      <PanelHeader
        title={`Upload History (${fmt(batches.length)} S.No)`}
        subtitle="Every file you've uploaded and where its leads stand"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={
                requiresApproval && !approvedRequest ? "outline" : "default"
              }
              disabled={exporting}
              onClick={() =>
                exportLeadList(
                  exportableLeads,
                  "ra_uploaded_leads",
                  `Researcher: ${ra} · ${rows.length} batches (${exportableLeads.length} leads)`,
                )
              }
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
                ? "Downloading..."
                : requiresApproval
                  ? approvedRequest
                    ? "Download Leads (1-Time)"
                    : pendingRequest
                      ? "Awaiting Master Approval..."
                      : "Request Lead Download"
                  : "Download Leads"}
            </Button>
            <Button asChild size="sm">
              <Link to="/ra/upload">
                <Upload /> Upload Leads
              </Link>
            </Button>
          </div>
        }
      />
      <Toolbar>
        <SearchBox
          value={q}
          onChange={setQ}
          placeholder="Search by file name…"
        />
        <FilterSelect
          value={status}
          onChange={setStatus}
          all="All statuses"
          options={BATCH_STATUSES}
          label="Batch status"
        />
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="h-8 w-36 text-xs"
            aria-label="From date"
          />
          to
          <Input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="h-8 w-36 text-xs"
            aria-label="To date"
          />
        </div>
        {(q || status !== "all" || from || to) && (
          <Button
            size="xs"
            variant="ghost"
            onClick={() => {
              setQ("");
              setStatus("all");
              setFrom("");
              setTo("");
            }}
          >
            Clear
          </Button>
        )}
      </Toolbar>
      <DataTable
        rows={rows}
        rowKey={(b) => b.id}
        resetKey={`${q}|${status}|${from}|${to}`}
        empty={
          <EmptyState
            title="No batches match"
            hint="Try a different search, status or date range."
          />
        }
        columns={[
          {
            key: "sno",
            header: "S.No",
            render: (_b, idx) => (
              <span className="whitespace-nowrap font-semibold">{idx + 1}</span>
            ),
          },
          {
            key: "f",
            header: "File Name",
            className: "max-w-40 truncate",
            render: (b) => {
              const name = displayFileName(b);
              return <span title={name}>{name}</span>;
            },
          },
          {
            key: "d",
            header: "Upload Date",
            render: (b) => (
              <span className="whitespace-nowrap text-muted-foreground">
                {formatDate(b.uploadedOn)}
              </span>
            ),
          },
          {
            key: "t",
            header: "Total",
            align: "right",
            render: (b) => fmt(b.totalRecords),
          },
          {
            key: "p",
            header: "Pending",
            align: "right",
            render: (b) => fmt(b.pending),
          },
          {
            key: "a",
            header: "Approved",
            align: "right",
            render: (b) => (
              <span className="text-success">{fmt(b.approved)}</span>
            ),
          },
          {
            key: "r",
            header: "Rejected",
            align: "right",
            render: (b) => (
              <span className="text-destructive">{fmt(b.rejected)}</span>
            ),
          },
          {
            key: "du",
            header: "Duplicate Records",
            align: "right",
            render: (b) => fmt(b.duplicates),
          },
          {
            key: "s",
            header: "Status",
            render: (b) => <BatchStatusBadge status={b.status} />,
          },
          {
            key: "x",
            header: "Action",
            align: "right",
            render: (b, idx) =>
              b.draft ? (
                <Button
                  size="xs"
                  variant="soft"
                  onClick={() => navigate("/ra/upload")}
                >
                  <PencilLine /> Continue
                </Button>
              ) : (
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => setOpen({ ...b, sNo: idx + 1 })}
                >
                  <Eye /> View Details
                </Button>
              ),
          },
        ]}
      />
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="sm:max-w-2xl">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  S.No {open.sNo ?? "—"} <BatchStatusBadge status={open.status} />
                </DialogTitle>
                <DialogDescription>
                  {displayFileName(open)} · uploaded {formatDate(open.uploadedOn)}
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {[
                  ["Total", open.totalRecords],
                  ["Valid", open.validRecords],
                  ["Pending", open.pending],
                  ["Approved", open.approved],
                  ["Rejected", open.rejected],
                  ["Duplicates", open.duplicates],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-muted p-2.5">
                    <div className="num text-base font-bold">{fmt(v)}</div>
                    <div className="text-[11px] text-muted-foreground">{k}</div>
                  </div>
                ))}
              </div>
              <div className="max-h-72 overflow-auto rounded-lg border">
                <table className="w-full text-[13px]">
                  <thead className="sticky top-0 bg-muted text-[11px] uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 text-left">Company</th>
                      <th className="px-3 py-2 text-left">Contact</th>
                      <th className="px-3 py-2 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leads
                      .filter((l) => l.batchId === open.id)
                      .map((l) => (
                        <tr key={l.id} className="border-t">
                          <td className="px-3 py-1.5 font-medium">
                            <CompanyName lead={l} />
                          </td>
                          <td className="px-3 py-1.5 text-muted-foreground">
                            {l.contact}
                          </td>
                          <td className="px-3 py-1.5">
                            <StatusBadge status={l.status} />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
      <ExportApprovalDialog {...dialogProps} />
    </Panel>
  );
}
