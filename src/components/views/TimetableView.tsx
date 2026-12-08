"use client";

import { useState } from "react";
import {
  Archive,
  ArrowLeft,
  BookOpen,
  CalendarClock,
  Check,
  Clock,
  Copy,
  MapPin,
  Megaphone,
  MessageSquareText,
  MoreVertical,
  Sparkles,
  User,
} from "lucide-react";
import type {
  ImportantNotice,
  LectureAnnouncementRecord,
  StudentRecord,
  WeeklyTimetableData,
} from "@/lib/types";
import type { PortalTab } from "./HomeView";
import { StudentAvatar } from "../StudentAvatar";
import { WeeklyTimetableTable } from "../WeeklyTimetableTable";

interface TimetableViewProps {
  lectures: LectureAnnouncementRecord[];
  timetable: WeeklyTimetableData;
  notices: ImportantNotice[];
  student: StudentRecord | null;
  onNavigate: (tab: PortalTab) => void;
}

export function TimetableView({
  lectures,
  timetable,
  notices,
  student,
  onNavigate,
}: TimetableViewProps) {
  const [viewMode, setViewMode] = useState<
    "TIMETABLE" | "LIVE" | "ARCHIVED" | "COURSES"
  >("TIMETABLE");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visibleLectures = lectures.filter((l) => {
    if (viewMode === "LIVE") return l.status === "PUBLISHED";
    if (viewMode === "ARCHIVED") return l.status === "ARCHIVED";
    return l.status === "PUBLISHED" || l.status === "ARCHIVED";
  });

  // Merge courses from Weekly Timetable + Lecture Broadcasts for Course Directory
  const timetableCourses = timetable.days.flatMap((d) =>
    timetable.timeSlots
      .map((slot) => {
        const c = d.slots[slot];
        if (!c) return null;
        return {
          course_code: c.course_code,
          course_title: c.course_title,
          lecturer: c.lecturer,
          venue: c.location,
          time: `${d.day} (${slot})`,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
  );

  const courseDirectory = Array.from(
    new Map(
      [...timetableCourses, ...lectures.flatMap((l) => l.courses)].map((c) => [
        `${c.course_code.trim().toUpperCase()}-${c.time}`,
        c,
      ])
    ).values()
  );

  function handleCopyUpdate(item: LectureAnnouncementRecord) {
    const lines = [
      `*SLT GEOLOGY (EKSU) — ${item.title}*`,
      ...item.courses.map(
        (c) =>
          `• ${c.course_code}: ${c.course_title} | ${c.time} | Venue: ${
            c.venue || "TBA"
          } | Lecturer: ${c.lecturer || "TBA"}`
      ),
      item.notes ? `Note: ${item.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    navigator.clipboard?.writeText(lines);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="space-y-4">
      {/* Header matching Left Reference Screen */}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={() => onNavigate("home")}
          className="w-10 h-10 rounded-full bg-white shadow-xs border border-slate-100 flex items-center justify-center text-slate-700 hover:text-purple-700 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="text-center">
          <h1 className="text-base font-extrabold text-slate-900">
            Lecture Updates
          </h1>
          <p className="text-[11px] font-semibold text-purple-600">
            Weekly Timetable &amp; Live Notices
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setViewMode((prev) => (prev === "COURSES" ? "TIMETABLE" : "COURSES"))
          }
          title="Toggle Course Directory"
          className="w-10 h-10 rounded-full bg-white shadow-xs border border-slate-100 flex items-center justify-center text-slate-700 hover:text-purple-700 cursor-pointer"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </div>

      {/* 2x2 Quick Filter Tiles */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setViewMode("TIMETABLE")}
          className={`rounded-2xl p-3.5 text-left border transition cursor-pointer shadow-xs ${
            viewMode === "TIMETABLE"
              ? "brand-gradient text-white border-purple-500"
              : "bg-gradient-to-br from-orange-50/70 to-white text-slate-900 border-slate-100"
          }`}
        >
          <div className="w-8 h-8 rounded-full bg-orange-500 text-white flex items-center justify-center mb-2">
            <CalendarClock className="w-4 h-4" />
          </div>
          <p className="text-xs font-extrabold">Weekly Timetable</p>
          <p className="text-[10px] opacity-75">General schedule &amp; venues</p>
        </button>

        <button
          type="button"
          onClick={() => setViewMode("LIVE")}
          className={`rounded-2xl p-3.5 text-left border transition cursor-pointer shadow-xs ${
            viewMode === "LIVE"
              ? "brand-gradient text-white border-purple-500"
              : "bg-gradient-to-br from-sky-50/70 to-white text-slate-900 border-slate-100"
          }`}
        >
          <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center mb-2">
            <MessageSquareText className="w-4 h-4" />
          </div>
          <p className="text-xs font-extrabold">Latest Broadcasts</p>
          <p className="text-[10px] opacity-75">
            {lectures.filter((l) => l.status === "PUBLISHED").length} update(s) •{" "}
            {notices.length} notice(s)
          </p>
        </button>

        <button
          type="button"
          onClick={() => setViewMode("COURSES")}
          className={`rounded-2xl p-3.5 text-left border transition cursor-pointer shadow-xs ${
            viewMode === "COURSES"
              ? "brand-gradient text-white border-purple-500"
              : "bg-gradient-to-br from-purple-50/80 to-white text-slate-900 border-slate-100"
          }`}
        >
          <div className="w-8 h-8 rounded-full bg-[#a855f7] text-white flex items-center justify-center mb-2">
            <BookOpen className="w-4 h-4" />
          </div>
          <p className="text-xs font-extrabold">Course Directory</p>
          <p className="text-[10px] opacity-75">
            {courseDirectory.length} slot(s) listed
          </p>
        </button>

        <button
          type="button"
          onClick={() => setViewMode("ARCHIVED")}
          className={`rounded-2xl p-3.5 text-left border transition cursor-pointer shadow-xs ${
            viewMode === "ARCHIVED"
              ? "brand-gradient text-white border-purple-500"
              : "bg-gradient-to-br from-emerald-50/70 to-white text-slate-900 border-slate-100"
          }`}
        >
          <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center mb-2">
            <Archive className="w-4 h-4" />
          </div>
          <p className="text-xs font-extrabold">Archived Updates</p>
          <p className="text-[10px] opacity-75">Previous class broadcasts</p>
        </button>
      </div>

      {/* Important Governor Notices Section (Always visible at top of Timetable/Updates) */}
      {notices.length > 0 && (
        <div className="space-y-2">
          {notices.slice(0, 3).map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl p-3.5 border flex items-start gap-2.5 shadow-2xs ${
                n.priority === "URGENT"
                  ? "bg-red-50 border-red-200 text-red-900"
                  : "bg-white border-purple-200 text-slate-900"
              }`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  n.priority === "URGENT"
                    ? "bg-red-600 text-white"
                    : "brand-gradient text-white"
                }`}
              >
                <Megaphone className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold">{n.title}</p>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {new Date(n.createdAt).toLocaleString("en-NG", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Africa/Lagos",
                    })}
                  </span>
                </div>
                <p className="text-xs opacity-85 mt-0.5 leading-relaxed">
                  {n.message}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main Selected View */}
      {viewMode === "TIMETABLE" ? (
        <WeeklyTimetableTable timetable={timetable} />
      ) : viewMode === "COURSES" ? (
        <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">
              SLT Geology Course Directory
            </h2>
            <span className="text-[11px] font-bold text-purple-700">
              {courseDirectory.length} Slot(s)
            </span>
          </div>

          <div className="space-y-2">
            {courseDirectory.map((c, idx) => (
              <div
                key={`${c.course_code}-${idx}`}
                className="rounded-2xl bg-[#f7f6fa] p-3 border border-purple-100 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900 truncate">
                    {c.course_code} — {c.course_title}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {c.lecturer || "Lecturer TBA"} •{" "}
                    <span className={c.venue ? "font-bold text-emerald-700" : ""}>
                      {c.venue || "Location TBA"}
                    </span>{" "}
                    • {c.time}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3 min-h-[240px]">
          <div className="flex items-center justify-end gap-2">
            <div className="rounded-2xl rounded-br-sm bg-[#e9d8fd] text-slate-900 px-3.5 py-2 text-xs font-semibold shadow-2xs">
              SLT Geology Official Channel • 8:00 PM WAT
            </div>
            <StudentAvatar student={student} size={32} />
          </div>

          {visibleLectures.length === 0 ? (
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-full brand-gradient text-white flex items-center justify-center shrink-0 mt-1 shadow-xs">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="flex-1 rounded-2xl rounded-tl-sm bg-white p-5 shadow-xs border border-slate-100 space-y-1.5">
                <p className="text-sm font-bold text-slate-900">
                  No additional broadcasts in this tab yet
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Check the Weekly Timetable tab for your full Monday–Thursday schedule and lecture locations.
                </p>
              </div>
            </div>
          ) : (
            visibleLectures.map((item) => (
              <div key={item.id} className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-full brand-gradient text-white flex items-center justify-center shrink-0 mt-1 shadow-xs">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="flex-1 rounded-2xl rounded-tl-sm bg-white p-4 shadow-xs border border-slate-100 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider mb-1 ${
                          item.status === "PUBLISHED"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-purple-100 text-purple-700"
                        }`}
                      >
                        {item.status === "PUBLISHED" ? "Latest Update" : "Archived"}
                      </span>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {item.title}
                      </h3>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {new Date(item.published_at || item.created_at).toLocaleString(
                        "en-NG",
                        {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "Africa/Lagos",
                        }
                      )}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {item.courses.map((course, idx) => (
                      <div
                        key={`${item.id}-${idx}`}
                        className="rounded-xl bg-[#f7f6fa] p-3 border border-purple-100/80 space-y-1"
                      >
                        <span className="text-xs font-extrabold text-slate-900 block">
                          {course.course_code} — {course.course_title}
                        </span>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-purple-600" />
                            {course.lecturer || "TBA"}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                            {course.venue || "Location TBA"}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-purple-700">
                            <Clock className="w-3.5 h-3.5 text-purple-600" />
                            {course.time}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {item.notes && (
                    <p className="text-xs text-slate-600 bg-purple-50 rounded-xl px-3 py-2 border border-purple-100">
                      Note: {item.notes}
                    </p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleCopyUpdate(item)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#efe7fd] hover:bg-purple-200 px-3 py-1 text-[11px] font-bold text-purple-800 cursor-pointer transition"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy Update
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
