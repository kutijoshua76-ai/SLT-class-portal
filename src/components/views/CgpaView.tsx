"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  BookPlus,
  Calculator,
  CheckCircle2,
  Download,
  FileText,
  FileUp,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { StudentRecord } from "@/lib/types";
import {
  OFFICIAL_CURRICULUM_SEMESTER_IDS,
  build100LevelSemesters,
  build200LevelSemesters,
  build300LevelSemesters,
  computeCumulativeStats,
  computeSemesterStats,
  createDefaultCgpaData,
  gradeToPoint,
  isLegacyPlaceholderCgpaData,
  isValidLetterGrade,
  mergeWithMissingCurriculumSemesters,
  scoreToGrade,
  type CgpaCourseRow,
  type CourseGradeInput,
  type GradeScale,
  type LetterGrade,
  type StudentCgpaData,
} from "@/lib/cgpa";
import { extractGradesFromImageFile } from "@/lib/notifications/browser-ocr";
import type { ResultExtractionOutput } from "@/lib/parsers/result-extractor";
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
  const [activeLevel, setActiveLevel] = useState<"100L" | "200L" | "300L" | "ALL">("300L");
  const [activeSemId, setActiveSemId] = useState<string>("300l-sem-1");
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [showTools, setShowTools] = useState(false);
  const [uploadTargetSemId, setUploadTargetSemId] = useState<string>("AUTO");
  const [extracting, setExtracting] = useState(false);
  const [extractStatus, setExtractStatus] = useState<string | null>(null);
  const [extractPct, setExtractPct] = useState<number>(0);
  const [showPrior, setShowPrior] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    let mounted = true;
    try {
      const localRaw = localStorage.getItem(storageKey);
      if (localRaw) {
        const parsed = JSON.parse(localRaw) as StudentCgpaData;
        if (parsed?.semesters?.length && !isLegacyPlaceholderCgpaData(parsed)) {
          const merged = mergeWithMissingCurriculumSemesters(parsed);
          setData(merged);
          if (merged.semesters.length !== parsed.semesters.length) {
            localStorage.setItem(storageKey, JSON.stringify(merged));
          }
          const sem300 = merged.semesters.find((s) => s.id === "300l-sem-1");
          setActiveSemId(sem300 ? sem300.id : merged.semesters[0].id);
          if (!sem300) setActiveLevel("ALL");
          if (merged.priorCgpa !== null || merged.priorUnits !== null) {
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
          if (isLegacyPlaceholderCgpaData(res.cgpaData)) return;
          const merged = mergeWithMissingCurriculumSemesters(res.cgpaData);
          setData(merged);
          const sem300 = merged.semesters.find((s) => s.id === "300l-sem-1");
          setActiveSemId(sem300 ? sem300.id : merged.semesters[0].id);
          if (!sem300) setActiveLevel("ALL");
          if (
            merged.priorCgpa !== null ||
            merged.priorUnits !== null
          ) {
            setShowPrior(true);
          }
          localStorage.setItem(storageKey, JSON.stringify(merged));
          if (merged.semesters.length !== res.cgpaData.semesters.length) {
            fetch("/api/student/cgpa", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ cgpaData: merged }),
            }).catch(() => undefined);
          }
        })
        .catch(() => undefined);
    }

    return () => {
      mounted = false;
    };
  }, [student?.id, storageKey]);

  function getSemesterLevel(
    sem: StudentCgpaData["semesters"][number]
  ): "100L" | "200L" | "300L" | "CUSTOM" {
    if (sem.level === "100L" || sem.id.startsWith("100l")) return "100L";
    if (sem.level === "200L" || sem.id.startsWith("200l")) return "200L";
    if (sem.level === "300L" || sem.id.startsWith("300l")) return "300L";
    return "CUSTOM";
  }

  const visibleSemesters =
    activeLevel === "ALL"
      ? data.semesters
      : data.semesters.filter((s) => {
          const lvl = getSemesterLevel(s);
          return lvl === activeLevel || lvl === "CUSTOM";
        });

  const activeSemester =
    visibleSemesters.find((s) => s.id === activeSemId) ||
    visibleSemesters[0] ||
    data.semesters[0];

  const cumulative = computeCumulativeStats(data);
  const level100Stats = computeCumulativeStats({
    ...data,
    priorCgpa: null,
    priorUnits: null,
    semesters: data.semesters.filter((s) => getSemesterLevel(s) === "100L"),
  });
  const level200Stats = computeCumulativeStats({
    ...data,
    priorCgpa: null,
    priorUnits: null,
    semesters: data.semesters.filter((s) => getSemesterLevel(s) === "200L"),
  });
  const level300Stats = computeCumulativeStats({
    ...data,
    priorCgpa: null,
    priorUnits: null,
    semesters: data.semesters.filter((s) => getSemesterLevel(s) === "300L"),
  });
  const activeSemStats = activeSemester
    ? computeSemesterStats(activeSemester.courses, data.scale)
    : { gpa: 0, totalUnits: 0, registeredUnits: 0, totalPoints: 0, gradedCount: 0, totalCount: 0 };

  const gradeOptions: LetterGrade[] =
    data.scale === 5 ? ["A", "B", "C", "D", "E", "F"] : ["A", "B", "C", "D", "F"];

  function updateAndCache(next: StudentCgpaData) {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setData(stamped);
    try {
      localStorage.setItem(storageKey, JSON.stringify(stamped));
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

  function handleSelectLevel(lvl: "100L" | "200L" | "300L" | "ALL") {
    setActiveLevel(lvl);
    setEditingCourseId(null);
    if (lvl !== "ALL") {
      const firstForLevel = data.semesters.find((s) => getSemesterLevel(s) === lvl);
      if (firstForLevel) setActiveSemId(firstForLevel.id);
    }
  }

  function handleJumpToSemester(sem: StudentCgpaData["semesters"][number]) {
    const lvl = getSemesterLevel(sem);
    if (lvl === "100L" || lvl === "200L" || lvl === "300L") {
      setActiveLevel(lvl);
    } else {
      setActiveLevel("ALL");
    }
    setActiveSemId(sem.id);
    setEditingCourseId(null);
  }

  function handleReloadLevelCourses() {
    if (activeLevel === "100L") {
      const others = data.semesters.filter((s) => getSemesterLevel(s) !== "100L");
      const fresh100L = build100LevelSemesters();
      updateAndCache({ ...data, semesters: [...fresh100L, ...others] });
      setActiveSemId("100l-sem-1");
      setEditingCourseId(null);
      showMsg("ok", "100 Level First & Second Semester courses reloaded cleanly.");
      return;
    }
    if (activeLevel === "200L") {
      const others100 = data.semesters.filter((s) => getSemesterLevel(s) === "100L");
      const othersRest = data.semesters.filter(
        (s) => getSemesterLevel(s) !== "100L" && getSemesterLevel(s) !== "200L"
      );
      const fresh200L = build200LevelSemesters();
      updateAndCache({ ...data, semesters: [...others100, ...fresh200L, ...othersRest] });
      setActiveSemId("200l-sem-1");
      setEditingCourseId(null);
      showMsg("ok", "200 Level First & Second Semester courses reloaded cleanly.");
      return;
    }
    if (activeLevel === "300L") {
      const others = data.semesters.filter((s) => getSemesterLevel(s) !== "300L");
      const fresh300L = build300LevelSemesters();
      updateAndCache({ ...data, semesters: [...others, ...fresh300L] });
      setActiveSemId("300l-sem-1");
      setEditingCourseId(null);
      showMsg("ok", "300 Level First Semester courses reloaded cleanly.");
      return;
    }
    const freshAll = [
      ...build100LevelSemesters(),
      ...build200LevelSemesters(),
      ...build300LevelSemesters(),
    ];
    updateAndCache({
      ...data,
      priorCgpa: null,
      priorUnits: null,
      semesters: freshAll,
    });
    setActiveSemId("300l-sem-1");
    setEditingCourseId(null);
    showMsg("ok", "All 100L, 200L & 300L First Semester courses reloaded.");
  }

  function handleAddSemester() {
    const num = data.semesters.length + 1;
    const newId = `sem-${Date.now()}`;
    const levelLabel = activeLevel === "ALL" ? "" : `${activeLevel} • `;
    const next: StudentCgpaData = {
      ...data,
      semesters: [
        ...data.semesters,
        {
          id: newId,
          ...(activeLevel !== "ALL" ? { level: activeLevel } : {}),
          name: `${levelLabel}Extra Semester ${num}`,
          courses: [
            {
              id: `c-${Date.now()}`,
              code: "",
              title: "",
              units: 2,
              score: null,
              grade: "",
            },
          ],
        },
      ],
    };
    updateAndCache(next);
    setActiveSemId(newId);
  }

  function handleDeleteSemester(semId: string) {
    if (OFFICIAL_CURRICULUM_SEMESTER_IDS.has(semId)) {
      showMsg("err", "Official EKSU semesters cannot be removed — use Clear Grades instead.");
      return;
    }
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
    const newId = `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newCourse: CgpaCourseRow = {
      id: newId,
      code: "",
      title: "",
      units: 2,
      score: null,
      grade: "",
    };
    const nextSemesters = data.semesters.map((s) =>
      s.id === activeSemester.id
        ? { ...s, courses: [...s.courses, newCourse] }
        : s
    );
    updateAndCache({ ...data, semesters: nextSemesters });
    setEditingCourseId(newId);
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

  function handleToggleGrade(course: CgpaCourseRow, letter: LetterGrade) {
    const nextGrade: CourseGradeInput = course.grade === letter ? "" : letter;
    handleUpdateCourse(course.id, { score: null, grade: nextGrade });
  }

  function handleClearSemesterGrades() {
    if (!activeSemester) return;
    const nextSemesters = data.semesters.map((s) =>
      s.id === activeSemester.id
        ? {
            ...s,
            courses: s.courses.map((c) => ({ ...c, score: null, grade: "" as CourseGradeInput })),
          }
        : s
    );
    updateAndCache({ ...data, semesters: nextSemesters });
    showMsg("ok", `Cleared entered grades for ${activeSemester.name}.`);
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

  function applyExtractedGrades(result: ResultExtractionOutput) {
    if (!result.extracted || result.extracted.length === 0) {
      showMsg(
        "err",
        "Could not detect course grades from that file. Make sure course codes (e.g. BIO101, GEY 313) and grades (A–F) or scores (0–100) are clearly visible, or pick the exact Target Semester above."
      );
      return;
    }

    const normKey = (raw: string) =>
      raw
        .toUpperCase()
        .replace(/\bEKSU[-\s]?/g, "")
        .replace(/[^A-Z0-9]/g, "");

    let updatedCount = 0;
    let addedCount = 0;
    const touchedSemesters = new Set<string>();

    const nextSemesters = data.semesters.map((sem) => {
      const itemsForSem = result.extracted.filter((item) => {
        const destId =
          uploadTargetSemId === "AUTO"
            ? item.semesterId || result.detectedSemesterId
            : uploadTargetSemId;
        return destId === sem.id;
      });

      if (itemsForSem.length === 0) return sem;
      touchedSemesters.add(sem.id);

      const updatedCourses = sem.courses.map((c) => {
        const cNorm = normKey(c.code);
        const match = itemsForSem.find(
          (item) =>
            (item.courseId && item.courseId === c.id) ||
            (cNorm && normKey(item.code) === cNorm)
        );
        if (!match) return c;
        updatedCount++;
        return {
          ...c,
          score: match.score,
          grade: match.grade,
        };
      });

      // Add any custom/extra courses not already in this semester
      const existingNorms = new Set(updatedCourses.map((c) => normKey(c.code)));
      const extraRows: CgpaCourseRow[] = [];
      for (const item of itemsForSem) {
        const iNorm = normKey(item.code);
        if (
          (item.courseId && updatedCourses.some((c) => c.id === item.courseId)) ||
          (iNorm && existingNorms.has(iNorm))
        ) {
          continue;
        }
        addedCount++;
        extraRows.push({
          id: `ext-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          code: item.code,
          title: item.title,
          units: item.units,
          score: item.score,
          grade: item.grade,
        });
      }

      return {
        ...sem,
        courses: [
          ...updatedCourses.filter((c) => c.code.trim() !== ""),
          ...extraRows,
        ],
      };
    });

    const nextData: StudentCgpaData = { ...data, semesters: nextSemesters };
    updateAndCache(nextData);

    const primarySemId =
      uploadTargetSemId !== "AUTO"
        ? uploadTargetSemId
        : result.detectedSemesterId || Array.from(touchedSemesters)[0];
    const targetSemObj = nextSemesters.find((s) => s.id === primarySemId);
    if (targetSemObj) {
      handleJumpToSemester(targetSemObj);
    }

    const semStats = targetSemObj
      ? computeSemesterStats(targetSemObj.courses, nextData.scale)
      : null;
    const cumStats = computeCumulativeStats(nextData);

    showMsg(
      "ok",
      `Picked ${updatedCount + addedCount} grade(s) into ${targetSemObj?.name || "semester"}! ${
        semStats ? `Semester GPA: ${semStats.gpa.toFixed(2)} • ` : ""
      }Cumulative CGPA: ${cumStats.cgpa.toFixed(2)}. Tap Save Grades to sync.`
    );
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.toLowerCase().split(".").pop() ?? "";
    const isImage =
      file.type.startsWith("image/") ||
      ["png", "jpg", "jpeg", "webp", "bmp", "gif"].includes(ext);

    setExtracting(true);
    setExtractPct(5);
    setExtractStatus(
      isImage
        ? "Scanning result image..."
        : "Extracting courses & grades from document..."
    );

    try {
      if (isImage) {
        const result = await extractGradesFromImageFile(
          file,
          data.scale,
          uploadTargetSemId,
          (pct, label) => {
            setExtractPct(pct);
            setExtractStatus(label);
          }
        );
        applyExtractedGrades(result);
        return;
      }

      const formData = new FormData();
      formData.append("file", file);
      formData.append("scale", String(data.scale));
      formData.append("targetSemesterId", uploadTargetSemId);

      setExtractPct(50);
      const res = await fetch("/api/student/cgpa/extract", {
        method: "POST",
        body: formData,
      });
      const payload = await res.json();
      if (!res.ok) {
        showMsg("err", payload.error || "Failed to extract grades from document.");
        return;
      }
      setExtractPct(100);
      applyExtractedGrades(payload as ResultExtractionOutput);
    } catch (err) {
      showMsg("err", err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setExtracting(false);
      setExtractStatus(null);
      setExtractPct(0);
      e.target.value = "";
    }
  }

  function handleDownloadTemplate() {
    const csv =
      "Course Code,Course Title,Units,Score,Grade\n" +
      "BIO101,General Biology I,2,74,A\n" +
      "CHM101,General Chemistry I,2,65,B\n" +
      "GEY101,Introductory Geology I,2,78,A\n" +
      "COS101,Introduction to Computing Science,3,61,B\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "slt-geology-100l-grades-template.csv";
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
            SLT Geology • EKSU {data.scale}.0 Scale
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

      {/* Level Switcher Bar (100L, 200L, 300L Current, All) */}
      <div className="flex items-center justify-between gap-2 bg-white rounded-2xl p-2 shadow-xs border border-purple-100">
        <div className="flex items-center gap-1 overflow-x-auto">
          {(
            [
              { id: "100L", label: "100L" },
              { id: "200L", label: "200L" },
              { id: "300L", label: "300L Now" },
              { id: "ALL", label: "All" },
            ] as const
          ).map((lvl) => {
            const isSelected = activeLevel === lvl.id;
            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => handleSelectLevel(lvl.id)}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-extrabold inline-flex items-center gap-1 transition cursor-pointer shrink-0 ${
                  isSelected
                    ? "brand-gradient text-white shadow-2xs"
                    : "bg-[#f7f6fa] text-slate-600 hover:bg-purple-50"
                }`}
              >
                {isSelected && <BookOpen className="w-3.5 h-3.5" />}
                {lvl.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={handleReloadLevelCourses}
          title={`Reload official EKSU ${activeLevel === "ALL" ? "100L, 200L & 300L" : activeLevel} courses`}
          className="rounded-xl bg-[#efe7fd] hover:bg-purple-200 text-purple-800 px-2.5 py-1.5 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          {activeLevel === "ALL" ? "Reset All" : `Reset ${activeLevel}`}
        </button>
      </div>

      {/* Live Purple Gradient CGPA & Per-Semester GPA Card */}
      <div className="relative overflow-hidden rounded-3xl brand-gradient text-white p-5 shadow-[0_12px_28px_rgba(147,51,234,0.28)] space-y-4">
        <Sparkles className="w-5 h-5 text-white/35 absolute right-4 top-4 pointer-events-none" />
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-purple-100">
              Cumulative CGPA (100L – 300L)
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

        {/* All Semesters Live GPA Breakdown Grid */}
        <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/20">
          {data.semesters.map((sem, idx) => {
            const st = computeSemesterStats(sem.courses, data.scale);
            const isSelected = sem.id === activeSemester?.id;
            const spanFull =
              data.semesters.length % 2 === 1 && idx === data.semesters.length - 1;
            const isCurrent300 = sem.id === "300l-sem-1";
            return (
              <button
                key={sem.id}
                type="button"
                onClick={() => handleJumpToSemester(sem)}
                className={`rounded-2xl px-3 py-2 text-left transition cursor-pointer border ${
                  spanFull ? "col-span-2" : ""
                } ${
                  isSelected
                    ? "bg-white text-purple-900 border-white shadow-sm"
                    : "bg-white/15 text-white border-white/20 hover:bg-white/20"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wide truncate">
                    {sem.name
                      .replace("First Semester", "1st Sem")
                      .replace("Second Semester", "2nd Sem")}
                    {isCurrent300 ? " (Current)" : ""}
                  </span>
                  <span
                    className={`text-[10px] font-bold ${
                      isSelected ? "text-purple-600" : "text-purple-100"
                    }`}
                  >
                    {st.gradedCount}/{st.totalCount}
                  </span>
                </div>
                <div className="flex items-baseline justify-between mt-0.5">
                  <span className="text-base font-extrabold leading-tight">
                    {st.gpa.toFixed(2)} GPA
                  </span>
                  <span
                    className={`text-[10px] font-semibold ${
                      isSelected ? "text-slate-500" : "text-purple-100"
                    }`}
                  >
                    {st.totalUnits}/{st.registeredUnits}u
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-white/15 text-[10px] text-purple-100 text-center">
          <div>
            100L:{" "}
            <strong className="text-white">{level100Stats.cgpa.toFixed(2)}</strong>
          </div>
          <div className="border-x border-white/20">
            200L:{" "}
            <strong className="text-white">{level200Stats.cgpa.toFixed(2)}</strong>
          </div>
          <div className="border-r border-white/20">
            300L:{" "}
            <strong className="text-white">{level300Stats.cgpa.toFixed(2)}</strong>
          </div>
          <div>
            Units: <strong className="text-white">{cumulative.totalUnits}</strong>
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

      {/* Result Screenshot / Document Upload & Carry-Forward Tools (Top for Easy Access) */}
      <div className="rounded-3xl bg-white p-4 shadow-xs border border-purple-100 space-y-3">
        <button
          type="button"
          onClick={() => setShowTools((v) => !v)}
          className="w-full flex items-center justify-between text-left cursor-pointer"
        >
          <div>
            <p className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
              <FileUp className="w-4 h-4 text-purple-600" />
              Upload Result Image, PDF, Word Doc or Excel
            </p>
            <p className="text-[11px] text-slate-500">
              Forgot grades? Upload result screenshot/doc — auto-picks grades &amp; calculates GPA/CGPA
            </p>
          </div>
          <span className="rounded-full bg-[#efe7fd] text-purple-800 px-3 py-1 text-[11px] font-bold shrink-0">
            {showTools ? "Hide" : "Open"}
          </span>
        </button>

        {showTools && (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-end">
              <div>
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                  Target Semester to Fill
                </label>
                <select
                  value={uploadTargetSemId}
                  onChange={(e) => setUploadTargetSemId(e.target.value)}
                  className="w-full rounded-xl bg-[#f7f6fa] border border-purple-200 px-3 py-2 text-xs font-bold text-slate-800"
                >
                  <option value="AUTO">Auto-Detect Semester from Document</option>
                  {data.semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="rounded-full bg-[#efe7fd] hover:bg-purple-200 text-purple-800 px-3 py-2 text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  CSV Template
                </button>
              </div>
            </div>

            <label
              className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-purple-200 bg-[#f7f6fa] hover:border-purple-400 p-3.5 text-center transition ${
                extracting ? "opacity-75 pointer-events-none" : "cursor-pointer"
              }`}
            >
              {extracting ? (
                <>
                  <Loader2 className="w-5 h-5 text-purple-600 animate-spin" />
                  <span className="text-xs font-extrabold text-purple-800">
                    {extractStatus || "Scanning result..."}
                  </span>
                  <div className="w-full max-w-[220px] h-1.5 rounded-full bg-purple-100 overflow-hidden mt-0.5">
                    <div
                      className="h-full brand-gradient transition-all duration-300"
                      style={{ width: `${extractPct}%` }}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 text-purple-700">
                    <FileUp className="w-4 h-4" />
                    <FileText className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-extrabold text-slate-800">
                    Tap to upload Result Screenshot, PDF, Word (.docx) or Excel
                  </span>
                  <span className="text-[10px] text-slate-500">
                    Supports PNG, JPG, PDF, DOCX, XLSX, CSV
                  </span>
                </>
              )}
              <input
                type="file"
                accept="image/*,.pdf,.docx,.xlsx,.xls,.csv"
                onChange={handleFileUpload}
                disabled={extracting}
                className="hidden"
              />
            </label>

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <button
                type="button"
                onClick={() => setShowPrior((v) => !v)}
                className="text-xs font-extrabold text-purple-800 hover:underline cursor-pointer"
              >
                {showPrior
                  ? "Hide Previous CGPA Fields"
                  : "+ Include Previous CGPA & Units"}
              </button>
              {showPrior && (
                <div className="grid grid-cols-2 gap-2.5">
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
                          priorCgpa:
                            e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                      placeholder="e.g. 4.15"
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
                          priorUnits:
                            e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                      placeholder="e.g. 40"
                      className="w-full rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs font-bold"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Quick Instructions Strip */}
      <div className="rounded-2xl bg-[#efe7fd] border border-purple-200/80 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px] text-purple-950">
        <span>
          Tap <strong>A–F</strong> (or enter a score 0–100) for each course below. Unselected courses won&apos;t affect your GPA until graded.
        </span>
      </div>

      {/* Semester Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {visibleSemesters.map((sem) => {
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

      {/* Active Semester Course List */}
      {activeSemester && (
        <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-100 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                {activeSemester.name}
              </h2>
              <p className="text-[11px] text-slate-500">
                {activeSemStats.totalCount} Courses • {activeSemStats.registeredUnits} Total Units • Semester GPA:{" "}
                <strong className="text-purple-700">
                  {activeSemStats.gpa.toFixed(2)}
                </strong>
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activeSemStats.gradedCount > 0 && (
                <button
                  type="button"
                  onClick={handleClearSemesterGrades}
                  className="rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 px-2.5 py-1 text-[10px] font-bold cursor-pointer"
                >
                  Clear Grades
                </button>
              )}
              {data.semesters.length > 1 &&
                !OFFICIAL_CURRICULUM_SEMESTER_IDS.has(activeSemester.id) && (
                  <button
                    type="button"
                    onClick={() => handleDeleteSemester(activeSemester.id)}
                    className="text-[10px] font-bold text-red-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
            </div>
          </div>

          <div className="space-y-2.5">
            {activeSemester.courses.map((course, idx) => {
              const isGraded = isValidLetterGrade(course.grade);
              const pts = gradeToPoint(course.grade, data.scale);
              const isEditing =
                editingCourseId === course.id || !course.code.trim();

              return (
                <div
                  key={course.id}
                  className={`rounded-2xl p-3 border transition space-y-2.5 ${
                    isGraded
                      ? "bg-[#f7f6fa] border-purple-200"
                      : "bg-white border-slate-200"
                  }`}
                >
                  {/* Top Row: Course Info + Units Badge + Edit/Delete */}
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={course.code}
                          onChange={(e) =>
                            handleUpdateCourse(course.id, {
                              code: e.target.value.toUpperCase(),
                            })
                          }
                          placeholder="Code (e.g. GEY101)"
                          className="col-span-2 rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-xs font-extrabold uppercase"
                        />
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
                          placeholder="Units"
                          className="rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-center"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={course.title}
                          onChange={(e) =>
                            handleUpdateCourse(course.id, { title: e.target.value })
                          }
                          placeholder="Course Title"
                          className="flex-1 rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingCourseId(null)}
                          className="rounded-xl brand-gradient text-white px-3 py-1.5 text-[11px] font-extrabold cursor-pointer shrink-0"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-bold text-slate-400">
                            {idx + 1}.
                          </span>
                          <span className="text-xs font-extrabold text-slate-900">
                            {course.code}
                          </span>
                          <span className="rounded-full bg-[#efe7fd] text-purple-800 px-2 py-0.5 text-[10px] font-extrabold">
                            {course.units} {course.units === 1 ? "Unit" : "Units"}
                          </span>
                          {course.status && (
                            <span className="text-[10px] font-semibold text-slate-400">
                              • {course.status}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                          {course.title}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingCourseId(course.id)}
                          title="Edit course details"
                          className="p-1.5 text-slate-400 hover:text-purple-700 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveCourse(course.id)}
                          title="Remove course"
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Quick 1-Tap Grade Buttons + Optional Score Box */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-1 flex-wrap">
                      {gradeOptions.map((letter) => {
                        const selected = course.grade === letter;
                        return (
                          <button
                            key={letter}
                            type="button"
                            onClick={() => handleToggleGrade(course, letter)}
                            className={`w-8 h-8 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                              selected
                                ? "brand-gradient text-white shadow-xs"
                                : "bg-white text-slate-600 border border-slate-200 hover:border-purple-300"
                            }`}
                          >
                            {letter}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={course.score ?? ""}
                        onChange={(e) => {
                          const raw = e.target.value;
                          handleUpdateCourse(course.id, {
                            score: raw === "" ? null : Number(raw),
                            ...(raw === "" && course.score !== null ? { grade: "" } : {}),
                          });
                        }}
                        placeholder="Score"
                        aria-label={`Numeric score for ${course.code}`}
                        className="w-16 rounded-xl bg-white border border-slate-200 px-2 py-1.5 text-xs font-bold text-center"
                      />
                      <span className="text-[10px] font-bold text-slate-400 w-10 text-right">
                        {isGraded ? `${pts * course.units}pt` : "—"}
                      </span>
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
              Add Extra Course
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
          EKSU Grading Key ({data.scale}.0 Scale)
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
