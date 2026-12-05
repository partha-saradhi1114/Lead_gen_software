import { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  PhoneCall,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ExternalLink,
  Check,
  Flame,
} from "lucide-react";
import { toast } from "sonner";
import { Panel, PanelHeader } from "@/components/common/Panel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { useBdeData } from "@/components/bde/useBdeData";

const TONE_CLASSES = {
  red: "border-red-300 bg-red-50/80 text-red-900",
  amber: "border-amber-300 bg-amber-50/80 text-amber-900",
  blue: "border-blue-200 bg-blue-50/60 text-blue-900",
  green: "border-emerald-200 bg-emerald-50/60 text-emerald-900",
};

const ACK_STORAGE_KEY = "leadgen_acknowledged_notifications";

function getStoredAcknowledgedIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(ACK_STORAGE_KEY) || "[]");
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
}

export default function BdeNotifications() {
  const { state, dispatch } = useLeadGen();
  const { bde, rows } = useBdeData();
  const storedUser = getStoredUser();
  const userKey = (storedUser?.email || bde || "bde").trim().toLowerCase();
  const [tab, setTab] = useState("all");
  const [readSet, setReadSet] = useState(() => getStoredReadNotificationIds());
  const [ackSet, setAckSet] = useState(() => getStoredAcknowledgedIds());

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

  // Set of leadIds whose follow-up is already completed (from state or localStorage)
  const completedLeadIds = useMemo(() => {
    const set = new Set();
    for (const r of rows || []) {
      if (r.followUp?.done || r.lead?.followUpDone) {
        set.add(String(r.leadId));
      }
    }
    try {
      const bdeKey = (bde || "").toLowerCase();
      const locked = JSON.parse(
        localStorage.getItem(`leadgen_bde_locked_followups_${bdeKey}`) || "[]",
      );
      if (Array.isArray(locked)) {
        locked.forEach((id) => set.add(String(id)));
      }
    } catch {
      // ignore storage errors
    }
    return set;
  }, [rows, bde]);

  const notifications = useMemo(() => {
    return getNotificationsForUser(
      "bde",
      bde,
      state?.notifications,
      storedUser?.email,
    );
  }, [bde, state?.notifications, storedUser?.email]);

  // When opening the notification panel, mark current notifications as read
  // so previous numbers decrease to 0, and new unread notifications will start counting afresh!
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

  const isNotifCompleted = (n) =>
    Boolean(n.completed) ||
    (n.leadId != null && completedLeadIds.has(String(n.leadId)));

  const isNotifUrgent = (n) => {
    if (isNotifCompleted(n) || ackSet.has(String(n.id))) return false;
    return (
      n.tone === "red" ||
      n.urgent ||
      (n.title && n.title.toLowerCase().includes("immediate"))
    );
  };

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (tab === "urgent") return isNotifUrgent(n);
      if (tab === "unread")
        return (
          !isNotificationRead(n, readSet, storedUser) && !isNotifCompleted(n)
        );
      return true;
    });
  }, [notifications, tab, readSet, ackSet, completedLeadIds, storedUser]);

  const saveAcknowledged = (ids) => {
    setAckSet((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.add(String(id)));
      try {
        localStorage.setItem(ACK_STORAGE_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const hasPendingMarkAll = useMemo(
    () =>
      notifications.some(
        (n) => !isNotificationRead(n, readSet, storedUser) || isNotifUrgent(n),
      ),
    [notifications, readSet, ackSet, completedLeadIds, storedUser],
  );

  const markAllRead = () => {
    if (!hasPendingMarkAll) return;
    const allIds = notifications.map((n) => n.id);
    const updated = markNotificationsAsRead(allIds);
    setReadSet(new Set(updated));
    saveAcknowledged(allIds);
    api.markNotificationsRead?.(allIds, userKey).catch(() => {});
    toast.success("All notifications marked as read");
  };

  const markOneRead = (id) => {
    const updated = markNotificationsAsRead([id]);
    setReadSet(new Set(updated));
    saveAcknowledged([id]);
    api.markNotificationsRead?.([id], userKey).catch(() => {});
  };

  return (
    <Panel>
      <PanelHeader
        title="Notifications & Activity Queue"
        subtitle={`Action reminders and system updates for ${bde}`}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="xs"
              disabled={!hasPendingMarkAll}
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
              label: "Urgent Reminders",
              count: notifications.filter((n) => isNotifUrgent(n)).length,
            },
            {
              key: "unread",
              label: "Unread",
              count: notifications.filter(
                (n) =>
                  !isNotificationRead(n, readSet, storedUser) &&
                  !isNotifCompleted(n),
              ).length,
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
            const isCompleted = isNotifCompleted(n);
            const isAcknowledged = ackSet.has(String(n.id));
            const isRead =
              isNotificationRead(n, readSet, storedUser) ||
              isCompleted ||
              isAcknowledged;
            const isUrgent = isNotifUrgent(n);

            return (
              <div
                key={n.id}
                className={`relative rounded-xl border p-4 transition-all shadow-xs ${
                  isCompleted
                    ? "border-emerald-200 bg-emerald-50/40 dark:bg-emerald-950/10 opacity-85"
                    : isUrgent
                      ? "border-red-300 bg-red-50/70 dark:bg-red-950/20 shadow-red-100"
                      : isRead
                        ? "border-border/60 bg-muted/20 opacity-75"
                        : "border-border bg-card"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex size-8 shrink-0 items-center justify-center rounded-lg mt-0.5 ${
                        isCompleted
                          ? "bg-emerald-600/15 text-emerald-700"
                          : isUrgent
                            ? "bg-red-600 text-white shadow-xs"
                            : "bg-primary/10 text-primary"
                      }`}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="size-4" />
                      ) : isUrgent ? (
                        <PhoneCall className="size-4" />
                      ) : (
                        <Bell className="size-4" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-foreground leading-snug">
                          {n.title}
                        </span>

                        {isCompleted ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-300 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <Check className="size-3" /> Completed
                          </span>
                        ) : (
                          isUrgent && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 border border-red-300 px-2 py-0.5 text-[10px] font-bold text-red-700 shadow-xs">
                              ⚠️ Immediate action required!
                            </span>
                          )
                        )}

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
                        {n.company && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-foreground">
                              {n.company}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {(n.type === "lead_allocated" ||
                      String(n.id).startsWith("alloc_")) && (
                      <Button
                        asChild
                        size="xs"
                        variant="outline"
                        className="gap-1 font-semibold text-xs border-primary/30 text-primary hover:bg-primary/5"
                      >
                        <Link to="/bde/leads">
                          <ExternalLink className="size-3" /> Open My Leads
                        </Link>
                      </Button>
                    )}

                    {!(
                      n.type === "lead_allocated" ||
                      String(n.id).startsWith("alloc_") ||
                      isUrgent
                    ) &&
                      n.actionUrl && (
                        <Button
                          asChild
                          size="xs"
                          variant="outline"
                          className="gap-1 font-semibold text-xs border-primary/30 text-primary hover:bg-primary/5"
                        >
                          <Link to={n.actionUrl}>
                            <ExternalLink className="size-3" />{" "}
                            {n.actionLabel || "Open"}
                          </Link>
                        </Button>
                      )}

                    {isUrgent && (
                      <Button
                        asChild
                        size="xs"
                        variant="destructive"
                        className="gap-1 font-semibold text-xs shadow-xs"
                      >
                        <Link
                          to={
                            n.leadId
                              ? `/bde/follow-ups?leadId=${n.leadId}`
                              : "/bde/follow-ups"
                          }
                        >
                          <PhoneCall className="size-3" /> Call Now
                        </Link>
                      </Button>
                    )}

                    {isUrgent && (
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
