"use client";

import { useState } from "react";
import { MapPin, User, CalendarDays, Table2, Clock } from "lucide-react";
import type { TimetableCell, TimetableDayRow, WeeklyTimetableData } from "@/lib/types";

interface WeeklyTimetableTableProps {
  timetable: WeeklyTimetableData;
}

function getTodayWatWeekday(): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "Africa/Lagos",
  })
    .format(new Date())
    .toUpperCase();
}

export function WeeklyTimetableTable({ timetable }: WeeklyTimetableTableProps) {
  const [viewType, setViewType] = useState<"table" | "cards">("table");

  const todayName = getTodayWatWeekday();
  const isFullWeek = timetable.visibilityMode === "FULL_WEEK";

  // Filter days/cells: visible ONLY on the day of the lecture OR if Governor explicitly updated/added location
  const visibleDays: TimetableDayRow[] = isFullWeek
    ? timetable.days
    : timetable.days
        .map((dayRow) => {
          const isLectureDay = dayRow.day.trim().toUpperCase() === todayName;
          const filteredSlots: Record<string, TimetableCell | null> = {};
          let hasAnyVisible = false;

          for (const slot of timetable.timeSlots) {
            const cell = dayRow.slots[slot];
            if (!cell) {
              filteredSlots[slot] = null;
              continue;
            }
            const isGovernorUpdated = Boolean(
              cell.updatedAt || (cell.location && cell.location.trim().length > 0)
            );
            if (isLectureDay || isGovernorUpdated) {
              filteredSlots[slot] = cell;
              hasAnyVisible = true;
            } else {
              filteredSlots[slot] = null;
            }
          }

          return hasAnyVisible ? { day: dayRow.day, slots: filteredSlots } : null;
        })
        .filter((d): d is TimetableDayRow => Boolean(d));

  return (
    <div className="rounded-3xl bg-white p-4 shadow-xs border border-purple-100 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-block rounded-full brand-gradient text-white px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
            {isFullWeek ? "Weekly Lecture Update" : `Active Schedule • ${todayName}`}
          </span>
          <h2 className="text-base font-extrabold text-slate-900 mt-1">
            {timetable.title}
          </h2>
        </div>

        <div className="flex items-center gap-1 bg-[#f7f6fa] rounded-full p-1 border border-purple-100">
          <button
            type="button"
            onClick={() => setViewType("table")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer transition ${
              viewType === "table"
                ? "brand-gradient text-white shadow-2xs"
                : "text-slate-600"
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            Table
          </button>
          <button
            type="button"
            onClick={() => setViewType("cards")}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer transition ${
              viewType === "cards"
                ? "brand-gradient text-white shadow-2xs"
                : "text-slate-600"
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            Cards
          </button>
        </div>
      </div>

      {!isFullWeek && (
        <p className="text-[11px] text-purple-800 bg-purple-50 border border-purple-100 rounded-2xl px-3 py-2">
          Showing today&apos;s lectures ({todayName}) and slots updated by the Class Governor. Other days unlock automatically on the day of the lecture or when updated.
        </p>
      )}

      {visibleDays.length === 0 ? (
        <div className="rounded-2xl bg-[#f7f6fa] p-6 text-center space-y-2 border border-purple-100">
          <Clock className="w-8 h-8 text-purple-400 mx-auto" />
          <p className="text-sm font-bold text-slate-900">
            No lectures scheduled for {todayName}
          </p>
          <p className="text-xs text-slate-500">
            Lectures appear automatically on the day of the lecture, and you will receive an instant notification whenever the Class Governor drops or updates a timetable slot.
          </p>
        </div>
      ) : viewType === "table" ? (
        <div className="overflow-x-auto rounded-2xl border border-purple-100">
          <table className="w-full min-w-[680px] border-collapse text-center">
            <thead>
              <tr className="bg-[#1e1b4b] text-white text-[11px] font-extrabold">
                <th className="py-2.5 px-3 text-left sticky left-0 bg-[#1e1b4b] z-10 border-r border-white/10">
                  DAY
                </th>
                {timetable.timeSlots.map((slot) => (
                  <th key={slot} className="py-2.5 px-2.5 border-l border-white/10">
                    {slot}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-100 text-[11px]">
              {visibleDays.map((dayRow, idx) => (
                <tr
                  key={dayRow.day}
                  className={idx % 2 === 0 ? "bg-[#f5f3ff]/60" : "bg-white"}
                >
                  <td className="py-3 px-3 text-left font-extrabold text-white bg-[#6d28d9] sticky left-0 z-10 border-r border-purple-200 whitespace-nowrap">
                    {dayRow.day}
                  </td>
                  {timetable.timeSlots.map((slot) => {
                    const cell = dayRow.slots[slot];
                    if (!cell) {
                      return (
                        <td
                          key={slot}
                          className="py-3 px-2 text-slate-400 border-l border-purple-100"
                        >
                          -
                        </td>
                      );
                    }
                    return (
                      <td
                        key={slot}
                        className="py-2.5 px-2 border-l border-purple-100 align-top min-w-[115px]"
                      >
                        <p className="font-extrabold text-slate-900 leading-tight">
                          {cell.course_code}
                        </p>
                        <p className="text-[10px] text-slate-700 mt-0.5 leading-tight">
                          {cell.course_title}
                        </p>
                        {cell.lecturer && (
                          <p className="text-[10px] font-semibold text-purple-700 mt-0.5">
                            ({cell.lecturer})
                          </p>
                        )}
                        <div className="mt-1.5">
                          {cell.location ? (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[9px] font-extrabold">
                              <MapPin className="w-2.5 h-2.5 shrink-0" />
                              {cell.location}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 text-slate-500 px-2 py-0.5 text-[9px] font-semibold">
                              <MapPin className="w-2.5 h-2.5 shrink-0" />
                              Venue TBA
                            </span>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleDays.map((dayRow) => {
            const entries = timetable.timeSlots
              .map((slot) => ({ slot, cell: dayRow.slots[slot] }))
              .filter((e) => Boolean(e.cell));

            return (
              <div
                key={dayRow.day}
                className="rounded-2xl bg-[#f7f6fa] p-3.5 border border-purple-100 space-y-2"
              >
                <p className="text-xs font-extrabold text-purple-800 tracking-wider">
                  {dayRow.day}
                </p>
                <div className="space-y-2">
                  {entries.map(({ slot, cell }) => (
                    <div
                      key={slot}
                      className="rounded-xl bg-white p-3 border border-purple-100 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900">
                          {cell!.course_code} — {cell!.course_title}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 mt-1">
                          {cell!.lecturer && (
                            <span className="inline-flex items-center gap-1 text-purple-700 font-semibold">
                              <User className="w-3 h-3" />
                              {cell!.lecturer}
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 font-bold ${
                              cell!.location ? "text-emerald-700" : "text-slate-400"
                            }`}
                          >
                            <MapPin className="w-3 h-3" />
                            {cell!.location || "Location TBA"}
                          </span>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-purple-100 text-purple-800 px-2.5 py-1 text-[10px] font-extrabold">
                        {slot}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-[10px] text-slate-400 text-right">
        Last updated:{" "}
        {new Date(timetable.updatedAt).toLocaleString("en-NG", {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Africa/Lagos",
        })}{" "}
        WAT
      </p>
    </div>
  );
}
