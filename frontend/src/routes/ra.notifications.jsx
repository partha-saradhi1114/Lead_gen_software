import { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Check,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { Button } from "@/components/ui/button";
import { TabPills, Toolbar } from "@/components/common/Toolbar";
import {
  getNotificationsForUser,
  getStoredReadNotificationIds,
  markNotificationsAsRead,
  isNotificationRead,
} from "@/lib/leadgen/data";
import { api } from "@/lib/api";
import { getStoredUser } from "@/lib/leadgen/roles";
import { useLeadGen } from "@/lib/leadgen/store";
import { useRaData } from "@/components/ra/useRaData";

function actionTargetFor(n) {
  if (n.actionUrl) {
    return { to: n.actionUrl, label: n.actionLabel || "View Details" };
  }
  const text = `${n.title || ""} ${n.message || ""}`.toLowerCase();
  if (text.includes("reject") || n.tone === "red") {
    return { to: "/ra/rejected", label: "Review Rejected" };
  }
  if (text.includes("approv") || text.includes("review")) {
    return { to: "/ra/status", label: "Approval Status" };
  }
  return { to: "/ra/uploads", label: "My Uploads" };
}

export default function RaNotifications() {
  const { state, dispatch } = useLeadGen();
  const { ra } = useRaData();
  const storedUser = getStoredUser();
  const userKey = (storedUser?.email || ra || "ra").trim().toLowerCase();
  const [tab, setTab] = useState("all");
  const [readSet, setReadSet] = useState(() => getStoredReadNotificationIds());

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

  const notifications = useMemo(() => {
    return getNotificationsForUser(
      "ra",
      ra,
      state?.notifications,
      storedUser?.email,
    );
  }, [ra, state?.notifications, storedUser?.email]);

  // Mark current notifications as read when opening the panel
  useEffect(() => {
    if (notifications.length > 0) {
      const ids = notifications.map((n) => n.id);
      const updated = markNotificationsAsRead(ids);
      setReadSet(new Set(updated));
      api.markNotificationsRead?.(ids, userKey).catch(() => {});
    }
  }, [notifications, userKey]);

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

  const unreadCount = useMemo(
    () =>
      notifications.filter((n) => !isNotificationRead(n, readSet, storedUser))
        .length,
    [notifications, readSet, storedUser],
  );

  const urgentCount = useMemo(
    () =>
      notifications.filter(
        (n) =>
          n.tone === "red" ||
          n.urgent ||
          (n.title && n.title.toLowerCase().includes("reject")),
      ).length,
    [notifications],
  );

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      const isUrgent =
        n.tone === "red" ||
        n.urgent ||
        (n.title && n.title.toLowerCase().includes("reject"));
      if (tab === "urgent") return isUrgent;
      if (tab === "unread")
        return !isNotificationRead(n, readSet, storedUser);
      return true;
    });
  }, [notifications, tab, readSet, storedUser]);

  const markAllRead = () => {
    if (unreadCount === 0) return;
    const ids = notifications.map((n) => n.id);
    const updated = markNotificationsAsRead(ids);
    setReadSet(new Set(updated));
    api.markNotificationsRead?.(ids, userKey).catch(() => {});
    toast.success("All notifications marked as read", {
      id: "ra-mark-all-read",
    });
  };

  const markOneRead = (id) => {
    const updated = markNotificationsAsRead([id]);
    setReadSet(new Set(updated));
    api.markNotificationsRead?.([id], userKey).catch(() => {});
  };

  return (
    <Panel>
      <PanelHeader
        title="Notifications & Activity Queue"
        subtitle={`Batch reviews, approvals, and alerts for ${ra}`}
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
              label: "Action Required",
              count: urgentCount,
            },
            {
              key: "unread",
              label: "Unread",
              count: unreadCount,
            },
          ]}
        />
      </Toolbar>

      <div className="p-4 space-y-3">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground text-sm">
            <Bell className="mx-auto size-8 text-muted-foreground/50 mb-2" />
            No notifications found in this category.
          </div>
        ) : (
          filtered.map((n) => {
            const isRead = isNotificationRead(n, readSet, storedUser);
            const isUrgent =
              n.tone === "red" ||
              n.urgent ||
              (n.title && n.title.toLowerCase().includes("reject"));
            const isGreen = n.tone === "green";
            const target = actionTargetFor(n);

            return (
              <div
                key={n.id}
                className={`relative rounded-xl border p-4 transition-all shadow-xs ${
                  isUrgent
                    ? "border-red-300 bg-red-50/70 dark:bg-red-950/20"
                    : isRead
                      ? "border-border/60 bg-muted/20 opacity-80"
                      : "border-border bg-card"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex size-8 shrink-0 items-center justify-center rounded-lg mt-0.5 ${
                        isUrgent
                          ? "bg-red-600 text-white shadow-xs"
                          : isGreen
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "bg-primary/10 text-primary"
                      }`}
                    >
                      {isUrgent ? (
                        <AlertTriangle className="size-4" />
                      ) : isGreen ? (
                        <CheckCircle2 className="size-4" />
                      ) : (
                        <Bell className="size-4" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-foreground leading-snug">
                          {n.title}
                        </span>
                        {!isRead && (
                          <span className="size-2 rounded-full bg-destructive" />
                        )}
                      </div>

                      {n.message && (
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {n.message}
                        </p>
                      )}

                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground/80 pt-1">
                        <Clock className="size-3" />
                        <span>{n.time || "Recent"}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      asChild
                      size="xs"
                      variant={isUrgent ? "destructive" : "outline"}
                      className="gap-1 text-xs"
                    >
                      <Link to={target.to}>
                        {target.label} <ExternalLink className="size-3" />
                      </Link>
                    </Button>

                    {!isRead && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => markOneRead(n.id)}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        Dismiss
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </Panel>
  );
}
