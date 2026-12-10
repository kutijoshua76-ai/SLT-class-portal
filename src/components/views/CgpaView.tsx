"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookPlus,
  Calculator,
  CheckCircle2,
  Download,
  FileUp,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { StudentRecord } from "@/lib/types";
import {
  computeCumulativeStats,
  computeSemesterStats,
  createDefaultCgpaData,
  gradeToPoint,
  parseGradeSheetFile,
  scoreToGrade,
  type CgpaCourseRow,
  type GradeScale,
  type LetterGrade,
  type StudentCgpaData,
} from "@/lib/cgpa";
import type { PortalTab } from "./HomeView";

const LOCAL_CGPA_PREFIX = "slt_geology_cgpa_";

interface CgpaViewProps {
  student: StudentRecord | null;
  onNavigate: (tab: PortalTab) => void;
  onCgpaSaved?: (data: StudentCgpaData) => void;
}

export function CgpaView({
  student,
  onNavigate,
  onCgpaSaved,
}: CgpaViewProps) {
  const storageKey = `${LOCAL_CGPA_PREFIX}${student?.id || "guest"}`;

  const [data, setData] = useState<StudentCgpaData>(createDefaultCgpaData);
  const [activeSemId, setActiveSemId] = useState<string>("sem-1");
  const [showPrior, setShowPrior] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Load saved grades (Supabase DB if signed in, fallback to localStorage)
  useEffect(() => {
    let mounted = true;
    try {
      const localRaw = localStorage.getItem(storageKey);
      if (localRaw) {
        const parsed = JSON.parse(localRaw) as StudentCgpaData;
        if (parsed?.semesters?.length) {
          setData(parsed);
          setActiveSemId(parsed.semesters[0].id);
          if (parsed.priorCgpa !== null || parsed.priorUnits !== null) {
            setShowPrior(true);
          }
        }
      }
    } catch {
      // ignore storage errors
    }

    if (student) {
      fetch("/api/student/cgpa", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (!mounted || !res?.cgpaData?.semesters?.length) return;
          setData(res.cgpaData);
          setActiveSemId(res.cgpaData.semesters[0].id);
          if (
            res.cgpaData.priorCgpa !== null ||
            res.cgpaData.priorUnits !== null
          ) {
            setShowPrior(true);
          }
          localStorage.setItem(storageKey, JSON.stringify(res.cgpaData));
        })
        .catch(() => undefined);
    }

    return () => {
      mounted = false;
    };
  }, [student?.id, storageKey]);

  const activeSemester =
    data.semesters.find((s) => s.id === activeSemId) || data.semesters[0];

  const cumulative = computeCumulativeStats(data);
  const activeSemStats = activeSemester
    ? computeSemesterStats(activeSemester.courses, data.scale)
    : { gpa: 0, totalUnits: 0, totalPoints: 0 };

  function updateAndCache(next: StudentCgpaData) {
    setData(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function showMsg(type: "ok" | "err", text: string) {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  }

  function handleScaleChange(scale: GradeScale) {
    const nextSemesters = data.semesters.map((sem) => ({
      ...sem,
      courses: sem.courses.map((c) => ({
        ...c,
        grade:
          c.score !== null && c.score !== undefined
            ? scoreToGrade(c.score, scale)
            : scale === 4 && c.grade === "E"
            ? "D"
            : c.grade,
      })),
    }));
    updateAndCache({ ...data, scale, semesters: nextSemesters });
  }

  function handleAddSemester() {
    const num = data.semesters.length + 1;
    const newId = `sem-${Date.now()}`;
    const next: StudentCgpaData = {
      ...data,
      semesters: [
        ...data.semesters,
        {
          id: newId,
          name: `Semester ${num}`,
          courses: [
            {
              id: `c-${Date.now()}`,
              code: "",
              title: "",
              units: 3,
              score: null,
              grade: "A",
            },
          ],
        },
      ],
    };
    updateAndCache(next);
    setActiveSemId(newId);
  }

  function handleDeleteSemester(semId: string) {
    if (data.semesters.length <= 1) {
      showMsg("err", "At least one semester is required.");
      return;
    }
    const remaining = data.semesters.filter((s) => s.id !== semId);
    updateAndCache({ ...data, semesters: remaining });
    if (activeSemId === semId) {
      setActiveSemId(remaining[0].id);
    }
  }

  function handleAddCourse() {
    if (!activeSemester) return;
    const newCourse: CgpaCourseRow = {
      id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code: "",
      title: "",
      units: 3,
      score: null,
      grade: "A",
    };
    const nextSemesters = data.semesters.map((s) =>
      s.id === activeSemester.id
        ? { ...s, courses: [...s.courses, newCourse] }
        : s
    );
    updateAndCache({ ...data, semesters: nextSemesters });
  }

  function handleUpdateCourse(
    courseId: string,
    patch: Partial<CgpaCourseRow>
  ) {
    if (!activeSemester) return;
    const nextSemesters = data.semesters.map((s) => {
      if (s.id !== activeSemester.id) return s;
      return {
        ...s,
        courses: s.courses.map((c) => {
          if (c.id !== courseId) return c;
          const merged = { ...c, ...patch };
          if (
            patch.score !== undefined &&
            patch.score !== null &&
            !Number.isNaN(patch.score)
          ) {
            merged.grade = scoreToGrade(
              Math.max(0, Math.min(100, patch.score)),
              data.scale
            );
          }
          return merged;
        }),
      };
    });
    updateAndCache({ ...data, semesters: nextSemesters });
  }

  function handleRemoveCourse(courseId: string) {
    if (!activeSemester) return;
    const nextSemesters = data.semesters.map((s) =>
      s.id === activeSemester.id
        ? { ...s, courses: s.courses.filter((c) => c.id !== courseId) }
        : s
    );
    updateAndCache({ ...data, semesters: nextSemesters });
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !activeSemester) return;
    try {
      const imported = await parseGradeSheetFile(file, data.scale);
      if (imported.length === 0) {
        showMsg(
          "err",
          "No valid courses found. Include columns: Course Code, Units, and Grade (A-F) or Score (0-100)."
        );
        return;
      }
      const nextSemesters = data.semesters.map((s) =>
        s.id === activeSemester.id
          ? {
              ...s,
              courses: [
                ...s.courses.filter((c) => c.code.trim() !== ""),
                ...imported,
              ],
            }
          : s
      );
      updateAndCache({ ...data, semesters: nextSemesters });
      showMsg(
        "ok",
        `Uploaded ${imported.length} course(s) into ${activeSemester.name} and calculated GPA/CGPA!`
      );
    } catch (err) {
      showMsg("err", err instanceof Error ? err.message : "Upload failed.");
    } finally {
      e.target.value = "";
    }
  }

  function handleDownloadTemplate() {
    const csv =
      "Course Code,Course Title,Units,Score,Grade\n" +
      "GEY 327,Igneous Petrology,3,76,A\n" +
      "GEY 325,Structural Geology,3,65,B\n" +
      "AGP 331,Principles of Geophysics,2,72,A\n" +
      "GEY 323,Introductory Geochemistry,2,58,C\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "slt-geology-grades-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSaveToAccount() {
    updateAndCache(data);
    if (!student) {
      showMsg(
        "ok",
        "Saved on this device! Sign in anytime to sync your CGPA to your Profile."
      );
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/student/cgpa", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cgpaData: data }),
      });
      const resData = await res.json();
      if (!res.ok) {
        showMsg("err", resData.error || "Failed to sync CGPA.");
        return;
      }
      onCgpaSaved?.(resData.cgpaData);
      showMsg("ok", "Grades & CGPA saved to your SLT Geology profile!");
    } catch {
      showMsg("err", "Network error saving CGPA.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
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
            GPA &amp; CGPA Calculator
          </h1>
          <p className="text-[11px] font-semibold text-purple-600">
            EKSU {data.scale}.0 Grading Scale
          </p>
        </div>
        <div className="flex items-center bg-white rounded-full p-1 shadow-xs border border-slate-100">
          {([5, 4] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => handleScaleChange(sc)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold cursor-pointer transition ${
                data.scale === sc
                  ? "brand-gradient text-white"
                  : "text-slate-500"
              }`}
            >
              {sc}.0
            </button>
          ))}
        </div>
      </div>

      {/* Live Purple Gradient CGPA Result Card */}
      <div className="relative overflow-hidden rounded-3xl brand-gradient text-white p-5 shadow-[0_12px_28px_rgba(147,51,234,0.28)] space-y-4">
        <Sparkles className="w-5 h-5 text-white/35 absolute right-4 top-4 pointer-events-none" />
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-purple-100">
              Cumulative Grade Point Average
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-4xl font-extrabold tracking-tight">
                {cumulative.cgpa.toFixed(2)}
              </span>
              <span className="text-sm font-bold text-purple-200">
                / {data.scale}.00
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-white/15 border border-white/25 px-3.5 py-2 text-right">
            <p className="text-[10px] uppercase tracking-wider text-purple-100">
              Standing
            </p>
            <p className="text-xs font-extrabold text-white flex items-center gap-1 justify-end mt-0.5">
              <Award className="w-3.5 h-3.5 text-amber-300" />
              {cumulative.standing}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/20 text-center text-xs">
          <div>
            <p className="font-extrabold text-base">{activeSemStats.gpa.toFixed(2)}</p>
            <p className="text-[10px] text-purple-100">Semester GPA</p>
          </div>
          <div className="border-x border-white/20">
            <p className="font-extrabold text-base">{cumulative.totalUnits}</p>
            <p className="text-[10px] text-purple-100">Total Units</p>
          </div>
          <div>
            <p className="font-extrabold text-base">{cumulative.totalCourses}</p>
            <p className="text-[10px] text-purple-100">Courses</p>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-semibold border flex items-start gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Upload Grade Sheet (CSV / Excel) */}
      <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-100 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <FileUp className="w-4 h-4 text-purple-600" />
              Upload Your Grades (CSV / Excel)
            </h2>
            <p className="text-[11px] text-slate-500">
              Import your courses, credit units, and scores/grades into{" "}
              <span className="font-bold text-slate-700">
                {activeSemester?.name}
              </span>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="shrink-0 rounded-full bg-[#efe7fd] hover:bg-purple-200 text-purple-800 px-3 py-1.5 text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            Template
          </button>
        </div>

        <label className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-purple-200 bg-[#f7f6fa] hover:border-purple-400 p-3.5 cursor-pointer transition">
          <FileUp className="w-4 h-4 text-purple-600" />
          <span className="text-xs font-bold text-slate-700">
            Tap to upload grade sheet (.xlsx, .xls, .csv)
          </span>
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>
      </div>

      {/* Optional Previous CGPA Carry-Forward */}
      <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-100 space-y-3">
        <button
          type="button"
          onClick={() => setShowPrior((v) => !v)}
          className="w-full flex items-center justify-between text-left cursor-pointer"
        >
          <div>
            <p className="text-xs font-extrabold text-slate-900">
              Include Previous CGPA &amp; Units (Optional)
            </p>
            <p className="text-[11px] text-slate-500">
              Carry forward your past CGPA without re-entering old courses
            </p>
          </div>
          <span className="rounded-full bg-[#efe7fd] text-purple-800 px-3 py-1 text-[11px] font-bold">
            {showPrior ? "Hide" : "Add Prior"}
          </span>
        </button>

        {showPrior && (
          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Previous CGPA
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max={data.scale}
                value={data.priorCgpa ?? ""}
                onChange={(e) =>
                  updateAndCache({
                    ...data,
                    priorCgpa: e.target.value === "" ? null : Number(e.target.value),
                  })
                }
                placeholder={`e.g. 3.85`}
                className="w-full rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Previous Total Units
              </label>
              <input
                type="number"
                min="0"
                value={data.priorUnits ?? ""}
                onChange={(e) =>
                  updateAndCache({
                    ...data,
                    priorUnits: e.target.value === "" ? null : Number(e.target.value),
                  })
                }
                placeholder="e.g. 40"
                className="w-full rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs font-bold"
              />
            </div>
          </div>
        )}
      </div>

      {/* Semester Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {data.semesters.map((sem) => {
          const active = sem.id === activeSemester?.id;
          return (
            <button
              key={sem.id}
              type="button"
              onClick={() => setActiveSemId(sem.id)}
              className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                active
                  ? "brand-gradient text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200"
              }`}
            >
              {sem.name}
            </button>
          );
        })}
        <button
          type="button"
          onClick={handleAddSemester}
          className="shrink-0 rounded-full bg-[#efe7fd] text-purple-800 px-3 py-2 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Semester
        </button>
      </div>

      {/* Active Semester Course Editor */}
      {activeSemester && (
        <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-100 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={activeSemester.name}
              onChange={(e) =>
                updateAndCache({
                  ...data,
                  semesters: data.semesters.map((s) =>
                    s.id === activeSemester.id ? { ...s, name: e.target.value } : s
                  ),
                })
              }
              className="text-sm font-extrabold text-slate-900 bg-transparent border-b border-transparent focus:border-purple-400 focus:outline-none min-w-0 flex-1"
            />
            {data.semesters.length > 1 && (
              <button
                type="button"
                onClick={() => handleDeleteSemester(activeSemester.id)}
                className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer shrink-0"
              >
                Remove Semester
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {activeSemester.courses.map((course) => {
              const pts = gradeToPoint(course.grade, data.scale);
              return (
                <div
                  key={course.id}
                  className="rounded-2xl bg-[#f7f6fa] p-3 border border-purple-100/70 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={course.code}
                      onChange={(e) =>
                        handleUpdateCourse(course.id, { code: e.target.value.toUpperCase() })
                      }
                      placeholder="Course Code (e.g. GEY 327)"
                      className="flex-1 min-w-0 rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-xs font-extrabold uppercase"
                    />
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        title={`${pts} points/unit`}
                        className="w-8 h-8 rounded-full brand-gradient text-white text-xs font-extrabold flex items-center justify-center shadow-2xs"
                      >
                        {course.grade}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCourse(course.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={course.title}
                    onChange={(e) =>
                      handleUpdateCourse(course.id, { title: e.target.value })
                    }
                    placeholder="Course Title (optional)"
                    className="w-full rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-xs"
                  />

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Units
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="12"
                        value={course.units}
                        onChange={(e) =>
                          handleUpdateCourse(course.id, {
                            units: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="w-full rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Score (0-100)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={course.score ?? ""}
                        onChange={(e) =>
                          handleUpdateCourse(course.id, {
                            score:
                              e.target.value === "" ? null : Number(e.target.value),
                          })
                        }
                        placeholder="Optional"
                        className="w-full rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Grade
                      </label>
                      <select
                        value={course.grade}
                        onChange={(e) =>
                          handleUpdateCourse(course.id, {
                            score: null,
                            grade: e.target.value as LetterGrade,
                          })
                        }
                        className="w-full rounded-xl bg-white border border-slate-200 px-2 py-1.5 text-xs font-extrabold text-purple-800"
                      >
                        {(data.scale === 5
                          ? (["A", "B", "C", "D", "E", "F"] as const)
                          : (["A", "B", "C", "D", "F"] as const)
                        ).map((g) => (
                          <option key={g} value={g}>
                            {g} ({gradeToPoint(g, data.scale)} pts)
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={handleAddCourse}
              className="rounded-2xl bg-[#efe7fd] hover:bg-purple-200 text-purple-900 py-2.5 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <BookPlus className="w-4 h-4" />
              Add Course
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveToAccount}
              className="rounded-2xl brand-gradient text-white py-2.5 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : "Save Grades"}
            </button>
          </div>
        </div>
      )}

      {/* EKSU Grading Key Reference */}
      <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-100 space-y-2">
        <p className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
          <Calculator className="w-4 h-4 text-purple-600" />
          Grading Key ({data.scale}.0 Scale)
        </p>
        <div className="grid grid-cols-3 gap-1.5 text-[11px]">
          <div className="rounded-xl bg-[#f7f6fa] px-2.5 py-1.5 font-semibold">
            A (70–100): {data.scale} pts
          </div>
          <div className="rounded-xl bg-[#f7f6fa] px-2.5 py-1.5 font-semibold">
            B (60–69): {data.scale === 5 ? 4 : 3} pts
          </div>
          <div className="rounded-xl bg-[#f7f6fa] px-2.5 py-1.5 font-semibold">
            C (50–59): {data.scale === 5 ? 3 : 2} pts
          </div>
          <div className="rounded-xl bg-[#f7f6fa] px-2.5 py-1.5 font-semibold">
            D (45–49): {data.scale === 5 ? 2 : 1} pt
          </div>
          {data.scale === 5 && (
            <div className="rounded-xl bg-[#f7f6fa] px-2.5 py-1.5 font-semibold">
              E (40–44): 1 pt
            </div>
          )}
          <div className="rounded-xl bg-[#f7f6fa] px-2.5 py-1.5 font-semibold">
            F (0–{data.scale === 5 ? 39 : 44}): 0 pts
          </div>
        </div>
      </div>
    </div>
  );
}
