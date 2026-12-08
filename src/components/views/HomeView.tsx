"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Bell,
  BellRing,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  GraduationCap,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  Search,
  SlidersHorizontal,
  Sparkles,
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

export type PortalTab = "home" | "timetable" | "dues" | "profile";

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
  onNavigate,
  onStudentLogin,
}: HomeViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [showAuthBox, setShowAuthBox] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  const publishedLectures = lectures.filter((l) => l.status === "PUBLISHED");
  const activeFeed = publishedLectures.length > 0 ? publishedLectures : lectures;

  // Also include courses from the General Weekly Timetable in Home search & preview!
  const timetableCourses = timetable.days.flatMap((d) =>
    timetable.timeSlots
      .map((slot) => {
        const cell = d.slots[slot];
        if (!cell) return null;
        return { day: d.day, slot, ...cell };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
  );

  const filteredTimetableCourses = timetableCourses.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.course_code.toLowerCase().includes(q) ||
      c.course_title.toLowerCase().includes(q) ||
      c.lecturer.toLowerCase().includes(q) ||
      c.location.toLowerCase().includes(q) ||
      c.day.toLowerCase().includes(q)
    );
  });

  const filteredLectures = activeFeed.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.courses.some(
        (c) =>
          c.course_code.toLowerCase().includes(q) ||
          c.course_title.toLowerCase().includes(q) ||
          c.lecturer.toLowerCase().includes(q) ||
          c.venue.toLowerCase().includes(q)
      )
    );
  });

  async function enableBrowserAlerts() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPushStatus("Browser alerts active in-app.");
      return;
    }
    const perm = await Notification.requestPermission();
    setPushStatus(
      perm === "granted"
        ? "Push alerts enabled!"
        : "In-app notification banner remains active."
    );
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

        <div className="flex items-center gap-2.5">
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
              <button
                type="button"
                onClick={enableBrowserAlerts}
                className="rounded-full bg-purple-100 text-purple-800 px-2.5 py-1 text-[10px] font-bold cursor-pointer"
              >
                Enable Alerts
              </button>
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
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {notifications.slice(0, 6).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    setShowNotifications(false);
                    onNavigate("timetable");
                  }}
                  className="w-full text-left rounded-2xl bg-[#f7f6fa] p-3 text-xs hover:bg-purple-50 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-900">{n.title}</span>
                    {n.priority === "URGENT" && (
                      <span className="rounded-full bg-red-100 text-red-700 px-2 py-0.5 text-[9px] font-extrabold">
                        URGENT
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">{n.body}</p>
                </button>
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

      {/* My Courses & General Weekly Timetable Preview */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900">
            My Courses &amp; Timetable
          </h2>
          <button
            type="button"
            onClick={() => onNavigate("timetable")}
            className="inline-flex items-center gap-0.5 text-xs font-bold text-purple-700 hover:text-purple-900 cursor-pointer"
          >
            Full Timetable
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Show latest published announcements first if any, plus timetable courses */}
        {filteredLectures.slice(0, 2).map((announcement) => {
          const primaryCourse = announcement.courses[0];
          return (
            <button
              key={announcement.id}
              type="button"
              onClick={() => onNavigate("timetable")}
              className="w-full text-left rounded-3xl bg-white p-4 shadow-xs border border-slate-100 hover:border-purple-200 transition cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-extrabold text-slate-900 truncate">
                    {primaryCourse?.course_title || announcement.title}
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                    {primaryCourse?.course_code || "SLT GEOLOGY"}
                    {announcement.courses.length > 1
                      ? ` (+${announcement.courses.length - 1} more)`
                      : ""}
                  </p>
                </div>

                <div className="w-10 h-10 rounded-full bg-[#a855f7] text-white flex items-center justify-center shrink-0 shadow-xs">
                  <GraduationCap className="w-5 h-5" />
                </div>
              </div>

              <div className="mt-3 flex items-center gap-3">
                <div className="flex-1 h-1.5 rounded-full bg-purple-100 overflow-hidden">
                  <div className="h-full w-3/4 rounded-full bg-[#a855f7]" />
                </div>
                <span className="text-[10px] font-bold text-purple-700 shrink-0">
                  UPDATE
                </span>
              </div>

              {primaryCourse && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-2">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-purple-600" />
                    {primaryCourse.time}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {primaryCourse.venue || "Location TBA"}
                  </span>
                </div>
              )}
            </button>
          );
        })}

        {filteredTimetableCourses.slice(0, 3).map((c, idx) => (
          <button
            key={`${c.day}-${c.slot}-${idx}`}
            type="button"
            onClick={() => onNavigate("timetable")}
            className="w-full text-left rounded-3xl bg-white p-4 shadow-xs border border-slate-100 hover:border-purple-200 transition cursor-pointer"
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
                <CalendarDays className="w-5 h-5" />
              </div>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <div className="flex-1 h-1.5 rounded-full bg-purple-100 overflow-hidden">
                <div className="h-full w-2/3 rounded-full bg-[#a855f7]" />
              </div>
              <span className="text-[10px] font-bold text-slate-500 shrink-0">
                {c.day}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-2">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-purple-600" />
                {c.slot}
              </span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  c.location ? "text-emerald-700" : "text-slate-400"
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                {c.location || "Location TBA"}
              </span>
              {c.lecturer && <span>• {c.lecturer}</span>}
            </div>
          </button>
        ))}

        {filteredTimetableCourses.length === 0 && filteredLectures.length === 0 && (
          <div className="rounded-3xl bg-white p-5 border border-slate-100 shadow-xs text-center space-y-2">
            <BookOpen className="w-7 h-7 text-purple-400 mx-auto" />
            <p className="text-sm font-bold text-slate-900">
              No matching courses found
            </p>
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
