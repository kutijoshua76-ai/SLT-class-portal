"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  CalendarDays,
  CreditCard,
  Home,
  Shield,
  Sparkles,
  Trash2,
  UserCircle2,
  X,
} from "lucide-react";
import {
  DEFAULT_PORTAL_CONFIG,
  DEFAULT_WEEKLY_TIMETABLE,
  type AdminRecord,
  type ImportantNotice,
  type LectureAnnouncementRecord,
  type PortalConfig,
  type PortalNotificationItem,
  type StudentRecord,
  type WeeklyTimetableData,
} from "@/lib/types";
import type { DashboardStats } from "@/lib/db/interface";
import { HomeView, type PortalTab } from "./views/HomeView";
import { TimetableView } from "./views/TimetableView";
import { ClassDuesView } from "./views/ClassDuesView";
import { ProfileView } from "./views/ProfileView";
import { CgpaView } from "./views/CgpaView";
import { PhotoOnboardingModal } from "./PhotoOnboardingModal";
import {
  checkPushSubscriptionActive,
  isIosDevice,
  isStandalonePwa,
  registerPortalServiceWorker,
  subscribeDeviceToWebPush,
  type BeforeInstallPromptEvent,
} from "@/lib/notifications/pwa-client";

const SEEN_NOTIF_STORAGE_KEY = "slt_geology_seen_notifications";
const DISMISSED_NOTIF_STORAGE_KEY = "slt_geology_dismissed_notifications";

interface PortalAppProps {
  initialConfig: PortalConfig;
  initialStats: DashboardStats;
  initialStudent: StudentRecord | null;
  initialAdmin: AdminRecord | null;
  initialLectures: LectureAnnouncementRecord[];
  initialTimetable: WeeklyTimetableData;
  initialNotices: ImportantNotice[];
  initialNotifications: PortalNotificationItem[];
}

export function PortalApp({
  initialConfig,
  initialStats,
  initialStudent,
  initialAdmin,
  initialLectures,
  initialTimetable,
  initialNotices,
  initialNotifications,
}: PortalAppProps) {
  const [activeTab, setActiveTab] = useState<PortalTab>("home");
  const [config, setConfig] = useState<PortalConfig>(
    initialConfig || DEFAULT_PORTAL_CONFIG
  );
  const [stats, setStats] = useState<DashboardStats>(initialStats);
  const [student, setStudent] = useState<StudentRecord | null>(initialStudent);
  const [admin, setAdmin] = useState<AdminRecord | null>(initialAdmin);
  const [lectures, setLectures] =
    useState<LectureAnnouncementRecord[]>(initialLectures);
  const [timetable, setTimetable] = useState<WeeklyTimetableData>(
    initialTimetable || DEFAULT_WEEKLY_TIMETABLE
  );
  const [notices, setNotices] = useState<ImportantNotice[]>(initialNotices || []);
  const [notifications, setNotifications] = useState<PortalNotificationItem[]>(
    initialNotifications || []
  );

  const [showPhotoPrompt, setShowPhotoPrompt] = useState(false);
  const [liveToast, setLiveToast] = useState<PortalNotificationItem | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);

  useEffect(() => {
    setIsIos(isIosDevice());
    setIsStandalone(isStandalonePwa());

    registerPortalServiceWorker().then(async () => {
      const active = await checkPushSubscriptionActive();
      setPushSubscribed(active);
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        const res = await subscribeDeviceToWebPush(false);
        if (res.ok) setPushSubscribed(true);
      }
    });

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const handleInstallApp = useCallback(async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setIsStandalone(true);
    }
    setDeferredPrompt(null);
  }, [deferredPrompt]);

  const handleEnablePush = useCallback(async () => {
    const res = await subscribeDeviceToWebPush(true);
    if (res.ok) setPushSubscribed(true);
    return res;
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DISMISSED_NOTIF_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setDismissedIds(parsed);
      }
    } catch {
      // ignore localStorage read failures
    }
  }, []);

  const visibleNotifications = useMemo(() => {
    if (dismissedIds.length === 0) return notifications;
    const dismissedSet = new Set(dismissedIds);
    return notifications.filter((n) => !dismissedSet.has(n.id));
  }, [notifications, dismissedIds]);

  const evaluateNotifications = useCallback(
    (incoming: PortalNotificationItem[]) => {
      if (!incoming || incoming.length === 0) {
        setUnreadCount(0);
        setLiveToast(null);
        return;
      }
      try {
        const raw = localStorage.getItem(SEEN_NOTIF_STORAGE_KEY);
        const seenIds: string[] = raw ? JSON.parse(raw) : [];
        const seenSet = new Set(seenIds);
        const unseen = incoming.filter((n) => !seenSet.has(n.id));
        setUnreadCount(unseen.length);

        if (unseen.length > 0) {
          const newest = unseen[0];
          setLiveToast(newest);
          // Optional native browser notification if user previously granted permission
          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            try {
              new Notification(`SLT Geology Update: ${newest.title}`, {
                body: newest.body,
                icon: "/slt-logo.jpg",
              });
            } catch {
              // ignore browser notification errors
            }
          }
        } else {
          setLiveToast(null);
        }
      } catch {
        setUnreadCount(incoming.length);
      }
    },
    []
  );

  const markAllNotificationsSeen = useCallback(() => {
    try {
      const raw = localStorage.getItem(SEEN_NOTIF_STORAGE_KEY);
      const existing: string[] = raw ? JSON.parse(raw) : [];
      const merged = Array.from(
        new Set([...visibleNotifications.map((n) => n.id), ...existing])
      ).slice(0, 200);
      localStorage.setItem(SEEN_NOTIF_STORAGE_KEY, JSON.stringify(merged));
      setUnreadCount(0);
      setLiveToast(null);
    } catch {
      setUnreadCount(0);
      setLiveToast(null);
    }
  }, [visibleNotifications]);

  const dismissSingleToast = useCallback((id: string) => {
    try {
      const raw = localStorage.getItem(SEEN_NOTIF_STORAGE_KEY);
      const seenIds: string[] = raw ? JSON.parse(raw) : [];
      if (!seenIds.includes(id)) {
        seenIds.unshift(id);
        localStorage.setItem(
          SEEN_NOTIF_STORAGE_KEY,
          JSON.stringify(seenIds.slice(0, 200))
        );
      }
    } catch {
      // ignore
    }
    setLiveToast((prev) => (prev?.id === id ? null : prev));
    setUnreadCount((c) => Math.max(0, c - 1));
  }, []);

  const deleteNotification = useCallback((id: string) => {
    setDismissedIds((prev) => {
      const next = prev.includes(id) ? prev : [id, ...prev].slice(0, 200);
      try {
        localStorage.setItem(DISMISSED_NOTIF_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    dismissSingleToast(id);
  }, [dismissSingleToast]);

  const clearAllNotifications = useCallback(() => {
    const allIds = notifications.map((n) => n.id);
    setDismissedIds((prev) => {
      const next = Array.from(new Set([...allIds, ...prev])).slice(0, 200);
      try {
        localStorage.setItem(DISMISSED_NOTIF_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    try {
      const raw = localStorage.getItem(SEEN_NOTIF_STORAGE_KEY);
      const existing: string[] = raw ? JSON.parse(raw) : [];
      const merged = Array.from(new Set([...allIds, ...existing])).slice(0, 200);
      localStorage.setItem(SEEN_NOTIF_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // ignore
    }
    setUnreadCount(0);
    setLiveToast(null);
  }, [notifications]);

  useEffect(() => {
    evaluateNotifications(visibleNotifications);
  }, [visibleNotifications, evaluateNotifications]);

  const refreshSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/portal/summary", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.config) setConfig(data.config);
      if (data.stats) setStats(data.stats);
      if (data.lectures) setLectures(data.lectures);
      if (data.timetable) setTimetable(data.timetable);
      if (data.notices) setNotices(data.notices);
      if (data.notifications) setNotifications(data.notifications);
      setStudent(data.student ?? null);
      setAdmin(data.admin ?? null);
    } catch {
      // ignore transient refresh failure
    }
  }, []);

  // Poll every 12 seconds so all users receive Governor updates & notifications immediately
  useEffect(() => {
    const timer = setInterval(refreshSummary, 12000);
    return () => clearInterval(timer);
  }, [refreshSummary]);

  const handleStudentLogin = useCallback(
    (loggedIn: StudentRecord, isNewActivation = false) => {
      setStudent(loggedIn);
      if (!loggedIn.avatar_path) {
        if (isNewActivation) {
          setShowPhotoPrompt(true);
        } else {
          try {
            const skipped = localStorage.getItem(
              `slt_avatar_prompt_skipped_${loggedIn.id}`
            );
            if (!skipped) setShowPhotoPrompt(true);
          } catch {
            setShowPhotoPrompt(true);
          }
        }
      }
      refreshSummary();
      subscribeDeviceToWebPush(false).then((res) => {
        if (res.ok) setPushSubscribed(true);
      });
    },
    [refreshSummary]
  );

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setStudent(null);
    setAdmin(null);
    await refreshSummary();
  }

  return (
    <div className="min-h-screen bg-[#f7f6fa] pb-28 sm:pb-32">
      {/* Instant Broadcast Notification Banner for All Portal Users */}
      {liveToast && (
        <div className="sticky top-2 z-50 px-4 pt-2">
          <div className="max-w-xl mx-auto rounded-2xl bg-[#1e1b4b] text-white p-3.5 shadow-xl border border-purple-400/50 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full brand-gradient flex items-center justify-center shrink-0 mt-0.5">
                <BellRing className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-purple-200">
                  {liveToast.priority === "URGENT"
                    ? "Urgent Governor Update"
                    : "New Portal Update"}
                </p>
                <p className="text-xs font-extrabold truncate">{liveToast.title}</p>
                <p className="text-[11px] text-purple-100 line-clamp-2 mt-0.5">
                  {liveToast.body}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    dismissSingleToast(liveToast.id);
                    setActiveTab("timetable");
                  }}
                  className="mt-1.5 rounded-full bg-white text-purple-800 px-3 py-1 text-[10px] font-extrabold cursor-pointer"
                >
                  Open Lecture Updates →
                </button>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => deleteNotification(liveToast.id)}
                aria-label="Delete notification"
                title="Delete notification"
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-red-500/30 text-white hover:text-red-200 flex items-center justify-center transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => dismissSingleToast(liveToast.id)}
                aria-label="Dismiss notification banner"
                title="Dismiss"
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Visible ONLY when Governor / Admin is already authenticated */}
      {admin && (
        <div className="bg-[#1e1b4b] text-white border-b border-purple-400/30">
          <div className="max-w-xl mx-auto px-4 py-2 flex items-center justify-between text-xs">
            <span className="font-bold text-purple-200 inline-flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#c084fc]" />
              Signed in as {admin.role === "GOVERNOR" ? "Class Governor" : "Assistant"}
            </span>
            <Link
              href="/governor"
              className="rounded-full brand-gradient text-white px-3 py-1 text-[11px] font-extrabold shadow-xs hover:opacity-95 transition"
            >
              Open Governor Portal →
            </Link>
          </div>
        </div>
      )}

      {/* Desktop Top Strip */}
      <div className="hidden md:block bg-white border-b border-purple-100">
        <div className="max-w-3xl mx-auto px-5 py-2 flex items-center justify-between text-[11px]">
          <span className="font-bold tracking-wider text-purple-700">
            EKITI STATE UNIVERSITY (EKSU) • SLT GEOLOGY
          </span>
          <span className="text-slate-500">
            Class Dues: ₦{config.duesAmount.toLocaleString("en-US")} ({config.bankName}: {config.accountNumber} • {config.accountName})
          </span>
        </div>
      </div>

      {/* Main Responsive App Container */}
      <main className="max-w-xl mx-auto px-4 pt-4">
        {activeTab === "home" && (
          <HomeView
            config={config}
            stats={stats}
            student={student}
            lectures={lectures}
            timetable={timetable}
            notices={notices}
            notifications={visibleNotifications}
            unreadCount={unreadCount}
            onMarkNotificationsRead={markAllNotificationsSeen}
            onDeleteNotification={deleteNotification}
            onClearAllNotifications={clearAllNotifications}
            pwaInstallReady={Boolean(deferredPrompt)}
            isIos={isIos}
            isStandalone={isStandalone}
            pushSubscribed={pushSubscribed}
            onInstallApp={handleInstallApp}
            onEnablePush={handleEnablePush}
            onNavigate={setActiveTab}
            onStudentLogin={handleStudentLogin}
          />
        )}

        {activeTab === "timetable" && (
          <TimetableView
            lectures={lectures}
            timetable={timetable}
            notices={notices}
            student={student}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "dues" && (
          <ClassDuesView
            config={config}
            student={student}
            onStudentLogin={handleStudentLogin}
            onRefreshSummary={refreshSummary}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "profile" && (
          <ProfileView
            config={config}
            student={student}
            lectures={lectures}
            onStudentLogin={handleStudentLogin}
            onLogout={handleLogout}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "cgpa" && (
          <CgpaView
            student={student}
            onNavigate={setActiveTab}
          />
        )}
      </main>

      {/* Immediate Post-Login Photo / Default Avatar Prompt */}
      {student && showPhotoPrompt && !student.avatar_path && (
        <PhotoOnboardingModal
          student={student}
          onUploaded={(updated) => {
            setStudent(updated);
            setShowPhotoPrompt(false);
            refreshSummary();
          }}
          onUseDefaultAvatar={() => {
            try {
              localStorage.setItem(`slt_avatar_prompt_skipped_${student.id}`, "1");
            } catch {
              // ignore
            }
            setShowPhotoPrompt(false);
          }}
        />
      )}

      {/* Exact Reference UI Floating 4 + 1 Pill Bottom Navigation Bar */}
      <nav
        aria-label="Portal Navigation"
        className="fixed bottom-4 left-0 right-0 z-40 px-4 pointer-events-none"
      >
        <div className="max-w-md mx-auto flex items-center justify-between gap-3 pointer-events-auto">
          <div className="flex-1 frosted-pill rounded-full px-2.5 py-1.5 border border-purple-200/60 flex items-center justify-between">
            {(
              [
                { id: "home", label: "Home", Icon: Home },
                { id: "timetable", label: "Lecture Updates", Icon: CalendarDays },
                { id: "dues", label: "Class Dues", Icon: CreditCard },
                { id: "profile", label: "Profile", Icon: UserCircle2 },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  title={label}
                  aria-label={label}
                  className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                    active
                      ? "brand-gradient text-white shadow-md scale-105"
                      : "text-slate-700 hover:text-purple-700"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            title="Profile & Digital ID Card"
            aria-label="Digital ID Card"
            className="w-13 h-13 rounded-full brand-gradient text-white flex items-center justify-center shadow-[0_10px_25px_rgba(147,51,234,0.38)] hover:scale-105 transition cursor-pointer shrink-0"
          >
            <Sparkles className="w-5 h-5" />
          </button>
        </div>
      </nav>
    </div>
  );
}
