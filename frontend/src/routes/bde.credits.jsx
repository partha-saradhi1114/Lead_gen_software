import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Coins, Gauge, PlusCircle, Wallet } from "lucide-react";
import { toast } from "sonner";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { DataTable, EmptyState } from "@/components/common/DataTable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { useBdeData } from "@/components/bde/useBdeData";
import { UNLOCK_COST } from "@/lib/leadgen/bde";
import { fmt, formatDate, pct } from "@/lib/leadgen/data";
import { useLeadGen } from "@/lib/leadgen/store";

function formatCreditDate(entry) {
  if (entry?.timestamp) {
    const parsed = new Date(entry.timestamp);
    if (!isNaN(parsed.getTime())) {
      const localIso = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
      const timeStr = parsed.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      return (
        <div className="flex flex-col leading-tight">
          <span>{formatDate(localIso)}</span>
          <span className="text-[11px] text-muted-foreground/75">{timeStr}</span>
        </div>
      );
    }
  }
  return formatDate(entry?.on);
}

export default function BdeCredits() {
  const { kpis, log, dispatch, bde } = useBdeData();
  const { state } = useLeadGen();
  const [amount, setAmount] = useState("50");
  const [reason, setReason] = useState("");
  const utilization = Math.round(pct(kpis.used, kpis.allocated));
  const byId = useMemo(
    () => new Map((state.leads || []).map((l) => [String(l.id), l])),
    [state.leads],
  );

  const resolveUsedDetails = (c) => {
    const matched = byId.get(String(c.leadId ?? ""));
    const fromLead = matched?.company || matched?.contact || "";
    const fromTx =
      c.leadCompany && !/^(null|undefined)$/i.test(String(c.leadCompany).trim())
        ? String(c.leadCompany).trim()
        : "";
    const parsedNote = c.note
      ? String(c.note)
          .replace(/^Unlocked\s+lead\s+/i, "")
          .replace(/^Unlocked\s+/i, "")
          .replace(/\s*\(-?\d+\s*credits?\)$/i, "")
          .trim()
      : "";
    const cleanNote =
      parsedNote && !/^(null|undefined|lead null)$/i.test(parsedNote)
        ? parsedNote
        : "";
    return fromLead || fromTx || cleanNote || "Individual Lead";
  };

  const displayLog = useMemo(() => {
    const seenLeadIds = new Set();
    const dedupedByLead = [];
    for (const entry of log || []) {
      if (entry?.kind === "Used" && entry?.leadId) {
        const key = String(entry.leadId);
        if (seenLeadIds.has(key)) continue;
        seenLeadIds.add(key);
      }
      dedupedByLead.push(entry);
    }
    const usedRows = dedupedByLead.filter((e) => e?.kind === "Used");
    if (usedRows.length <= (kpis.used || 0)) {
      return dedupedByLead;
    }
    const seenSameDay = new Set();
    return dedupedByLead.filter((entry) => {
      if (entry?.kind !== "Used") return true;
      const label = resolveUsedDetails(entry).toLowerCase();
      const dayKey = `${entry.on || ""}::${label}`;
      if (seenSameDay.has(dayKey)) return false;
      seenSameDay.add(dayKey);
      return true;
    });
  }, [log, kpis.used, byId]);

  const request = (e) => {
    e.preventDefault();
    const n = Number(amount);
    if (!Number.isInteger(n) || n <= 0)
      return void toast.error("Enter a whole number of credits");
    if (!reason.trim()) return void toast.error("Add a reason for the request");
    dispatch({ type: "bdeRequestCredits", bde, amount: n, reason });
    setReason("");
    toast.success(`Requested ${fmt(n)} credits from the Master Admin`);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link
          to="/bde"
          className="block rounded-xl transition-opacity hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <KpiCard
            label="Credits Allocated"
            value={fmt(kpis.allocated)}
            icon={Wallet}
            tone="blue"
            hint="Set by the Master Admin"
          />
        </Link>
        <Link
          to="/bde/leads"
          className="block rounded-xl transition-opacity hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <KpiCard
            label="Credits Used"
            value={fmt(kpis.used)}
            icon={Coins}
            tone="violet"
            hint={`${UNLOCK_COST} per unlocked contact`}
          />
        </Link>
        <Link
          to="/bde/leads"
          className="block rounded-xl transition-opacity hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <KpiCard
            label="Credits Available"
            value={fmt(kpis.available)}
            icon={PlusCircle}
            tone="green"
            hint={kpis.available < 20 ? "Running low" : "Ready to use"}
            hintTone={kpis.available < 20 ? "down" : "up"}
          />
        </Link>
        <Link
          to="/bde/leads"
          className="block rounded-xl transition-opacity hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <KpiCard
            label="Utilization"
            value={`${utilization}%`}
            icon={Gauge}
            tone="amber"
            hint="Used / allocated"
          />
        </Link>
      </div>
      <div className="grid gap-4 xl:grid-cols-12">
        <Panel className="min-w-0 xl:col-span-8">
          <PanelHeader
            title="Credit activity"
            subtitle="Live log of unlocked contacts, allocations, and top-up requests"
          />
          <div className="flex items-center gap-3 px-4 pb-3">
            <Progress value={utilization} className="h-2" />
            <span className="num whitespace-nowrap text-xs text-muted-foreground">
              {fmt(kpis.used)} / {fmt(kpis.allocated)}
            </span>
          </div>
          <DataTable
            rows={displayLog}
            rowKey={(c) =>
              c.id || `${c.timestamp || c.on}-${c.kind}-${c.leadId ?? c.note}-${displayLog.indexOf(c)}`
            }
            empty={
              <EmptyState
                title="No credit activity yet"
                hint="Unlock a contact from My Leads, or request more credits."
              />
            }
            columns={[
              {
                key: "d",
                header: "Date",
                className: "whitespace-nowrap text-muted-foreground",
                render: (c) => formatCreditDate(c),
              },
              {
                key: "k",
                header: "Type",
                render: (c) => {
                  const isUsed = c.kind === "Used";
                  const isAllocated =
                    c.kind === "Allocated" || c.kind === "Allocation";
                  return (
                    <span
                      className={
                        isUsed
                          ? "font-semibold text-tint-violet-foreground"
                          : isAllocated
                            ? "font-semibold text-emerald-700"
                            : "font-semibold text-primary"
                      }
                    >
                      {isUsed
                        ? "Contact unlocked"
                        : c.kind === "Allocated"
                          ? "Top-up approved"
                          : c.kind === "Allocation"
                            ? "Credits allocated"
                            : "Top-up requested"}
                    </span>
                  );
                },
              },
              {
                key: "x",
                header: "Details",
                className: "max-w-64 truncate",
                render: (c) => {
                  if (c.kind === "Used") {
                    return resolveUsedDetails(c);
                  }
                  if (c.kind === "Allocated") {
                    return `${c.note || "Credit top-up request"} · approved by Master Admin`;
                  }
                  if (c.kind === "Allocation") {
                    return c.note || "Credits allocated by Master Admin";
                  }
                  return `${c.note || "Credit top-up request"} · awaiting Master Admin`;
                },
              },
              {
                key: "a",
                header: "Credits",
                align: "right",
                render: (c) => (
                  <span className="num font-semibold">
                    {c.kind === "Used" ? `−${c.amount}` : `+${c.amount}`}
                  </span>
                ),
              },
            ]}
          />
        </Panel>
        <Panel className="xl:col-span-4">
          <PanelHeader
            title="Request more credits"
            subtitle="Sent to the Master Admin for approval"
          />
          <form onSubmit={request} className="grid gap-3 px-4 pb-4">
            <div className="grid gap-1.5">
              <Label htmlFor="cr-amt">Credits</Label>
              <Input
                id="cr-amt"
                type="number"
                min={1}
                step={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="cr-why">Reason</Label>
              <Textarea
                id="cr-why"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. New campaign leads assigned this week"
              />
            </div>
            <Button type="submit">Send request</Button>
          </form>
        </Panel>
      </div>
    </div>
  );
}
