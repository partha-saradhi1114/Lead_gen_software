import { useState, useMemo, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Check,
  PhoneCall,
  Users,
  ShieldAlert,
  ArrowRight,
  ExternalLink,
  Eye,
  CheckCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TabPills, Toolbar } from "@/components/common/Toolbar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getNotificationsForUser,
  getStoredReadNotificationIds,
  saveStoredReadNotificationIds,
  markNotificationsAsRead,
  isNotificationRead,
} from "@/lib/leadgen/data";
import { api } from "@/lib/api";
import { useLeadGen } from "@/lib/leadgen/store";
import { getStoredUser, isSupportAdmin } from "@/lib/leadgen/roles";
import { DownloadRequestsList } from "@/components/dashboard/DownloadRequestsPanel";

const TONE_CLASSES = {
  red: "border-red-300 bg-red-50/80 text-red-900 dark:bg-red-950/20",
  amber: "border-amber-300 bg-amber-50/80 text-amber-900 dark:bg-amber-950/20",
  blue: "border-blue-200 bg-blue-50/60 text-blue-900 dark:bg-blue-950/20",
  green: "border-emerald-200 bg-emerald-50/60 text-emerald-900 dark:bg-emerald-950/20",
};

function getAdminNotificationMeta(n) {
  if (!n) return null;
  if (n.actionUrl || n.actionLabel || n.category) {
    return {
      category: n.category || "Operations Alert",
      actionLabel: n.actionLabel || "Open",
      actionUrl: n.actionUrl || "/notifications",
      description:
        n.message ||
        n.title ||
        "Operational notification regarding leads, credits, or team activity.",
    };
  }
  const title = n.title || "";
  const titleLower = title.toLowerCase();

  if (
    titleLower.includes("download") ||
    n.type === "download_request" ||
    n.type === "download_approved" ||
    n.type === "download_rejected"
  ) {
    return {
      category: "Download Governance",
      actionLabel: n.type === "download_request" ? "Review Request" : "Open Reports",
      actionUrl: n.type === "download_request" ? "/notifications?tab=downloads" : "/reports",
      description: n.message || n.title,
    };
  }

  if (
    titleLower.includes("awaiting review") ||
    titleLower.includes("uploaded by") ||
    titleLower.includes("resubmitted")
  ) {
    return {
      category: "Leads Review",
      actionLabel: "Review Leads",
      actionUrl: "/leads-review",
      description:
        n.message ||
        "New uploaded or resubmitted leads are awaiting verification and review.",
    };
  }

  if (titleLower.includes("credit top-up") || titleLower.includes("top-up request")) {
    return {
      category: "Credit Management",
      actionLabel: "Approve Top-Up",
      actionUrl: "/credits",
      description:
        n.message ||
        "A BDE requested a credit top-up for sales outreach.",
    };
  }

  if (titleLower.includes("credit") || titleLower.includes("used")) {
    return {
      category: "Credit Alert",
      actionLabel: "View Credits",
      actionUrl: "/credits",
      description:
        n.message ||
        "Review BDE credit usage and replenish allocations if needed.",
    };
  }

  if (titleLower.includes("overdue") || titleLower.includes("follow-up")) {
    return {
      category: "Operations Alert",
      actionLabel: "View Operations",
      actionUrl: "/operations",
      description:
        n.message ||
        "Scheduled client follow-ups require review in Operations.",
    };
  }

  if (titleLower.includes("interested") || titleLower.includes("converted") || titleLower.includes("team")) {
    return {
      category: "Pipeline Activity",
      actionLabel: "View Operations",
      actionUrl: "/operations",
      description:
        n.message ||
        "Sales pipeline update recorded by a BDE.",
    };
  }

  return {
    category: "System Activity",
    actionLabel: "View Details",
    actionUrl: "/notifications",
    description:
      n.message ||
      "Administrative system notification regarding operations, leads, or team activities.",
  };
}

export default function AdminNotificationsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { state, dispatch } = useLeadGen();
  const storedUser = getStoredUser();
  const supportAdmin = isSupportAdmin(storedUser);
  const userKey = (storedUser?.email || storedUser?.name || "admin")
    .trim()
    .toLowerCase();
  const [tab, setTab] = useState(() =>
    searchParams.get("tab") === "downloads" ? "downloads" : "all",
  );
  const [readSet, setReadSet] = useState(() => getStoredReadNotificationIds());
  const [selectedNotification, setSelectedNotification] = useState(null);

  useEffect(() => {
    api
      .getNotifications?.()
      .then((res) => {
        if (Array.isArray(res?.notifications) && res.notifications.length > 0) {
          dispatch({
            type: "hydrate",
            state: { notifications: res.notifications },
          });
        }
      })
      .catch(() => {});
  }, [dispatch]);

  useEffect(() => {
    if (searchParams.get("tab") === "downloads") {
      setTab("downloads");
    }
  }, [searchParams]);

  const pendingDownloadCount = useMemo(
    () =>
      (state?.downloadRequests || []).filter((r) => r.status === "pending")
        .length,
    [state?.downloadRequests],
  );

  const notifications = useMemo(() => {
    return getNotificationsForUser(
      supportAdmin ? "support_admin" : "admin",
      storedUser?.name || "Sriram",
      state?.notifications,
      storedUser?.email,
    );
  }, [supportAdmin, storedUser?.name, storedUser?.email, state?.notifications]);

  useEffect(() => {
    const handleReadChange = () => {
      setReadSet(getStoredReadNotificationIds());
    };
    window.addEventListener(
      "leadgen_notifications_read_change",
      handleReadChange,
    );
    return () => {
      window.removeEventListener(
        "leadgen_notifications_read_change",
        handleReadChange,
      );
    };
  }, []);

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      const isUrgent =
        n.tone === "red" ||
        n.urgent ||
        (n.title && n.title.toLowerCase().includes("immediate"));
      if (tab === "urgent") return isUrgent;
      if (tab === "unread")
        return !isNotificationRead(n, readSet, storedUser);
      return true;
    });
  }, [notifications, tab, readSet, storedUser]);

  const unreadCount = useMemo(
    () =>
      notifications.filter((n) => !isNotificationRead(n, readSet, storedUser))
        .length,
    [notifications, readSet, storedUser],
  );

  const markAllRead = () => {
    if (unreadCount === 0) return;
    const allIds = notifications.map((n) => n.id);
    const updated = markNotificationsAsRead(allIds);
    setReadSet(new Set(updated));
    api.markNotificationsRead?.(allIds, userKey).catch(() => {});
    toast.success("All admin notifications marked as read");
  };

  const markOneRead = (id, showToast = false) => {
    const updated = markNotificationsAsRead([id]);
    setReadSet(new Set(updated));
    api.markNotificationsRead?.([id], userKey).catch(() => {});
    if (showToast) {
      toast.success("Notification marked as read");
    }
  };

  const markOneUnread = (id) => {
    const current = getStoredReadNotificationIds();
    current.delete(String(id));
    saveStoredReadNotificationIds(current);
    setReadSet(new Set(current));
    toast.info("Marked as unread");
  };

  const handleOpenNotification = (n) => {
    // When opening the notification, mark it as read so the notification number
    // immediately decreases in both the bell icon and notification panel!
    if (!isNotificationRead(n, readSet, storedUser)) {
      markOneRead(n.id, false);
    }
    setSelectedNotification(n);
  };

  const activeMeta = selectedNotification
    ? getAdminNotificationMeta(selectedNotification)
    : null;

  const isSelectedRead = selectedNotification
    ? isNotificationRead(selectedNotification, readSet, storedUser)
    : false;

  const isSelectedUrgent = selectedNotification
    ? selectedNotification.tone === "red" ||
      selectedNotification.urgent ||
      (selectedNotification.title &&
        selectedNotification.title.toLowerCase().includes("immediate"))
    : false;

  return (
    <Panel>
      <PanelHeader
        title="Admin Notifications & Activity"
        subtitle="Operational notifications, system alerts, and team reminders"
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="xs"
              disabled={unreadCount === 0}
              onClick={markAllRead}
              className="gap-1.5 text-xs"
            >
              <Check className="size-3.5" /> Mark all read
            </Button>
          </div>
        }
      />

      <Toolbar>
        <TabPills
          value={tab}
          onChange={setTab}
          tabs={[
            {
              key: "all",
              label: "All Notifications",
              count: notifications.length,
            },
            {
              key: "urgent",
              label: "Urgent Alerts",
              count: notifications.filter(
                (n) =>
                  n.tone === "red" ||
                  n.urgent ||
                  (n.title && n.title.toLowerCase().includes("immediate")),
              ).length,
            },
            {
              key: "unread",
              label: "Unread",
              count: notifications.filter(
                (n) => !isNotificationRead(n, readSet, storedUser),
              ).length,
            },
            {
              key: "downloads",
              label: "Download Requests",
              count: pendingDownloadCount,
            },
          ]}
        />
      </Toolbar>

      <div className="p-4 space-y-3">
        {tab === "downloads" ? (
          <DownloadRequestsList />
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground text-sm">
            <Bell className="mx-auto size-8 text-muted-foreground/50 mb-2" />
            No notifications in this category.
          </div>
        ) : (
          filtered.map((n) => {
            const isRead = isNotificationRead(n, readSet, storedUser);
            const isUrgent =
              n.tone === "red" ||
              n.urgent ||
              (n.title && n.title.toLowerCase().includes("immediate"));
            const meta = getAdminNotificationMeta(n);

            return (
              <div
                key={n.id}
                role="button"
                tabIndex={0}
                onClick={() => handleOpenNotification(n)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleOpenNotification(n);
                  }
                }}
                className={`group relative rounded-xl border p-4 transition-all shadow-xs cursor-pointer select-none hover:shadow-md hover:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 ${
                  isUrgent
                    ? "border-red-300 bg-red-50/70 dark:bg-red-950/20"
                    : isRead
                      ? "border-border/60 bg-muted/20 opacity-80"
                      : "border-border bg-card hover:bg-muted/10"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex size-8 shrink-0 items-center justify-center rounded-lg mt-0.5 ${
                        isUrgent
                          ? "bg-red-600 text-white shadow-xs"
                          : n.tone === "amber"
                            ? "bg-amber-500 text-white"
                            : "bg-primary/10 text-primary"
                      }`}
                    >
                      {isUrgent ? (
                        <ShieldAlert className="size-4" />
                      ) : n.tone === "amber" ? (
                        <AlertTriangle className="size-4" />
                      ) : (
                        <Bell className="size-4" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-foreground leading-snug group-hover:text-primary transition-colors">
                          {n.title}
                        </span>

                        {isUrgent && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 border border-red-300 px-2 py-0.5 text-[10px] font-bold text-red-700">
                            Action Needed
                          </span>
                        )}

                        {!isRead && (
                          <span className="size-2 rounded-full bg-destructive animate-pulse" />
                        )}
                      </div>

                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                        {meta.description}
                      </p>

                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground/80 pt-1">
                        <Clock className="size-3" />
                        <span>{n.time || "Recent"}</span>
                        <span>·</span>
                        <span className="font-medium text-foreground/70">
                          {meta.category}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="xs"
                      variant={isRead ? "outline" : "default"}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenNotification(n);
                      }}
                      className="gap-1 text-xs cursor-pointer shadow-xs"
                    >
                      <span>Open</span>
                      <ArrowRight className="size-3" />
                    </Button>

                    {!isRead ? (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          markOneRead(n.id, true);
                        }}
                        className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        Dismiss
                      </Button>
                    ) : (
                      <Badge
                        variant="outline"
                        className="text-[10px] font-normal text-muted-foreground"
                      >
                        Read
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Notification Details Dialog (Opens when clicking any notification) */}
      <Dialog
        open={!!selectedNotification}
        onOpenChange={(open) => {
          if (!open) setSelectedNotification(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2 mb-1">
              {isSelectedUrgent ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-100 border border-red-300 px-2.5 py-0.5 text-xs font-bold text-red-700">
                  <ShieldAlert className="size-3.5" /> Action Needed
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 border border-primary/20 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  <Bell className="size-3.5" /> {activeMeta?.category || "Notification"}
                </span>
              )}
              {isSelectedRead && (
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <CheckCheck className="size-3.5 text-emerald-600" /> Read
                </span>
              )}
            </div>
            <DialogTitle className="text-base font-bold text-foreground leading-snug">
              {selectedNotification?.title}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground flex items-center gap-1.5 pt-1">
              <Clock className="size-3" />
              <span>{selectedNotification?.time || "Recent"}</span>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="rounded-lg border bg-muted/30 p-3 text-xs leading-relaxed text-foreground">
              {activeMeta?.description}
            </div>
          </div>

          <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-between sm:space-x-2 gap-2">
            <div>
              {isSelectedRead ? (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    if (selectedNotification) {
                      markOneUnread(selectedNotification.id);
                    }
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  Mark as unread
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    if (selectedNotification) {
                      markOneRead(selectedNotification.id, true);
                    }
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  Mark as read
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedNotification(null)}
              >
                Close
              </Button>

              {activeMeta?.actionUrl && (
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() => {
                    const url = activeMeta.actionUrl;
                    setSelectedNotification(null);
                    if (url !== "/notifications") {
                      navigate(url);
                    }
                  }}
                >
                  <span>{activeMeta.actionLabel}</span>
                  <ArrowRight className="size-3.5" />
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
