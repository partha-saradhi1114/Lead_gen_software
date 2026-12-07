import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Check,
  Eye,
  Pencil,
  Power,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import {
  sanitizePersonName,
  validateMemberEmail,
  validateMemberPhone,
  validatePersonName,
} from "@/lib/leadgen/validation";
import { cn } from "@/lib/utils";

const STANDARD_CATEGORIES = [
  "Student/Corporate training",
  "Health camp",
  "Health insurance",
  "Corporate firm",
];

function isMemberActive(m) {
  if (!m) return true;
  if (m.status) return String(m.status).toLowerCase() === "active";
  return m.active !== false;
}

function extractPhoneDigits10(phone = "") {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("91") && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith("0") && digits.length === 11) digits = digits.slice(1);
  return digits.slice(0, 10);
}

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
  const urlTab = searchParams.get("tab");
  const [open, setOpen] = useState(false);
  const masterAdmin = isMasterAdmin();
  const [roleTab, setRoleTab] = useState(() =>
    urlTab === "ra" || (urlTab === "support_admin" && masterAdmin) ? urlTab : "bde",
  );
  useEffect(() => {
    if (urlTab === "ra" || urlTab === "bde") {
      setRoleTab(urlTab);
    } else if (urlTab === "support_admin") {
      setRoleTab(masterAdmin ? "support_admin" : "bde");
    }
  }, [urlTab, masterAdmin]);

  const [selectedMember, setSelectedMember] = useState(null);
  const [memberModalTab, setMemberModalTab] = useState(() =>
    masterAdmin ? "permissions" : "profile",
  );
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editRole, setEditRole] = useState("BDE");
  const [editCategory, setEditCategory] = useState("Student/Corporate training");
  const [editCustomCategory, setEditCustomCategory] = useState("");
  const [editStatus, setEditStatus] = useState("Active");
  const [editPassword, setEditPassword] = useState("");
  const [editAllowDownload, setEditAllowDownload] = useState(false);
  const [editErrors, setEditErrors] = useState({});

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

  const downloadRequests = useMemo(
    () => state?.downloadRequests || [],
    [state?.downloadRequests],
  );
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

  const activeSelectedMember = useMemo(() => {
    if (!selectedMember) return null;
    return (
      (state.team || []).find(
        (m) =>
          (selectedMember.id && m.id === selectedMember.id) ||
          (selectedMember.email &&
            m.email?.toLowerCase() === selectedMember.email.toLowerCase()),
      ) || selectedMember
    );
  }, [selectedMember, state.team]);

  const hydrateEditForm = (member) => {
    if (!member) return;
    const parts = String(member.name || "").trim().split(/\s+/).filter(Boolean);
    setEditFirstName(parts[0] || "");
    setEditLastName(parts.slice(1).join(" "));
    setEditEmail(member.email || "");
    setEditPhone(extractPhoneDigits10(member.phone || ""));
    setEditRole(
      (member.role || "").toLowerCase().includes("support")
        ? "Support Admin"
        : (member.role || "").toLowerCase().includes("research") ||
            (member.role || "").toLowerCase() === "ra"
          ? "Research Analyst"
          : "BDE",
    );
    const cat = getMemberCategory(member);
    if (STANDARD_CATEGORIES.includes(cat)) {
      setEditCategory(cat);
      setEditCustomCategory("");
    } else {
      setEditCategory("Others");
      setEditCustomCategory(cat);
    }
    setEditStatus(isMemberActive(member) ? "Active" : "Inactive");
    setEditPassword("");
    setEditAllowDownload(Boolean(member.allowDownload));
    setEditErrors({});
  };

  const openMemberModal = (member, defaultTab = masterAdmin ? "permissions" : "profile") => {
    setSelectedMember(member);
    setMemberModalTab(masterAdmin ? defaultTab : "profile");
    setIsEditingInfo(false);
    hydrateEditForm(member);
  };

  const toggleActiveStatus = (member) => {
    const currentlyActive = isMemberActive(member);
    const nextStatus = currentlyActive ? "Inactive" : "Active";
    const nextIsActive = !currentlyActive;
    dispatch({
      type: "updateMember",
      id: member.id,
      originalEmail: member.email,
      member: {
        status: nextStatus,
        active: nextIsActive,
      },
    });
    setSelectedMember((prev) =>
      prev ? { ...prev, status: nextStatus, active: nextIsActive } : prev,
    );
    toast.success(
      currentlyActive
        ? `${member.name} has been deactivated`
        : `${member.name} is now active`,
    );
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!activeSelectedMember) return;

    const firstCheck = validatePersonName(editFirstName, "First Name");
    if (!firstCheck.valid) {
      setEditErrors((prev) => ({ ...prev, firstName: firstCheck.error }));
      return void toast.error(firstCheck.error);
    }
    const lastCheck = validatePersonName(editLastName, "Last Name");
    if (!lastCheck.valid) {
      setEditErrors((prev) => ({ ...prev, lastName: lastCheck.error }));
      return void toast.error(lastCheck.error);
    }

    const emailCheck = validateMemberEmail(
      editEmail,
      state.team,
      activeSelectedMember,
    );
    if (!emailCheck.valid) {
      setEditErrors((prev) => ({ ...prev, email: emailCheck.error }));
      return void toast.error(emailCheck.error);
    }

    const phoneCheck = validateMemberPhone(
      editPhone,
      state.team,
      activeSelectedMember,
    );
    if (!phoneCheck.valid) {
      setEditErrors((prev) => ({ ...prev, phone: phoneCheck.error }));
      return void toast.error(phoneCheck.error);
    }

    let resolvedCategory = activeSelectedMember.category || "Student/Corporate training";
    if (editRole === "BDE") {
      if (editCategory === "Others" && !editCustomCategory.trim()) {
        return void toast.error("Please enter a custom category name");
      }
      resolvedCategory =
        editCategory === "Others" ? editCustomCategory.trim() : editCategory;
    }

    const trimmedPwd = editPassword.trim();
    if (trimmedPwd && trimmedPwd.length < 6) {
      setEditErrors((prev) => ({
        ...prev,
        password: "Password must be at least 6 characters",
      }));
      return void toast.error("Password must be at least 6 characters");
    }

    const fullName = `${firstCheck.value} ${lastCheck.value}`.trim();
    const nextIsActive = editStatus.toLowerCase() === "active";

    dispatch({
      type: "updateMember",
      id: activeSelectedMember.id,
      originalEmail: activeSelectedMember.email,
      member: {
        name: fullName,
        firstName: firstCheck.value,
        lastName: lastCheck.value,
        email: emailCheck.email,
        phone: phoneCheck.formatted,
        role: editRole,
        ...(editRole === "BDE"
          ? { category: resolvedCategory, department: resolvedCategory }
          : {}),
        status: editStatus,
        active: nextIsActive,
        ...(masterAdmin ? { allowDownload: editAllowDownload } : {}),
        ...(trimmedPwd ? { password: trimmedPwd } : {}),
      },
    });

    setSelectedMember((prev) =>
      prev
        ? {
            ...prev,
            name: fullName,
            email: emailCheck.email,
            phone: phoneCheck.formatted,
            role: editRole,
            status: editStatus,
            active: nextIsActive,
            ...(masterAdmin ? { allowDownload: editAllowDownload } : {}),
          }
        : prev,
    );
    setEditPassword("");
    setEditErrors({});
    setIsEditingInfo(false);
    toast.success(`Updated ${fullName}'s profile`);
  };

  const nameCol = {
    key: "n",
    header: "Name",
    render: (m) => <PersonCell name={m.name} />,
  };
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
    render: (m) => {
      const isSupport = (m.role || "").toLowerCase().includes("support");
      const prefix = isSupport ? "RA + BDE Admin · " : "";
      return m.allowDownload ? (
        <span className="inline-flex items-center rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
          {prefix}Direct downloads enabled
        </span>
      ) : (
        <span className="inline-flex items-center rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-800">
          {prefix}Download requires Master approval
        </span>
      );
    },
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
  const emailCol = {
    key: "e",
    header: "Email",
    render: (m) => <span className="text-muted-foreground">{m.email}</span>,
  };
  const phoneCol = {
    key: "p",
    header: "Phone",
    render: (m) => (
      <span className="text-muted-foreground">{m.phone || "—"}</span>
    ),
  };
  const statusCol = {
    key: "s",
    header: "Status",
    render: (m) => {
      const isActive = isMemberActive(m);
      return (
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
            isActive
              ? "bg-tint-green text-tint-green-foreground"
              : "bg-muted text-muted-foreground",
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              isActive ? "bg-emerald-500" : "bg-zinc-400",
            )}
          />
          {isActive ? "Active" : "Inactive"}
        </span>
      );
    },
  };

  const countPendingForTeam = (members) =>
    members.reduce(
      (sum, m) =>
        sum +
        downloadRequests.filter(
          (r) => r.status === "pending" && matchesMemberRequest(r, m),
        ).length,
      0,
    );

  const bdePendingCount = useMemo(
    () => countPendingForTeam(bdeTeam),
    [bdeTeam, downloadRequests],
  );
  const raPendingCount = useMemo(
    () => countPendingForTeam(raTeam),
    [raTeam, downloadRequests],
  );
  const supportAdminPendingCount = useMemo(
    () => countPendingForTeam(supportAdminTeam),
    [supportAdminTeam, downloadRequests],
  );

  const viewCol = {
    key: "view",
    header: "Action",
    align: "right",
    render: (m) => {
      const pending = masterAdmin ? pendingForMember(m) : 0;
      return (
        <div className="flex justify-end">
          <Button
            size="xs"
            variant={pending > 0 ? "default" : "outline"}
            onClick={() => openMemberModal(m)}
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

  const bdeColumns = [
    nameCol,
    roleCol,
    categoryCol,
    scopeCol,
    emailCol,
    phoneCol,
    statusCol,
    viewCol,
  ];
  const raColumns = [
    nameCol,
    roleCol,
    scopeCol,
    emailCol,
    phoneCol,
    statusCol,
    viewCol,
  ];
  const supportAdminColumns = [
    nameCol,
    roleCol,
    scopeCol,
    emailCol,
    phoneCol,
    statusCol,
    viewCol,
  ];

  const selectedIsActive = isMemberActive(activeSelectedMember);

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
              ? "Business Development Executives (BDE · Configurable lead downloads)"
              : roleTab === "support_admin"
                ? "Support Admins (RA + BDE Operations · Configurable lead downloads)"
                : "Research Analysts (RA · Configurable lead downloads)"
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
                {masterAdmin && (
                  <TabsTrigger
                    value="support_admin"
                    onClick={() => setRoleTab("support_admin")}
                    className="px-3 text-xs gap-1.5"
                  >
                    Support Admin
                    {supportAdminPendingCount > 0 && (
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
        {masterAdmin && (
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

      {/* Member View, Edit Info, Status & Permission Approval Dialog */}
      <Dialog
        open={Boolean(activeSelectedMember)}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setSelectedMember(null);
            setIsEditingInfo(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <ShieldCheck className="size-4 text-primary" />
              {activeSelectedMember?.name} · Member Details &amp; Permissions
              {activeSelectedMember && (
                <Badge
                  variant={selectedIsActive ? "default" : "secondary"}
                  className={cn(
                    "text-[10px]",
                    selectedIsActive
                      ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
                      : "bg-zinc-200 text-zinc-700 hover:bg-zinc-200",
                  )}
                >
                  {selectedIsActive ? "Active" : "Inactive"}
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>
              {activeSelectedMember?.role} · {activeSelectedMember?.email}
            </DialogDescription>
          </DialogHeader>

          {activeSelectedMember && (
            <Tabs
              value={masterAdmin ? memberModalTab : "profile"}
              onValueChange={(val) => {
                setMemberModalTab(masterAdmin ? val : "profile");
                if (val !== "profile") setIsEditingInfo(false);
              }}
              className="flex-1 min-h-0 flex flex-col"
            >
              <TabsList className="w-fit">
                {masterAdmin && (
                  <TabsTrigger
                    value="permissions"
                    onClick={() => {
                      setMemberModalTab("permissions");
                      setIsEditingInfo(false);
                    }}
                    className="gap-1.5 text-xs"
                  >
                    Permission Approval
                    {pendingForMember(activeSelectedMember) > 0 && (
                      <Badge className="h-4 px-1.5 text-[10px] bg-amber-500 text-white hover:bg-amber-500">
                        {pendingForMember(activeSelectedMember)}
                      </Badge>
                    )}
                  </TabsTrigger>
                )}
                <TabsTrigger
                  value="profile"
                  onClick={() => setMemberModalTab("profile")}
                  className="text-xs"
                >
                  Member Info
                </TabsTrigger>
              </TabsList>

              {masterAdmin && (
                <TabsContent
                  value="permissions"
                  className="mt-3 flex-1 overflow-y-auto pr-1 space-y-3"
                >
                  <label
                    htmlFor="sa-direct-download-toggle"
                    className="flex cursor-pointer items-start gap-2.5 rounded-xl border bg-muted/40 p-3 transition-colors hover:bg-muted/70"
                  >
                    <Checkbox
                      id="sa-direct-download-toggle"
                      checked={Boolean(activeSelectedMember.allowDownload)}
                      onCheckedChange={(checked) => {
                        dispatch({
                          type: "updateMemberDownloadPermission",
                          id: activeSelectedMember.id,
                          email: activeSelectedMember.email,
                          allowDownload: Boolean(checked),
                        });
                      }}
                      className="mt-0.5"
                    />
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-foreground">
                        Enable Direct Lead Downloads (Skip Approval)
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        When enabled, {activeSelectedMember.name} can download leads
                        immediately without waiting for Master Admin approval each time.
                      </p>
                    </div>
                  </label>

                  <DownloadRequestsList memberFilter={activeSelectedMember} />
                </TabsContent>
              )}

              <TabsContent
                value="profile"
                className="mt-3 flex-1 overflow-y-auto pr-1 space-y-3"
              >
                {!isEditingInfo ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        Update profile details or deactivate account access at any time.
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="xs"
                          variant={selectedIsActive ? "outline" : "default"}
                          onClick={() => toggleActiveStatus(activeSelectedMember)}
                          className={cn(
                            "gap-1 text-xs",
                            selectedIsActive
                              ? "border-red-200 text-red-700 hover:bg-red-50"
                              : "bg-emerald-600 hover:bg-emerald-700 text-white",
                          )}
                        >
                          <Power className="size-3.5" />
                          {selectedIsActive ? "Deactivate" : "Activate"}
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            hydrateEditForm(activeSelectedMember);
                            setIsEditingInfo(true);
                          }}
                          className="gap-1 text-xs"
                        >
                          <Pencil className="size-3.5" />
                          Edit Info
                        </Button>
                      </div>
                    </div>

                    <div className="rounded-xl border bg-muted/30 p-4 grid gap-3 sm:grid-cols-2 text-xs">
                      <div>
                        <div className="text-muted-foreground">Full Name</div>
                        <div className="font-semibold text-foreground">
                          {activeSelectedMember.name}
                        </div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Role</div>
                        <div className="font-semibold text-foreground">
                          {activeSelectedMember.role}
                        </div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Email</div>
                        <div className="font-semibold text-foreground">
                          {activeSelectedMember.email}
                        </div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Phone</div>
                        <div className="font-semibold text-foreground">
                          {activeSelectedMember.phone || "—"}
                        </div>
                      </div>
                      {(activeSelectedMember.role || "").toUpperCase() === "BDE" && (
                        <div>
                          <div className="text-muted-foreground">
                            Assigned Category
                          </div>
                          <div className="font-semibold text-foreground">
                            {getMemberCategory(activeSelectedMember)}
                          </div>
                        </div>
                      )}
                      <div>
                        <div className="text-muted-foreground">Status</div>
                        <div className="font-semibold text-foreground">
                          {selectedIsActive ? "Active" : "Inactive"}
                        </div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Lead Downloads</div>
                        <div className="font-semibold text-foreground">
                          {activeSelectedMember.allowDownload
                            ? "Direct Downloads Enabled"
                            : "Master Approval Required"}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <form onSubmit={handleSaveEdit} autoComplete="off" className="space-y-3 rounded-xl border bg-muted/20 p-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="edit-first-name" className="text-xs">
                          First Name
                        </Label>
                        <Input
                          id="edit-first-name"
                          value={editFirstName}
                          onChange={(e) => {
                            const val = sanitizePersonName(e.target.value);
                            setEditFirstName(val);
                            setEditErrors((p) => ({ ...p, firstName: undefined }));
                          }}
                          className={cn("h-8 text-xs", editErrors.firstName && "border-destructive")}
                        />
                        {editErrors.firstName && (
                          <p className="text-[11px] text-destructive">{editErrors.firstName}</p>
                        )}
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="edit-last-name" className="text-xs">
                          Last Name
                        </Label>
                        <Input
                          id="edit-last-name"
                          value={editLastName}
                          onChange={(e) => {
                            const val = sanitizePersonName(e.target.value);
                            setEditLastName(val);
                            setEditErrors((p) => ({ ...p, lastName: undefined }));
                          }}
                          className={cn("h-8 text-xs", editErrors.lastName && "border-destructive")}
                        />
                        {editErrors.lastName && (
                          <p className="text-[11px] text-destructive">{editErrors.lastName}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="edit-email" className="text-xs">
                          Email / Gmail
                        </Label>
                        <Input
                          id="edit-email"
                          type="email"
                          autoComplete="off"
                          value={editEmail}
                          onChange={(e) => {
                            setEditEmail(e.target.value);
                            setEditErrors((p) => ({ ...p, email: undefined }));
                          }}
                          className={cn("h-8 text-xs", editErrors.email && "border-destructive")}
                        />
                        {editErrors.email && (
                          <p className="text-[11px] text-destructive">{editErrors.email}</p>
                        )}
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="edit-phone" className="text-xs">
                          Mobile Number
                        </Label>
                        <div className="flex items-stretch">
                          <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-2 text-xs font-semibold text-muted-foreground">
                            +91
                          </span>
                          <Input
                            id="edit-phone"
                            type="tel"
                            inputMode="numeric"
                            maxLength={10}
                            value={editPhone}
                            onChange={(e) => {
                              setEditPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                              setEditErrors((p) => ({ ...p, phone: undefined }));
                            }}
                            className={cn(
                              "h-8 rounded-l-none text-xs",
                              editErrors.phone && "border-destructive",
                            )}
                          />
                        </div>
                        {editErrors.phone && (
                          <p className="text-[11px] text-destructive">{editErrors.phone}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="edit-role" className="text-xs">
                          Role
                        </Label>
                        <Select value={editRole} onValueChange={setEditRole}>
                          <SelectTrigger id="edit-role" className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="BDE">BDE</SelectItem>
                            <SelectItem value="Research Analyst">Research Analyst</SelectItem>
                            {masterAdmin && (
                              <SelectItem value="Support Admin">Support Admin</SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="edit-status" className="text-xs">
                          Status
                        </Label>
                        <Select value={editStatus} onValueChange={setEditStatus}>
                          <SelectTrigger id="edit-status" className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Active">Active</SelectItem>
                            <SelectItem value="Inactive">Inactive</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {editRole === "BDE" && (
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label htmlFor="edit-category" className="text-xs">
                            Assigned Category
                          </Label>
                          <Select
                            value={editCategory}
                            onValueChange={(v) => {
                              setEditCategory(v);
                              if (v !== "Others") setEditCustomCategory("");
                            }}
                          >
                            <SelectTrigger id="edit-category" className="h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {STANDARD_CATEGORIES.map((c) => (
                                <SelectItem key={c} value={c}>
                                  {c}
                                </SelectItem>
                              ))}
                              <SelectItem value="Others">Others</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        {editCategory === "Others" && (
                          <div className="space-y-1">
                            <Label htmlFor="edit-custom-category" className="text-xs">
                              Custom Category
                            </Label>
                            <Input
                              id="edit-custom-category"
                              value={editCustomCategory}
                              onChange={(e) => setEditCustomCategory(e.target.value)}
                              placeholder="Custom category"
                              className="h-8 text-xs"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    <div className="space-y-1">
                      <Label htmlFor="edit-password" className="text-xs">
                        New Password (optional)
                      </Label>
                      <Input
                        id="edit-password"
                        type="password"
                        autoComplete="new-password"
                        value={editPassword}
                        onChange={(e) => {
                          setEditPassword(e.target.value);
                          setEditErrors((p) => ({ ...p, password: undefined }));
                        }}
                        placeholder="Leave blank to keep existing password"
                        className={cn("h-8 text-xs", editErrors.password && "border-destructive")}
                      />
                      {editErrors.password && (
                        <p className="text-[11px] text-destructive">{editErrors.password}</p>
                      )}
                    </div>

                    {masterAdmin && (
                      <label
                        htmlFor="edit-allow-download"
                        className="flex cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 py-2 text-xs"
                      >
                        <Checkbox
                          id="edit-allow-download"
                          checked={editAllowDownload}
                          onCheckedChange={(checked) => setEditAllowDownload(Boolean(checked))}
                        />
                        <span className="font-medium">
                          Enable Direct Lead Downloads (Skip Approval)
                        </span>
                      </label>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          hydrateEditForm(activeSelectedMember);
                          setIsEditingInfo(false);
                        }}
                        className="gap-1"
                      >
                        <X className="size-3.5" /> Cancel
                      </Button>
                      <Button type="submit" size="xs" className="gap-1">
                        <Check className="size-3.5" /> Save Changes
                      </Button>
                    </div>
                  </form>
                )}
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
