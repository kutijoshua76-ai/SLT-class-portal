"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Bell,
  BellRing,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronRight,
  Download,
  GraduationCap,
  Megaphone,
  MessageCircle,
  Phone,
  Search,
  Share,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type {
  ImportantNotice,
  LectureAnnouncementRecord,
  PortalConfig,
  PortalNotificationItem,
  StudentRecord,
  WeeklyTimetableData,
} from "@/lib/types";
import type { DashboardStats } from "@/lib/db/interface";
import { StudentAuthCard } from "../StudentAuthCard";
import { StudentAvatar } from "../StudentAvatar";

export type PortalTab = "home" | "timetable" | "dues" | "profile" | "cgpa";

interface HomeViewProps {
  config: PortalConfig;
  stats: DashboardStats;
  student: StudentRecord | null;
  lectures: LectureAnnouncementRecord[];
  timetable: WeeklyTimetableData;
  notices: ImportantNotice[];
  notifications: PortalNotificationItem[];
  unreadCount: number;
  onMarkNotificationsRead: () => void;
  onDeleteNotification: (id: string) => void;
  onClearAllNotifications: () => void;
  pwaInstallReady: boolean;
  isIos: boolean;
  isStandalone: boolean;
  pushSubscribed: boolean;
  onInstallApp: () => Promise<void>;
  onEnablePush: () => Promise<{ ok: boolean; reason?: string; message: string }>;
  onNavigate: (tab: PortalTab) => void;
  onStudentLogin: (student: StudentRecord, isNewActivation?: boolean) => void;
}

export function HomeView({
  config,
  stats,
  student,
  lectures,
  timetable,
  notices,
  notifications,
  unreadCount,
  onMarkNotificationsRead,
  onDeleteNotification,
  onClearAllNotifications,
  pwaInstallReady,
  isIos,
  isStandalone,
  pushSubscribed,
  onInstallApp,
  onEnablePush,
  onNavigate,
  onStudentLogin,
}: HomeViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [showAuthBox, setShowAuthBox] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [installCardDismissed, setInstallCardDismissed] = useState(false);

  const publishedLectures = lectures.filter((l) => l.status === "PUBLISHED");

  // Unique courses list ONLY (without timetable days, times, or venues)
  const uniqueCourses = Array.from(
    new Map(
      [
        ...timetable.days.flatMap((d) =>
          timetable.timeSlots
            .map((slot) => d.slots[slot])
            .filter((c): c is NonNullable<typeof c> => Boolean(c))
        ),
        ...publishedLectures.flatMap((l) => l.courses),
      ].map((c) => [
        c.course_code.trim().toUpperCase(),
        {
          course_code: c.course_code,
          course_title: c.course_title,
          lecturer: c.lecturer,
        },
      ])
    ).values()
  );

  const filteredCourses = uniqueCourses.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.course_code.toLowerCase().includes(q) ||
      c.course_title.toLowerCase().includes(q) ||
      c.lecturer.toLowerCase().includes(q)
    );
  });

  async function enableBrowserAlerts() {
    setPushBusy(true);
    try {
      const res = await onEnablePush();
      setPushStatus(res.message);
    } finally {
      setPushBusy(false);
    }
  }

  const firstName = student ? student.full_name.split(" ")[0] : "Geologist";

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={() => onNavigate("profile")}
          title="Open Profile"
          className="cursor-pointer group"
        >
          <StudentAvatar
            student={student}
            size={44}
            cacheKey={student?.updated_at}
            className="group-hover:scale-105 transition shadow-xs"
          />
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate("cgpa")}
            title="GPA & CGPA Calculator"
            className="w-10 h-10 rounded-full bg-white shadow-xs border border-slate-100 flex items-center justify-center text-purple-700 hover:bg-purple-50 transition cursor-pointer"
          >
            <Calculator className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate("dues")}
            title="Class Dues & Roster"
            className="w-10 h-10 rounded-full bg-white shadow-xs border border-slate-100 flex items-center justify-center text-slate-700 hover:text-purple-700 transition cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !showNotifications;
              setShowNotifications(next);
              if (next && unreadCount > 0) {
                onMarkNotificationsRead();
              }
            }}
            title="Notifications"
            className="relative w-10 h-10 rounded-full bg-white shadow-xs border border-slate-100 flex items-center justify-center text-slate-700 hover:text-purple-700 transition cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 ? (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-red-600 text-white text-[10px] font-extrabold flex items-center justify-center px-1">
                {unreadCount}
              </span>
            ) : (
              notifications.length > 0 && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#a855f7]" />
              )
            )}
          </button>
        </div>
      </div>

      {/* Live Notification Center Drawer */}
      {showNotifications && (
        <div className="rounded-3xl bg-white p-4 shadow-md border border-purple-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-purple-700 flex items-center gap-1.5">
              <BellRing className="w-3.5 h-3.5" />
              Live Updates &amp; Notifications
            </h3>
            <div className="flex items-center gap-1.5">
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAllNotifications}
                  className="rounded-full bg-red-50 hover:bg-red-100 text-red-700 px-2.5 py-1 text-[10px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                  title="Clear all notifications"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear All
                </button>
              )}
              {pushSubscribed ? (
                <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-1 text-[10px] font-bold inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Push Active
                </span>
              ) : (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={enableBrowserAlerts}
                  className="rounded-full bg-purple-100 hover:bg-purple-200 text-purple-800 px-2.5 py-1 text-[10px] font-bold disabled:opacity-60 cursor-pointer"
                >
                  {pushBusy ? "Enabling..." : "Enable Push"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowNotifications(false)}
                className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {pushStatus && (
            <p className="text-[11px] font-semibold text-emerald-700">{pushStatus}</p>
          )}

          {student && (
            <button
              type="button"
              onClick={() => {
                setShowNotifications(false);
                onNavigate(student.payment_status === "PAID" ? "profile" : "dues");
              }}
              className="w-full text-left rounded-2xl bg-[#f7f6fa] p-3 text-xs hover:bg-purple-50 transition cursor-pointer"
            >
              <p className="font-extrabold text-slate-900">
                Class Dues Status: {student.payment_status}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {student.payment_status === "PAID"
                  ? "Your Digital Student ID Card is active — tap to save or screenshot."
                  : student.payment_status === "PENDING"
                  ? "Your receipt is under Class Governor review."
                  : `Transfer ₦${config.duesAmount.toLocaleString("en-US")} to ${config.bankName} (${config.accountNumber} • ${config.accountName}) and upload receipt.`}
              </p>
            </button>
          )}

          {notifications.length > 0 ? (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {notifications.slice(0, 15).map((n) => (
                <div
                  key={n.id}
                  className="flex items-start gap-2 rounded-2xl bg-[#f7f6fa] p-3 text-xs hover:bg-purple-50 transition"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowNotifications(false);
                      onNavigate("timetable");
                    }}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-900">{n.title}</span>
                      {n.priority === "URGENT" && (
                        <span className="rounded-full bg-red-100 text-red-700 px-2 py-0.5 text-[9px] font-extrabold shrink-0">
                          URGENT
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">{n.body}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteNotification(n.id)}
                    aria-label="Delete notification"
                    title="Delete notification"
                    className="w-7 h-7 rounded-full bg-white hover:bg-red-50 text-slate-400 hover:text-red-600 border border-purple-100/80 flex items-center justify-center shrink-0 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-1">
              No extra broadcasts yet — view the General Weekly Timetable under Lecture Updates.
            </p>
          )}
        </div>
      )}

      {/* Greeting */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Hello, {firstName}
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Ready to learn today? • SLT Geology, EKSU
        </p>
      </div>

      {/* Latest Important Governor Notice Banner (if any posted) */}
      {notices.length > 0 && (
        <button
          type="button"
          onClick={() => onNavigate("timetable")}
          className={`w-full text-left rounded-2xl p-3.5 border flex items-start gap-2.5 cursor-pointer transition ${
            notices[0].priority === "URGENT"
              ? "bg-red-50 border-red-200 text-red-900"
              : "bg-[#efe7fd] border-purple-200 text-purple-950"
          }`}
        >
          <Megaphone className="w-4 h-4 shrink-0 mt-0.5 text-purple-700" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold truncate">
              {notices[0].priority === "URGENT" ? "URGENT: " : ""}
              {notices[0].title}
            </p>
            <p className="text-[11px] opacity-85 line-clamp-2 mt-0.5">
              {notices[0].message}
            </p>
          </div>
        </button>
      )}

      {/* Featured Purple Gradient Banner Card */}
      <div className="relative overflow-hidden rounded-3xl brand-gradient text-white p-4 sm:p-5 shadow-[0_12px_28px_rgba(147,51,234,0.28)]">
        <Sparkles className="w-5 h-5 text-white/40 absolute right-4 top-3 pointer-events-none" />
        <Sparkles className="w-3.5 h-3.5 text-white/30 absolute right-10 bottom-3 pointer-events-none" />
        <Sparkles className="w-4 h-4 text-white/25 absolute right-16 top-7 pointer-events-none" />

        <div className="relative flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-white/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              {student ? (
                <>
                  <h2 className="text-sm sm:text-base font-extrabold leading-tight">
                    Dues Status: {student.payment_status}
                  </h2>
                  <p className="text-[11px] text-purple-100 mt-0.5 truncate">
                    {student.payment_status === "PAID"
                      ? "Green PAID Digital ID Card & QR ready!"
                      : student.payment_status === "PENDING"
                      ? "Receipt submitted — awaiting Governor review."
                      : `Pay ₦${config.duesAmount.toLocaleString("en-US")} via ${config.bankName}`}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-sm sm:text-base font-extrabold leading-tight">
                    SLT Geology Class Portal
                  </h2>
                  <p className="text-[11px] text-purple-100 mt-0.5">
                    Sign in with Matric No. or 3 letters of your name
                  </p>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (student) {
                onNavigate(student.payment_status === "PAID" ? "profile" : "dues");
              } else {
                setShowAuthBox((v) => !v);
              }
            }}
            className="shrink-0 rounded-full bg-white text-purple-700 px-3.5 py-1.5 text-xs font-extrabold shadow-sm hover:bg-purple-50 transition cursor-pointer"
          >
            {student
              ? student.payment_status === "PAID"
                ? "Open ID"
                : "Pay Dues"
              : showAuthBox
              ? "Close"
              : "Sign In"}
          </button>
        </div>
      </div>

      {/* Inline Student Login / Activation Card */}
      {!student && showAuthBox && (
        <StudentAuthCard
          onSuccess={(s, isNew) => {
            onStudentLogin(s, isNew);
            setShowAuthBox(false);
          }}
        />
      )}

      {/* Android & iOS Installable PWA + Background Push Prompt */}
      {!installCardDismissed &&
        ((!isStandalone && (pwaInstallReady || isIos)) || !pushSubscribed) && (
          <div className="rounded-2xl bg-white p-3.5 shadow-xs border border-purple-200 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#efe7fd] text-purple-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900">
                    {!isStandalone
                      ? "Install SLT Geology App & Get Instant Alerts"
                      : "Enable Background Push Notifications"}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {isIos && !isStandalone
                      ? 'On iPhone/iPad: tap Share below, then "Add to Home Screen". Open the app and enable alerts.'
                      : "Receive lecture updates, venues & notices automatically even when the app is closed."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInstallCardDismissed(true)}
                aria-label="Hide install card"
                className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            {isIos && !isStandalone && (
              <div className="rounded-xl bg-[#f7f6fa] px-3 py-2 text-[11px] text-purple-900 font-semibold flex items-center gap-2">
                <Share className="w-3.5 h-3.5 text-purple-700 shrink-0" />
                <span>
                  1. Tap <strong>Share</strong> in Safari &nbsp;→&nbsp; 2. Tap{" "}
                  <strong>Add to Home Screen</strong>
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {!isStandalone && pwaInstallReady && (
                <button
                  type="button"
                  onClick={onInstallApp}
                  className="rounded-full brand-gradient text-white px-3.5 py-1.5 text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-xs hover:opacity-95 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Install App
                </button>
              )}
              {!pushSubscribed && !(isIos && !isStandalone) && (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={enableBrowserAlerts}
                  className="rounded-full bg-[#efe7fd] hover:bg-purple-200 text-purple-800 px-3.5 py-1.5 text-[11px] font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60 transition cursor-pointer"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  {pushBusy ? "Enabling Push..." : "Enable Push Alerts"}
                </button>
              )}
            </div>

            {pushStatus && (
              <p className="text-[11px] font-semibold text-purple-800">
                {pushStatus}
              </p>
            )}
          </div>
        )}

      {/* Search Bar */}
      <div className="flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search courses, lecturers, or venues..."
            className="w-full rounded-full bg-white border border-slate-100 shadow-xs pl-11 pr-9 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => onNavigate("dues")}
          title="Search Classmates & Dues"
          className="w-11 h-11 rounded-full bg-white border border-slate-100 shadow-xs flex items-center justify-center text-slate-700 hover:text-purple-700 shrink-0 cursor-pointer"
        >
          <Users className="w-4 h-4" />
        </button>
      </div>

      {/* Live Class Stats Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => onNavigate("dues")}
          className="rounded-2xl bg-white p-3.5 shadow-xs border border-slate-100 text-left hover:border-purple-200 transition cursor-pointer"
        >
          <div className="flex items-center justify-between mb-1">
            <Users className="w-4 h-4 text-purple-600" />
            <span className="text-[10px] font-bold text-slate-400 uppercase">
              Class
            </span>
          </div>
          <p className="text-xl font-extrabold text-slate-900">
            {stats.totalStudents}
          </p>
          <p className="text-[11px] font-semibold text-slate-500">Registered</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("dues")}
          className="rounded-2xl bg-white p-3.5 shadow-xs border border-emerald-100 text-left hover:border-emerald-300 transition cursor-pointer"
        >
          <div className="flex items-center justify-between mb-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="text-[10px] font-bold text-emerald-600 uppercase">
              Paid
            </span>
          </div>
          <p className="text-xl font-extrabold text-emerald-700">
            {stats.paidCount}
          </p>
          <p className="text-[11px] font-semibold text-slate-500">Cleared</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("dues")}
          className="rounded-2xl bg-white p-3.5 shadow-xs border border-red-100 text-left hover:border-red-300 transition cursor-pointer"
        >
          <div className="flex items-center justify-between mb-1">
            <AlertTriangle className="w-4 h-4 text-red-600" />
            <span className="text-[10px] font-bold text-red-600 uppercase">
              Unpaid
            </span>
          </div>
          <p className="text-xl font-extrabold text-red-700">
            {stats.debtorCount + stats.pendingCount}
          </p>
          <p className="text-[11px] font-semibold text-slate-500">
            Debtors {stats.pendingCount > 0 ? `(${stats.pendingCount} pend.)` : ""}
          </p>
        </button>
      </div>

      {/* Quick CGPA Calculator Card */}
      <button
        type="button"
        onClick={() => onNavigate("cgpa")}
        className="w-full text-left rounded-3xl bg-white p-4 shadow-xs border border-purple-100 hover:border-purple-300 transition flex items-center justify-between gap-3 cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#efe7fd] text-purple-700 flex items-center justify-center shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-900">
              GPA &amp; CGPA Calculator
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              Upload your grade sheet (CSV/Excel) or enter scores to compute CGPA
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full brand-gradient text-white px-3 py-1.5 text-[11px] font-extrabold">
          Calculate
        </span>
      </button>

      {/* My Courses Section ONLY (Matches Reference Mockup — No Timetable Slots/Locations Mixed Here) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900">
            My Courses
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("timetable")}
            className="inline-flex items-center gap-0.5 text-xs font-bold text-slate-500 hover:text-purple-700 cursor-pointer"
          >
            View All
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {filteredCourses.length === 0 ? (
          <div className="rounded-3xl bg-white p-5 border border-slate-100 shadow-xs text-center space-y-2">
            <BookOpen className="w-7 h-7 text-purple-400 mx-auto" />
            <p className="text-sm font-bold text-slate-900">
              No matching courses found
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredCourses.slice(0, 4).map((c) => (
              <div
                key={c.course_code}
                className="rounded-3xl bg-white p-4 shadow-xs border border-slate-100"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">
                      {c.course_title}
                    </h3>
                    <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                      {c.course_code}
                    </p>
                  </div>

                  <div className="w-10 h-10 rounded-full bg-[#a855f7] text-white flex items-center justify-center shrink-0 shadow-xs">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                </div>

                <div className="mt-3 h-1.5 w-full rounded-full bg-purple-100 overflow-hidden">
                  <div className="h-full w-3/4 rounded-full bg-[#a855f7]" />
                </div>

                {c.lecturer && (
                  <p className="text-[11px] text-slate-500 mt-2">
                    Lecturer: <span className="font-semibold text-slate-700">{c.lecturer}</span>
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Class Dues & Contact Card */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900">
            Class Dues &amp; Contact
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("dues")}
            className="text-xs font-bold text-purple-700 hover:text-purple-900 cursor-pointer"
          >
            Open Ledger &gt;
          </button>
        </div>

        <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-purple-600">
              {config.bankName} • {config.accountNumber}
            </p>
            <h3 className="text-sm font-extrabold text-slate-900">
              {config.accountName}
            </h3>
            <p className="text-[11px] text-slate-500">
              Class Dues: ₦{config.duesAmount.toLocaleString("en-US")} • Governor: {config.governorPhone}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={`tel:${config.governorPhone}`}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-slate-900 text-white px-3.5 py-2.5 text-xs font-bold hover:bg-slate-800 transition"
            >
              <Phone className="w-3.5 h-3.5 text-purple-300" />
              Call
            </a>
            <a
              href={config.governorWhatsapp}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 text-white px-3.5 py-2.5 text-xs font-bold hover:bg-emerald-700 transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
