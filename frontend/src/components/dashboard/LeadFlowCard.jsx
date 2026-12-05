import { GitBranch } from "lucide-react";
import { useLocation } from "react-router-dom";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { useLeadGen } from "@/lib/leadgen/store";
import { isConnected, isInterested, normalizeStage } from "@/lib/leadgen/bde";
import {
  STATUS_DISTRIBUTION,
  fmt,
  pct,
} from "@/lib/leadgen/data";
import { FunnelChart } from "./FunnelChart";
import { DonutChart } from "./DonutChart";

const UNREACHABLE_STAGES = new Set([
  "No Answer",
  "Switched Off",
  "Not Reachable",
  "Busy",
  "Call Disconnected",
  "Out of Coverage",
  "Contact Person Unavailable",
  "Wrong Number",
  "Number Does Not Exist",
]);

const NOT_INTERESTED_STAGES = new Set([
  "Connected – Not Interested",
  "Lost",
  "Rejected",
  "Contact Person Changed",
  "Do Not Contact",
  "Duplicate Lead",
  "No Current Requirement",
  "Already Using Competitor",
  "Budget Issue",
  "Invalid Lead",
]);

const FOLLOWUP_STAGES = new Set([
  "Call Back Requested",
  "Follow-up Required",
  "Asked to Contact via WhatsApp",
  "Email Details Requested",
  "Waiting for Response",
  "Processing",
]);

export function LeadFlowCard() {
  const { state, kpis } = useLeadGen();
  const { pathname } = useLocation();
  const canRedirect = pathname !== "/reports";
  const leads = state?.leads || [];

  const total = kpis?.total || leads.length || 0;
  const approved =
    kpis?.approved ?? leads.filter((l) => l.status === "approved").length;

  // Real stage counts from leads across all 36 BDE dispositions & unlocks
  const viewed = leads.filter(
    (l) =>
      Boolean(l.unlocked) ||
      (Array.isArray(l.unlockedBy) && l.unlockedBy.length > 0) ||
      (l.stage &&
        normalizeStage(l.stage) !== "New" &&
        String(l.stage).toLowerCase() !== "uploaded"),
  ).length;

  const connected = leads.filter((l) => isConnected(l.stage)).length;
  const interested = leads.filter((l) => isInterested(l.stage)).length;

  const stages = [
    { label: "Uploaded", value: total },
    { label: "Approved", value: approved },
    { label: "Viewed", value: viewed },
    { label: "Connected", value: connected },
    { label: "Interested", value: interested },
  ];
  const overall = total > 0 ? pct(interested, total) : 0;

  // Dynamic status distribution from real leads
  const stagesCount = {
    connected: 0,
    outOfCoverage: 0,
    interested: 0,
    notInterested: 0,
    followUp: 0,
  };

  leads.forEach((l) => {
    const norm = normalizeStage(l.stage);
    if (!norm || norm === "New" || String(l.stage).toLowerCase() === "uploaded") {
      return;
    }
    if (isInterested(norm)) {
      stagesCount.interested++;
    } else if (NOT_INTERESTED_STAGES.has(norm)) {
      stagesCount.notInterested++;
    } else if (UNREACHABLE_STAGES.has(norm)) {
      stagesCount.outOfCoverage++;
    } else if (FOLLOWUP_STAGES.has(norm)) {
      stagesCount.followUp++;
    } else if (isConnected(norm)) {
      stagesCount.connected++;
    }
  });

  const totalStageLeads = Object.values(stagesCount).reduce((a, b) => a + b, 0);
  const statusData =
    totalStageLeads > 0
      ? [
          {
            key: "connected",
            label: "Connected",
            count: stagesCount.connected,
            percent: Math.round(pct(stagesCount.connected, totalStageLeads)),
            color: "var(--chart-1)",
          },
          {
            key: "ooc",
            label: "Out of Coverage",
            count: stagesCount.outOfCoverage,
            percent: Math.round(pct(stagesCount.outOfCoverage, totalStageLeads)),
            color: "var(--chart-2)",
          },
          {
            key: "interested",
            label: "Interested",
            count: stagesCount.interested,
            percent: Math.round(pct(stagesCount.interested, totalStageLeads)),
            color: "var(--chart-3)",
          },
          {
            key: "notInterested",
            label: "Not Interested",
            count: stagesCount.notInterested,
            percent: Math.round(pct(stagesCount.notInterested, totalStageLeads)),
            color: "var(--chart-4)",
          },
          {
            key: "followUp",
            label: "Follow-up",
            count: stagesCount.followUp,
            percent: Math.round(pct(stagesCount.followUp, totalStageLeads)),
            color: "var(--chart-5)",
          },
        ]
      : STATUS_DISTRIBUTION;

  return (
    <Panel className="h-full" to={canRedirect ? "/reports" : undefined}>
      <PanelHeader
        title="Lead Flow & Status Conversion"
        subtitle="From upload to interested prospect"
        icon={
          <div className="flex size-8 items-center justify-center rounded-lg bg-tint-blue text-tint-blue-foreground">
            <GitBranch className="size-4" />
          </div>
        }
        actions={
          <span className="num hidden rounded-md bg-tint-green px-2 py-1 text-[11px] font-semibold text-tint-green-foreground sm:inline">
            {overall.toFixed(1)}% overall conversion
          </span>
        }
      />
      <div className="grid flex-1 gap-4 px-4 pb-4 pt-1 md:grid-cols-[1.25fr_1fr]">
        <div>
          <div className="mb-2 flex items-center justify-between text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            <span>Lead Funnel</span>
            <span>Drop-off</span>
          </div>
          <FunnelChart stages={stages} />
          <div className="mt-3 grid grid-cols-3 gap-2 border-t pt-3 text-center">
            <div>
              <div className="num text-sm font-bold">
                {pct(approved, total).toFixed(1)}%
              </div>
              <div className="text-[11px] text-muted-foreground">
                Approval rate
              </div>
            </div>
            <div>
              <div className="num text-sm font-bold">
                {pct(connected, viewed || 1).toFixed(1)}%
              </div>
              <div className="text-[11px] text-muted-foreground">
                Connect rate
              </div>
            </div>
            <div>
              <div className="num text-sm font-bold">{fmt(interested)}</div>
              <div className="text-[11px] text-muted-foreground">
                Interested
              </div>
            </div>
          </div>
        </div>
        <div className="border-t pt-3 md:border-l md:border-t-0 md:pl-4 md:pt-0">
          <div className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            BDE Lead Status Distribution
          </div>
          <DonutChart data={statusData} centerLabel="Active leads" />
        </div>
      </div>
    </Panel>
  );
}
