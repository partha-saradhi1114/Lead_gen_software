import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Eye, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { DataTable, EmptyState } from "@/components/common/DataTable";
import { CompanyName } from "@/components/common/CompanyName";
import {
  DownloadLeadsButton,
  ExportApprovalDialog,
  useExportPermission,
} from "@/components/common/ExportApprovalDialog";
import {
  FilterSelect,
  SearchBox,
  TabPills,
  Toolbar,
} from "@/components/common/Toolbar";
import { StatusBadge } from "@/components/dashboard/RaPerformanceCard";
import { useRaData } from "@/components/ra/useRaData";
import { formatDate } from "@/lib/leadgen/data";
import { exportRows } from "@/lib/leadgen/excel";
import { isCompanyCountryDisabledCategory } from "@/lib/leadgen/validation";

function Remarks({ l }) {
  if (l.status === "rejected")
    return (
      <span className="text-tint-red-foreground">{l.rejectionReason}</span>
    );
  if (l.status === "approved")
    return (
      <span className="text-muted-foreground">
        Approved by Master Admin
        {l.reviewedOn ? ` · ${formatDate(l.reviewedOn)}` : ""}
      </span>
    );
  if (l.history?.length)
    return (
      <span className="text-tint-amber-foreground">
        Resubmitted after: {l.history.at(-1)?.reason}
      </span>
    );
  return <span className="text-muted-foreground">Awaiting admin review</span>;
}

export default function ApprovalStatus() {
  const { leads } = useRaData();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const validTabs = ["all", "pending", "approved", "rejected"];
  const [tab, setTab] = useState(() =>
    validTabs.includes(tabParam) ? tabParam : "all",
  );
  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam)) {
      setTab(tabParam);
    }
  }, [tabParam]);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [open, setOpen] = useState(null);
  const [exporting, setExporting] = useState(false);
  const {
    requiresApproval,
    approvedRequest,
    pendingRequest,
    guardExport,
    dialogProps,
  } = useExportPermission("RA Approval Status", { forceRaGate: true });
  const counts = { all: leads.length, pending: 0, approved: 0, rejected: 0 };
  for (const l of leads) counts[l.status]++;

const CATEGORY_OPTIONS = [
  "Student/Corporate training",
  "Health camp",
  "Health insurance",
  "Corporate firm",
  "Others",
];

  const categories = useMemo(
    () =>
      Array.from(
        new Set([
          ...CATEGORY_OPTIONS,
          ...leads.map((l) => l.category || l.industry).filter(Boolean),
        ]),
      ),
    [leads],
  );

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return leads.filter(
      (l) =>
        (tab === "all" || l.status === tab) &&
        (category === "all" || (l.category || l.industry) === category) &&
        (!s ||
          (l.company || "").toLowerCase().includes(s) ||
          (l.contact || "").toLowerCase().includes(s) ||
          (l.phone || "").replace(/\s/g, "").includes(s.replace(/\s/g, ""))),
    );
  }, [leads, tab, q, category]);

  const handleExportStatus = async () => {
    const filterSummary = [
      tab !== "all" ? `Status: ${tab}` : "All statuses",
      category !== "all" ? `Category: ${category}` : "All categories",
      q ? `Search: ${q}` : "",
    ]
      .filter(Boolean)
      .join(" · ");

    await guardExport({
      recordCount: rows.length,
      filterSummary,
      onApprovedExport: async () => {
        try {
          setExporting(true);
          const data = rows.map((l, idx) => ({
            "S.No": idx + 1,
            "Company / Entity": l.company || "Individual · N/A",
            "Contact Person": l.contact || "—",
            Phone: l.phone || "—",
            Email: l.email || "—",
            Category: l.category || l.industry || "—",
            Location: l.location || "—",
            Source: l.source || "—",
            Status: (l.status || "pending").toUpperCase(),
            Submitted: formatDate(l.resubmittedOn ?? l.uploadedOn),
          }));
          await exportRows("RA_Approval_Status_Leads.xlsx", "Leads", data);
          toast.success(`Exported ${data.length} leads`);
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
        title="Approval Status"
        subtitle="Review decisions on the leads you've submitted"
        actions={
          <DownloadLeadsButton
            requiresApproval={requiresApproval}
            approvedRequest={approvedRequest}
            pendingRequest={pendingRequest}
            exporting={exporting}
            disabled={rows.length === 0}
            onClick={handleExportStatus}
          />
        }
      />
      <div className="mx-4 mb-2.5 flex items-center gap-2 rounded-md bg-tint-blue px-3 py-2 text-xs text-tint-blue-foreground">
        <ShieldCheck className="size-4 shrink-0" /> Only the Master Admin can
        approve or reject leads. Research Analysts can't approve their own
        uploads.
      </div>
      <Toolbar>
        <TabPills
          value={tab}
          onChange={setTab}
          tabs={[
            { key: "all", label: "All", count: counts.all },
            { key: "pending", label: "Pending", count: counts.pending },
            { key: "approved", label: "Approved", count: counts.approved },
            { key: "rejected", label: "Rejected", count: counts.rejected },
          ]}
        />
        <div className="ml-auto flex flex-wrap gap-2">
          <SearchBox
            value={q}
            onChange={setQ}
            placeholder="Search company, contact…"
          />
          <FilterSelect
            value={category}
            onChange={setCategory}
            all="All categories"
            options={categories}
            label="Category"
          />
        </div>
      </Toolbar>
      <DataTable
        rows={rows}
        rowKey={(l) => l.id}
        resetKey={`${tab}|${q}|${category}`}
        empty={
          <EmptyState
            title="No leads here yet"
            hint="Leads you submit will appear here with their review status."
          />
        }
        columns={[
          {
            key: "c",
            header: "Company Name",
            className:
              "sticky left-0 z-[1] max-w-52 truncate bg-card font-semibold",
            render: (l) => <CompanyName lead={l} />,
          },
          {
            key: "p",
            header: "Contact Person",
            className: "whitespace-nowrap",
            render: (l) => l.contact,
          },
          {
            key: "ph",
            header: "Phone",
            className: "whitespace-nowrap text-muted-foreground",
            render: (l) => l.phone,
          },
          {
            key: "i",
            header: "Category",
            render: (l) => l.category || l.industry || "—",
          },
          { key: "lo", header: "Location", render: (l) => l.location ?? "—" },
          { key: "s", header: "Source", render: (l) => l.source },
          {
            key: "d",
            header: "Submitted",
            className: "whitespace-nowrap text-muted-foreground",
            render: (l) => formatDate(l.resubmittedOn ?? l.uploadedOn),
          },
          {
            key: "st",
            header: "Review Status",
            render: (l) => <StatusBadge status={l.status} />,
          },
          {
            key: "r",
            header: "Admin Remarks",
            className: "min-w-48 text-xs",
            render: (l) => <Remarks l={l} />,
          },
          {
            key: "x",
            header: "Action",
            align: "right",
            render: (l, idx) => (
              <Button
                size="xs"
                variant="outline"
                onClick={() => setOpen({ ...l, sNo: idx + 1 })}
              >
                <Eye /> View Details
              </Button>
            ),
          },
        ]}
      />
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="sm:max-w-lg">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  {open.company?.trim() || open.contact || "Individual Lead"}{" "}
                  <StatusBadge status={open.status} />
                </DialogTitle>
                <DialogDescription>
                  S.No {open.sNo ?? "—"} · submitted{" "}
                  {formatDate(open.resubmittedOn ?? open.uploadedOn)}
                </DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[13px]">
                {(() => {
                  const companyDisabled = isCompanyCountryDisabledCategory(open.category);
                  const naLabel = companyDisabled ? "N/A (Not required)" : "—";
                  return [
                    ["Company / Entity", open.company?.trim() || naLabel],
                    ["Category", open.category],
                    ["Contact Person", open.contact],
                    ["Phone", open.phone],
                    ["Business Email", open.email],
                    ["Country", open.country?.trim() || (companyDisabled ? naLabel : "India")],
                    ["State / City", open.stateCity || open.location || naLabel],
                    ["Company Address", open.companyAddress || naLabel],
                    ["Website", open.website],
                    ["LinkedIn", open.linkedin],
                    ["Description", open.description || open.notes],
                    ["Source", open.source],
                    [
                      "Reviewed On",
                      open.reviewedOn && formatDate(open.reviewedOn),
                    ],
                  ].map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="text-muted-foreground">{k}</dt>
                      <dd className="break-words font-medium">{v || "—"}</dd>
                    </div>
                  ));
                })()}
              </dl>
              <div className="rounded-md bg-muted px-3 py-2 text-xs">
                <div className="mb-1 font-semibold">
                  {open.status === "rejected"
                    ? "Admin Remarks · Rejection reason"
                    : "Admin Remarks"}
                </div>
                <Remarks l={open} />
              </div>
              {open.history?.length > 0 && (
                <div className="text-xs">
                  <div className="mb-1 font-semibold">Rejection history</div>
                  <ul className="space-y-1">
                    {open.history.map((h, i) => (
                      <li
                        key={i}
                        className="rounded bg-tint-red/60 px-2 py-1 text-tint-red-foreground"
                      >
                        {h.reason}
                        {h.rejectedOn ? ` · ${formatDate(h.rejectedOn)}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
      <ExportApprovalDialog {...dialogProps} />
    </Panel>
  );
}
