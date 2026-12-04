import { GitBranch } from "lucide-react";
import { useLocation } from "react-router-dom";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { useLeadGen } from "@/lib/leadgen/store";
import {
  STATUS_DISTRIBUTION,
  fmt,
  pct,
} from "@/lib/leadgen/data";
import { FunnelChart } from "./FunnelChart";
import { DonutChart } from "./DonutChart";

export function LeadFlowCard() {
  const { state, kpis } = useLeadGen();
  const { pathname } = useLocation();
  const canRedirect = pathname !== "/reports";
  const leads = state?.leads || [];

  const total = kpis?.total || leads.length || 0;
  const approved =
    kpis?.approved ?? leads.filter((l) => l.status === "approved").length;

  // Real stage counts from leads
  const viewed = leads.filter(
    (l) => l.stage && l.stage !== "new" && l.stage !== "uploaded",
  ).length;

  const connected = leads.filter((l) =>
    ["connected", "interested", "converted", "follow-up"].includes(
      String(l.stage).toLowerCase(),
    ),
  ).length;

  const interested = leads.filter((l) =>
    ["interested", "converted"].includes(String(l.stage).toLowerCase()),
  ).length;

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
    const s = String(l.stage || "").toLowerCase();
    if (s === "connected") stagesCount.connected++;
    else if (
      s === "out-of-coverage" ||
      s === "out_of_coverage" ||
      s === "temporarily unavailable" ||
      s === "temporarily_unavailable" ||
      s === "temporarily-unavailable"
    )
      stagesCount.outOfCoverage++;
    else if (s === "interested" || s === "converted") stagesCount.interested++;
    else if (
      s === "not interested" ||
      s === "not_interested" ||
      s === "rejected"
    )
      stagesCount.notInterested++;
    else if (
      s === "follow-up" ||
      s === "follow_up" ||
      s === "awaiting response" ||
      s === "awaiting_response" ||
      s === "awaiting-response"
    )
      stagesCount.followUp++;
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
