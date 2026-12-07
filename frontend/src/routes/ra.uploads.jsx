import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, PencilLine, Upload } from "lucide-react";
import { toast } from "sonner";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { DataTable, EmptyState } from "@/components/common/DataTable";
import { CompanyName } from "@/components/common/CompanyName";
import {
  DownloadLeadsButton,
  ExportApprovalDialog,
  useExportPermission,
} from "@/components/common/ExportApprovalDialog";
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

export default function MyUploads() {
  const { batches, leads } = useRaData();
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
  } = useExportPermission("RA My Uploads", { forceRaGate: true });

  const displayFileName = (b) => {
    if (b.fileName && b.fileName !== "Single Lead Manual Entry") {
      return b.fileName;
    }
    const firstLead = leads.find((l) => l.batchId === b.id);
    return firstLead?.company || firstLead?.contact || b.category || b.fileName || "—";
  };

  const batchCategory = (b) => {
    if (b.category) return b.category;
    const firstLead = leads.find((l) => l.batchId === b.id);
    return firstLead?.category || firstLead?.industry || "—";
  };

  const isManualUpload = (b) =>
    !b.fileName ||
    b.fileName === "Single Lead Manual Entry" ||
    !/\.(xlsx|xls|csv)$/i.test(String(b.fileName));

  const totals = useMemo(
    () =>
      batches.reduce(
        (acc, b) => {
          acc.uploads += 1;
          acc.total += Number(b.totalRecords || 0);
          acc.approved += Number(b.approved || 0);
          acc.pending += Number(b.pending || 0);
          acc.rejected += Number(b.rejected || 0);
          return acc;
        },
        { uploads: 0, total: 0, approved: 0, pending: 0, rejected: 0 },
      ),
    [batches],
  );

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return batches.filter((b) => {
      const dateIso = String(b.uploadedOn || "").slice(0, 10);
      const nameMatch =
        !s ||
        displayFileName(b).toLowerCase().includes(s) ||
        batchCategory(b).toLowerCase().includes(s);
      return (
        nameMatch &&
        (status === "all" || b.status === status) &&
        (!from || dateIso >= from) &&
        (!to || dateIso <= to)
      );
    });
  }, [batches, leads, q, status, from, to]);

  const exportableLeads = useMemo(() => {
    const visibleIds = new Set(rows.map((b) => b.id));
    const filteredByBatch = leads.filter((l) => visibleIds.has(l.batchId));
    return filteredByBatch.length > 0 ? filteredByBatch : leads;
  }, [rows, leads]);

  const handleExportUploads = async () => {
    const filterSummary = [
      status !== "all" ? `Batch status: ${status}` : "All uploads",
      q ? `Search: ${q}` : "",
    ]
      .filter(Boolean)
      .join(" · ");

    await guardExport({
      recordCount: exportableLeads.length,
      filterSummary,
      onApprovedExport: async () => {
        try {
          setExporting(true);
          const data = exportableLeads.map((l, idx) => ({
            "S.No": idx + 1,
            "Company / Entity": l.company || "Individual · N/A",
            "Contact Person": l.contact || "—",
            Phone: l.phone || "—",
            Email: l.email || "—",
            Category: l.category || l.industry || "—",
            Source: l.source || "—",
            Status: (l.status || "pending").toUpperCase(),
            "Uploaded On": formatDate(l.uploadedOn),
          }));
          await exportRows("RA_My_Uploads.xlsx", "Leads", data);
          toast.success(`Exported ${data.length} uploaded leads`);
        } catch (err) {
          toast.error(err?.message || "Failed to export uploaded leads");
        } finally {
          setExporting(false);
        }
      },
    });
  };

  return (
    <Panel>
      <PanelHeader
        title={`Upload History (${fmt(batches.length)})`}
        subtitle="Track submitted leads, uploaded files, and review outcomes"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DownloadLeadsButton
              requiresApproval={requiresApproval}
              approvedRequest={approvedRequest}
              pendingRequest={pendingRequest}
              exporting={exporting}
              disabled={exportableLeads.length === 0}
              onClick={handleExportUploads}
            />
            <Button asChild size="sm">
              <Link to="/ra/upload">
                <Upload /> Upload Leads
              </Link>
            </Button>
          </div>
        }
      />
      <div className="mx-4 mb-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-muted/70 px-2.5 py-1 font-medium text-foreground">
          Total Leads: <strong className="num">{fmt(totals.total)}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-tint-green px-2.5 py-1 font-medium text-tint-green-foreground">
          Approved: <strong className="num">{fmt(totals.approved)}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-tint-amber px-2.5 py-1 font-medium text-tint-amber-foreground">
          Pending: <strong className="num">{fmt(totals.pending)}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-tint-red px-2.5 py-1 font-medium text-tint-red-foreground">
          Rejected: <strong className="num">{fmt(totals.rejected)}</strong>
        </span>
      </div>
      <Toolbar>
        <SearchBox
          value={q}
          onChange={setQ}
          placeholder="Search by file or lead name…"
        />
        <FilterSelect
          value={status}
          onChange={setStatus}
          all="All statuses"
          options={BATCH_STATUSES}
          label="Status"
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
            title="No uploads match"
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
            header: "Lead / File Name",
            className: "max-w-52",
            render: (b) => {
              const name = displayFileName(b);
              const manual = isManualUpload(b);
              return (
                <div className="min-w-0">
                  <div className="truncate font-medium text-foreground" title={name}>
                    {name}
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    {manual ? "Manual Entry" : "Sheet Upload"}
                  </div>
                </div>
              );
            },
          },
          {
            key: "cat",
            header: "Category",
            className: "whitespace-nowrap",
            render: (b) => {
              const cat = batchCategory(b);
              return (
                <span className="inline-block rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                  {cat}
                </span>
              );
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
                  {displayFileName(open)}{" "}
                  <BatchStatusBadge status={open.status} />
                </DialogTitle>
                <DialogDescription>
                  Uploaded on {formatDate(open.uploadedOn)} · {batchCategory(open)}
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
                      <th className="px-3 py-2 text-left">Company / Entity</th>
                      <th className="px-3 py-2 text-left">Contact</th>
                      <th className="px-3 py-2 text-left">Category</th>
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
                          <td className="px-3 py-1.5 text-xs text-muted-foreground">
                            {l.category || "—"}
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
