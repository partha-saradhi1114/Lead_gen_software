import { useEffect, useState, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CalendarClock,
  PhoneCall,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Users,
  Search,
  Building2,
  Calendar,
} from "lucide-react";
import { toast } from "sonner";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { CompanyName } from "@/components/common/CompanyName";
import { AssignedBdesCell } from "@/components/common/AssignedBdesCell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLeadGen } from "@/lib/leadgen/store";
import { isConnected, isInterested } from "@/lib/leadgen/bde";
import { formatDate, getAssignedBdeList } from "@/lib/leadgen/data";

export default function OperationsPage() {
  const { state, dispatch } = useLeadGen();
  const [searchParams] = useSearchParams();
  const urlStage = searchParams.get("stage");
  const boardRef = useRef(null);
  const [bdeFilter, setBdeFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState(() =>
    ["all", "connected", "interested", "follow-up"].includes(urlStage)
      ? urlStage
      : "all",
  );

  useEffect(() => {
    if (["all", "connected", "interested", "follow-up"].includes(urlStage)) {
      setActiveTab(urlStage);
    }
  }, [urlStage]);

  const leads = state.leads || [];
  const bdes = state.bdes || [];

  const remindedLeadIds = useMemo(() => {
    const leadMap = new Map((state.leads || []).map((l) => [String(l.id), l]));
    const set = new Set();
    for (const l of state.leads || []) {
      if (l?.adminReminded && !l?.followUpDone) {
        set.add(String(l.id));
      }
    }
    for (const a of state.assignments || []) {
      if (a?.adminReminded && !a?.followUp?.done) {
        set.add(String(a.leadId));
      }
    }
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        const stored = JSON.parse(
          localStorage.getItem("leadgen_admin_reminded_leads") || "{}",
        );
        for (const id of Object.keys(stored || {})) {
          const matchedLead = leadMap.get(String(id));
          if (!matchedLead?.followUpDone) {
            set.add(String(id));
          }
        }
      }
    } catch {
      // ignore storage errors
    }
    return set;
  }, [state.leads, state.assignments]);

  const selectOperationsStage = (stage) => {
    setActiveTab(stage);
    boardRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  };

  const pipelineLeads = useMemo(() => {
    return (state.leads || [])
      .filter((l) => {
        const assignees = getAssignedBdeList(l);
        const isAssigned = Boolean(assignees.length > 0 || l.assignedTo);
        const matchesBde =
          bdeFilter === "all" ||
          assignees.some((b) => b.toLowerCase() === bdeFilter.toLowerCase());
        const matchesSearch =
          !searchTerm ||
          (l.company || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
          (l.contact || "").toLowerCase().includes(searchTerm.toLowerCase());
        return isAssigned && matchesBde && matchesSearch;
      })
      .sort((a, b) => {
        const ta = a.assignedAt || a.assignedOn || "";
        const tb = b.assignedAt || b.assignedOn || "";
        if (ta !== tb) return ta > tb ? -1 : 1;
        return 0;
      });
  }, [state.leads, bdeFilter, searchTerm]);

  const isFollowUpLead = (l) => {
    const stageLower = String(l.stage || "").toLowerCase();
    return (
      [
        "follow-up",
        "follow_up",
        "followup",
        "follow-up required",
        "call back requested",
      ].includes(stageLower) || Boolean(l.followUpDate)
    );
  };

  // Filter leads that have follow-ups or are assigned to BDEs
  const followUpLeads = useMemo(() => {
    return pipelineLeads.filter((l) => {
      if (activeTab === "all") return true;
      if (activeTab === "connected") return isConnected(l.stage);
      if (activeTab === "interested") return isInterested(l.stage);
      return isFollowUpLead(l);
    });
  }, [pipelineLeads, activeTab]);

  // Operational metrics
  const connectedCount = leads.filter((l) => isConnected(l.stage)).length;
  const interestedCount = leads.filter((l) => isInterested(l.stage)).length;
  const followUpCount = leads.filter(isFollowUpLead).length;

  const activePipelineCount = pipelineLeads.length;

  return (
    <div className="space-y-4">
      {/* Top Operations KPI summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div
          role="button"
          tabIndex={0}
          onClick={() => selectOperationsStage("all")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              selectOperationsStage("all");
            }
          }}
          className={`rounded-xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            activeTab === "all" ? "border-primary/50 ring-2 ring-primary/15" : ""
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <CalendarClock className="size-4 text-primary" /> Active Pipeline
          </div>
          <div className="mt-2 text-2xl font-bold text-foreground">
            {activePipelineCount}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => selectOperationsStage("connected")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              selectOperationsStage("connected");
            }
          }}
          className={`rounded-xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            activeTab === "connected"
              ? "border-emerald-400 ring-2 ring-emerald-400/30"
              : ""
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <PhoneCall className="size-4 text-emerald-500" /> Connected Leads
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600">
            {connectedCount}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => selectOperationsStage("interested")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              selectOperationsStage("interested");
            }
          }}
          className={`rounded-xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            activeTab === "interested"
              ? "border-blue-400 ring-2 ring-blue-400/30"
              : ""
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <CheckCircle2 className="size-4 text-blue-500" /> Interested
            Prospects
          </div>
          <div className="mt-2 text-2xl font-bold text-blue-600">
            {interestedCount}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => selectOperationsStage("follow-up")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              selectOperationsStage("follow-up");
            }
          }}
          className={`rounded-xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            activeTab === "follow-up"
              ? "border-amber-400 ring-2 ring-amber-400/30"
              : ""
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <Clock className="size-4 text-amber-500" /> Scheduled Follow-ups
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-600">
            {followUpCount}
          </div>
        </div>
      </div>

      {/* Main Operations Follow-up Board */}
      <Panel id="operations-board" ref={boardRef}>
        <PanelHeader
          title="Daily Call Operations & Follow-ups"
          subtitle="Manage active BDE outreach schedules, call logs, and client conversions"
          icon={
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CalendarClock className="size-4" />
            </div>
          }
          actions={
            <div className="flex items-center gap-2">
              <Select value={bdeFilter} onValueChange={setBdeFilter}>
                <SelectTrigger className="w-40 text-xs">
                  <SelectValue placeholder="All BDEs" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="text-xs">
                    All BDEs
                  </SelectItem>
                  {bdes.map((b) => (
                    <SelectItem key={b.name} value={b.name} className="text-xs">
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          }
        />

        {/* Search & Status Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-2.5 top-2 size-4 text-muted-foreground" />
            <Input
              placeholder="Search company or contact..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {activeTab !== "all" && (
              <Button
                variant="outline"
                size="xs"
                onClick={() => setActiveTab("all")}
                className="h-7 text-[11px]"
              >
                Show All
              </Button>
            )}
            <span className="text-muted-foreground">Showing:</span>
            <Badge variant="outline" className="font-semibold">
              {followUpLeads.length} active leads
            </Badge>
          </div>
        </div>

        {/* Lead Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-muted/40 font-semibold text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Company & Contact</th>
                <th className="px-3 py-3">Assigned BDE</th>
                <th className="px-3 py-3">Current Stage</th>
                <th className="px-3 py-3">Follow-up Date</th>
                <th className="px-3 py-3">Notes & Activity</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {followUpLeads.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-muted-foreground"
                  >
                    No active call schedules found for this filter.
                  </td>
                </tr>
              ) : (
                followUpLeads.map((lead) => {
                  const isReminded = remindedLeadIds.has(String(lead.id));
                  const assignees = getAssignedBdeList(lead);
                  return (
                  <tr
                    key={lead.id}
                    className="transition-colors hover:bg-muted/30"
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-foreground">
                        <CompanyName lead={lead} />
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {lead.contact} · {lead.location || "Hyderabad"}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-medium text-foreground">
                      <AssignedBdesCell
                        assignees={assignees}
                        tone="secondary"
                        showIcon={false}
                      />
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                          isInterested(lead.stage)
                            ? "bg-blue-50 text-blue-700 border border-blue-200"
                            : isConnected(lead.stage)
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : String(lead.stage || "").toLowerCase().includes("out of coverage") ||
                                  String(lead.stage || "").toLowerCase().includes("wrong") ||
                                  String(lead.stage || "").toLowerCase().includes("invalid")
                                ? "bg-red-50 text-red-700 border border-red-200"
                                : "bg-slate-100 text-slate-700 border border-slate-200"
                        }`}
                      >
                        {lead.stage || "New"}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="size-3.5 text-muted-foreground/70" />
                        {lead.followUpDate
                          ? formatDate(lead.followUpDate)
                          : "No date set"}
                      </div>
                    </td>
                    <td className="max-w-xs truncate px-3 py-3 text-muted-foreground">
                      {lead.notes || "No call notes logged yet."}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="xs"
                        variant={isReminded ? "secondary" : "outline"}
                        disabled={isReminded}
                        className="gap-1 text-[11px]"
                        onClick={() => {
                          if (isReminded) return;
                          const targets =
                            assignees.length > 0
                              ? assignees
                              : [lead.assignedName].filter(Boolean);
                          if (targets.length === 0) {
                            dispatch({
                              type: "bdeRemindCall",
                              leadId: lead.id,
                              bde: lead.assignedName,
                              company: lead.company,
                              contact: lead.contact,
                              notes: lead.notes,
                              followUpDate: lead.followUpDate,
                            });
                          } else {
                            for (const bdeName of targets) {
                              dispatch({
                                type: "bdeRemindCall",
                                leadId: lead.id,
                                bde: bdeName,
                                company: lead.company,
                                contact: lead.contact,
                                notes: lead.notes,
                                followUpDate: lead.followUpDate,
                              });
                            }
                          }
                          toast.success(
                            `Follow-up reminder sent to ${targets.join(", ") || "team"}`,
                          );
                        }}
                      >
                        {isReminded ? (
                          <>
                            <CheckCircle2 className="size-3 text-emerald-600" /> Reminded
                          </>
                        ) : (
                          <>
                            <PhoneCall className="size-3" /> Remind BDE
                          </>
                        )}
                      </Button>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
