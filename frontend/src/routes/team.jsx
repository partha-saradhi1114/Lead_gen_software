import { useEffect, useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Eye, ShieldCheck, UserPlus, Users } from "lucide-react";
import { api } from "@/lib/api";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AddMemberDialog } from "@/components/dashboard/QuickActions";
import { DownloadRequestsList } from "@/components/dashboard/DownloadRequestsPanel";
import {
  PerformanceTable,
  PersonCell,
} from "@/components/dashboard/PerformanceTable";
import { useLeadGen } from "@/lib/leadgen/store";
import { getMemberCategory } from "@/lib/leadgen/data";
import { isMasterAdmin } from "@/lib/leadgen/roles";
import { cn } from "@/lib/utils";

function matchesMemberRequest(req, member) {
  if (!req || !member) return false;
  const reqEmail = (req.requestedByEmail || "").toLowerCase().trim();
  const mEmail = (member.email || "").toLowerCase().trim();
  if (reqEmail && mEmail && reqEmail === mEmail) return true;
  const reqName = (req.requestedBy || "").toLowerCase().trim();
  const mName = (member.name || "").toLowerCase().trim();
  return Boolean(reqName && mName && reqName === mName);
}

export default function TeamPage() {
  const { state, dispatch } = useLeadGen();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [open, setOpen] = useState(false);
  const [roleTab, setRoleTab] = useState(() =>
    tabParam && ["bde", "ra", "support"].includes(tabParam) ? tabParam : "bde",
  );
  useEffect(() => {
    if (tabParam && ["bde", "ra", "support"].includes(tabParam)) {
      setRoleTab(tabParam);
    }
  }, [tabParam]);
  const [selectedMember, setSelectedMember] = useState(null);
  const [memberModalTab, setMemberModalTab] = useState("permissions");
  const masterAdmin = isMasterAdmin();

  useEffect(() => {
    api
      .getDownloadRequests()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          dispatch({ type: "hydrate", state: { downloadRequests: list } });
        }
      })
      .catch(() => {});
  }, [dispatch]);

  const downloadRequests = state?.downloadRequests || [];
  const pendingForMember = (m) =>
    downloadRequests.filter(
      (r) => r.status === "pending" && matchesMemberRequest(r, m),
    ).length;

  const bdeTeam = useMemo(
    () =>
      (state.team || []).filter(
        (m) => (m.role || "").trim().toUpperCase() === "BDE",
      ),
    [state.team],
  );

  const supportAdminTeam = useMemo(
    () =>
      (state.team || []).filter((m) =>
        (m.role || "").toLowerCase().includes("support"),
      ),
    [state.team],
  );

  const raTeam = useMemo(
    () =>
      (state.team || []).filter((m) => {
        const lower = (m.role || "").toLowerCase();
        return (
          lower !== "bde" &&
          !lower.includes("admin") &&
          !lower.includes("support")
        );
      }),
    [state.team],
  );

  const displayedTeam =
    roleTab === "bde"
      ? bdeTeam
      : roleTab === "support_admin"
        ? supportAdminTeam
        : raTeam;

  const nameCol = { key: "n", header: "Name", render: (m) => <PersonCell name={m.name} /> };
  const roleCol = {
    key: "r",
    header: "Role",
    render: (m) => {
      const lower = (m.role || "").toLowerCase();
      const tone =
        m.role === "BDE"
          ? "bg-tint-violet text-tint-violet-foreground"
          : lower.includes("support")
            ? "bg-tint-amber text-tint-amber-foreground"
            : "bg-tint-blue text-tint-blue-foreground";
      return (
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}>
          {m.role}
        </span>
      );
    },
  };
  const scopeCol = {
    key: "scope",
    header: "Permissions",
    render: () => (
      <span className="inline-flex items-center rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-800">
        RA + BDE Admin · Download requires Master approval
      </span>
    ),
  };
  const categoryCol = {
    key: "c",
    header: "Category",
    render: (m) => (
      <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
        {getMemberCategory(m)}
      </span>
    ),
  };
  const emailCol = { key: "e", header: "Email", render: (m) => <span className="text-muted-foreground">{m.email}</span> };
  const phoneCol = { key: "p", header: "Phone", render: (m) => <span className="text-muted-foreground">{m.phone || "—"}</span> };
  const statusCol = {
    key: "s",
    header: "Status",
    render: (m) => {
      const isActive = (m.status || "Active").toLowerCase() === "active";
      return (
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
            isActive
              ? "bg-tint-green text-tint-green-foreground"
              : "bg-muted text-muted-foreground",
          )}
        >
          <span className={cn("size-1.5 rounded-full", isActive ? "bg-emerald-500" : "bg-zinc-400")} />
          {m.status || "Active"}
        </span>
      );
    },
  };

  const bdePendingCount = useMemo(
    () => bdeTeam.reduce((sum, m) => sum + pendingForMember(m), 0),
    [bdeTeam, downloadRequests],
  );
  const raPendingCount = useMemo(
    () => raTeam.reduce((sum, m) => sum + pendingForMember(m), 0),
    [raTeam, downloadRequests],
  );
  const supportAdminPendingCount = useMemo(
    () => supportAdminTeam.reduce((sum, m) => sum + pendingForMember(m), 0),
    [supportAdminTeam, downloadRequests],
  );

  const viewCol = {
    key: "view",
    header: "Action",
    align: "right",
    render: (m) => {
      const pending = pendingForMember(m);
      return (
        <div className="flex justify-end">
          <Button
            size="xs"
            variant={pending > 0 ? "default" : "outline"}
            onClick={() => {
              setSelectedMember(m);
              setMemberModalTab("permissions");
            }}
            className={cn(
              "gap-1.5 text-xs",
              pending > 0 && "bg-amber-600 hover:bg-amber-700 text-white",
            )}
          >
            <Eye className="size-3.5" />
            View
            {pending > 0 && (
              <span className="ml-0.5 rounded-full bg-white/25 px-1.5 py-0.2 text-[10px] font-bold">
                {pending}
              </span>
            )}
          </Button>
        </div>
      );
    },
  };

  // BDE tab: show Category + Status (+ View for Master Admin); RA tab: Status (+ View for Master Admin); Support Admin tab: Permissions scope + Status (+ View for Master Admin)
  const bdeColumns = masterAdmin
    ? [nameCol, roleCol, categoryCol, emailCol, phoneCol, statusCol, viewCol]
    : [nameCol, roleCol, categoryCol, emailCol, phoneCol, statusCol];
  const raColumns = masterAdmin
    ? [nameCol, roleCol, emailCol, phoneCol, statusCol, viewCol]
    : [nameCol, roleCol, emailCol, phoneCol, statusCol];
  const supportAdminColumns = masterAdmin
    ? [nameCol, roleCol, scopeCol, emailCol, phoneCol, statusCol, viewCol]
    : [nameCol, roleCol, scopeCol, emailCol, phoneCol, statusCol];

  return (
    <Panel className="h-full">
      <Tabs
        value={roleTab}
        onValueChange={setRoleTab}
        className="flex h-full flex-col gap-0"
      >
        <PanelHeader
          title={`Team Members (${displayedTeam.length})`}
          subtitle={
            roleTab === "bde"
              ? "Business Development Executives (BDE)"
              : roleTab === "support_admin"
                ? "Support Admins (RA + BDE Operations · Download approval required)"
                : "Research Analysts (RA)"
          }
          icon={
            <div className="flex size-8 items-center justify-center rounded-lg bg-tint-green text-tint-green-foreground">
              <Users className="size-4" />
            </div>
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <TabsList className="h-8">
                <TabsTrigger
                  value="bde"
                  onClick={() => setRoleTab("bde")}
                  className="px-3 text-xs gap-1.5"
                >
                  BDE
                  {masterAdmin && bdePendingCount > 0 && (
                    <Badge className="h-4 px-1.5 text-[10px] bg-amber-500 text-white hover:bg-amber-500">
                      {bdePendingCount}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger
                  value="ra"
                  onClick={() => setRoleTab("ra")}
                  className="px-3 text-xs gap-1.5"
                >
                  Research Analyst
                  {masterAdmin && raPendingCount > 0 && (
                    <Badge className="h-4 px-1.5 text-[10px] bg-amber-500 text-white hover:bg-amber-500">
                      {raPendingCount}
                    </Badge>
                  )}
                </TabsTrigger>
                {(masterAdmin || supportAdminTeam.length > 0) && (
                  <TabsTrigger
                    value="support_admin"
                    onClick={() => setRoleTab("support_admin")}
                    className="px-3 text-xs gap-1.5"
                  >
                    Support Admin
                    {masterAdmin && supportAdminPendingCount > 0 && (
                      <Badge className="h-4 px-1.5 text-[10px] bg-amber-500 text-white hover:bg-amber-500">
                        {supportAdminPendingCount}
                      </Badge>
                    )}
                  </TabsTrigger>
                )}
              </TabsList>
              <Button size="sm" onClick={() => setOpen(true)} className="gap-1.5">
                <UserPlus className="size-4" /> Add Team Member
              </Button>
            </div>
          }
        />
        <TabsContent value="bde" className="mt-0 flex-1">
          <PerformanceTable
            rows={bdeTeam}
            rowKey={(m) => m.email}
            columns={bdeColumns}
          />
        </TabsContent>
        <TabsContent value="ra" className="mt-0 flex-1">
          <PerformanceTable
            rows={raTeam}
            rowKey={(m) => m.email}
            columns={raColumns}
          />
        </TabsContent>
        {(masterAdmin || supportAdminTeam.length > 0) && (
          <TabsContent value="support_admin" className="mt-0 flex-1">
            <PerformanceTable
              rows={supportAdminTeam}
              rowKey={(m) => m.email}
              columns={supportAdminColumns}
            />
          </TabsContent>
        )}
      </Tabs>
      <div className="h-2" />
      <AddMemberDialog
        open={open}
        onOpenChange={setOpen}
        defaultRole={
          roleTab === "ra"
            ? "Research Analyst"
            : roleTab === "support_admin" && masterAdmin
              ? "Support Admin"
              : "BDE"
        }
        onMemberAdded={(newRole) => {
          setRoleTab(
            newRole === "Research Analyst"
              ? "ra"
              : newRole === "Support Admin"
                ? "support_admin"
                : "bde",
          );
        }}
      />

      {/* Team Member View & Permission Approval Dialog */}
      <Dialog
        open={Boolean(selectedMember)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setSelectedMember(null);
        }}
      >
        <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" />
              {selectedMember?.name} · Member Details & Permissions
            </DialogTitle>
            <DialogDescription>
              {selectedMember?.role} · {selectedMember?.email}
            </DialogDescription>
          </DialogHeader>

          {selectedMember && (
            <Tabs
              value={memberModalTab}
              onValueChange={setMemberModalTab}
              className="flex-1 min-h-0 flex flex-col"
            >
              <TabsList className="w-fit">
                <TabsTrigger value="permissions" className="gap-1.5 text-xs">
                  Permission Approval
                  {pendingForMember(selectedMember) > 0 && (
                    <Badge className="h-4 px-1.5 text-[10px] bg-amber-500 text-white hover:bg-amber-500">
                      {pendingForMember(selectedMember)}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="profile" className="text-xs">
                  Member Info
                </TabsTrigger>
              </TabsList>

              <TabsContent
                value="permissions"
                className="mt-3 flex-1 overflow-y-auto pr-1"
              >
                <DownloadRequestsList memberFilter={selectedMember} />
              </TabsContent>

              <TabsContent value="profile" className="mt-3">
                <div className="rounded-xl border bg-muted/30 p-4 grid gap-3 sm:grid-cols-2 text-xs">
                  <div>
                    <div className="text-muted-foreground">Full Name</div>
                    <div className="font-semibold text-foreground">
                      {selectedMember.name}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Role</div>
                    <div className="font-semibold text-foreground">
                      {selectedMember.role}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Email</div>
                    <div className="font-semibold text-foreground">
                      {selectedMember.email}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Phone</div>
                    <div className="font-semibold text-foreground">
                      {selectedMember.phone || "—"}
                    </div>
                  </div>
                  {(selectedMember.role || "").toUpperCase() === "BDE" && (
                    <div>
                      <div className="text-muted-foreground">
                        Assigned Category
                      </div>
                      <div className="font-semibold text-foreground">
                        {getMemberCategory(selectedMember)}
                      </div>
                    </div>
                  )}
                  <div>
                    <div className="text-muted-foreground">Status</div>
                    <div className="font-semibold text-foreground">
                      {selectedMember.status || "Active"}
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
