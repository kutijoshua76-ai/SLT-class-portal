"use client";

import { useState } from "react";
import {
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  GraduationCap,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  SlidersHorizontal,
  Sparkles,
  Users,
  AlertTriangle,
  X,
} from "lucide-react";
import type {
  LectureAnnouncementRecord,
  PortalConfig,
  StudentRecord,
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
  onNavigate: (tab: PortalTab) => void;
  onStudentLogin: (student: StudentRecord, isNewActivation?: boolean) => void;
}

export function HomeView({
  config,
  stats,
  student,
  lectures,
  onNavigate,
  onStudentLogin,
}: HomeViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [showAuthBox, setShowAuthBox] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const publishedLectures = lectures.filter((l) => l.status === "PUBLISHED");
  const activeFeed = publishedLectures.length > 0 ? publishedLectures : lectures;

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

  const firstName = student ? student.full_name.split(" ")[0] : "Geologist";

  return (
    <div className="space-y-4">
      {/* Top Bar (Exact Center Screen Header: Avatar left, Sliders + Bell right) */}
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
            onClick={() => setShowNotifications((v) => !v)}
            title="Notifications"
            className="relative w-10 h-10 rounded-full bg-white shadow-xs border border-slate-100 flex items-center justify-center text-slate-700 hover:text-purple-700 transition cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {(publishedLectures.length > 0 || student) && (
              <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#a855f7]" />
            )}
          </button>
        </div>
      </div>

      {/* Live Notification Center Drawer */}
      {showNotifications && (
        <div className="rounded-3xl bg-white p-4 shadow-md border border-purple-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-purple-700">
              Portal Notifications
            </h3>
            <button
              type="button"
              onClick={() => setShowNotifications(false)}
              className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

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

          {publishedLectures.length > 0 ? (
            publishedLectures.slice(0, 2).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => {
                  setShowNotifications(false);
                  onNavigate("timetable");
                }}
                className="w-full text-left rounded-2xl bg-[#f7f6fa] p-3 text-xs hover:bg-purple-50 transition cursor-pointer"
              >
                <p className="font-extrabold text-slate-900">{l.title}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {l.courses.length} course(s) announced • Tap to view details
                </p>
              </button>
            ))
          ) : (
            <p className="text-xs text-slate-500 py-1">
              Official lecture announcements publish automatically at 8:00 PM WAT daily.
            </p>
          )}
        </div>
      )}

      {/* Greeting (Exact Reference Typography) */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Hello, {firstName}
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Ready to learn today? • SLT Geology, EKSU
        </p>
      </div>

      {/* Featured Purple Gradient Banner Card (Exact Reference Banner Geometry + Sparkles) */}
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

      {/* Search Bar (Exact "Q | Search..." + Right Circle Button in Mockup) */}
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

      {/* Latest Lecture Updates Section (Exact "My Courses" Card Styling from Mockup) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900">
            My Courses &amp; Updates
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

        {filteredLectures.length === 0 ? (
          <div className="rounded-3xl bg-white p-5 border border-slate-100 shadow-xs text-center space-y-2">
            <BookOpen className="w-7 h-7 text-purple-400 mx-auto" />
            <p className="text-sm font-bold text-slate-900">
              No lecture updates published yet
            </p>
            <p className="text-xs text-slate-500">
              Official announcements added by the Class Governor publish automatically daily at{" "}
              <span className="font-bold text-purple-700">8:00 PM WAT</span>.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredLectures.slice(0, 3).map((announcement) => {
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

                  {/* Purple Progress Bar matching reference card bar */}
                  <div className="mt-3 flex items-center gap-3">
                    <div className="flex-1 h-1.5 rounded-full bg-purple-100 overflow-hidden">
                      <div className="h-full w-3/4 rounded-full bg-[#a855f7]" />
                    </div>
                    <span className="text-[10px] font-bold text-slate-500 shrink-0">
                      {announcement.status === "PUBLISHED" ? "LIVE" : "ARCHIVED"}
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
                        {primaryCourse.venue || "Venue TBA"}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Upcoming Deadlines / Class Dues Contact Card */}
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
