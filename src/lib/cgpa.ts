import * as XLSX from "xlsx";
import Papa from "papaparse";

export type GradeScale = 5 | 4;
export type LetterGrade = "A" | "B" | "C" | "D" | "E" | "F";

export interface CgpaCourseRow {
  id: string;
  code: string;
  title: string;
  units: number;
  score?: number | null;
  grade: LetterGrade;
}

export interface CgpaSemester {
  id: string;
  name: string;
  courses: CgpaCourseRow[];
}

export interface StudentCgpaData {
  scale: GradeScale;
  priorCgpa: number | null;
  priorUnits: number | null;
  semesters: CgpaSemester[];
  updatedAt: string;
}

export function createDefaultCgpaData(): StudentCgpaData {
  return {
    scale: 5,
    priorCgpa: null,
    priorUnits: null,
    semesters: [
      {
        id: "sem-1",
        name: "Current Semester",
        courses: [
          { id: "c-1", code: "GEY 327", title: "Igneous Petrology", units: 3, score: null, grade: "A" },
          { id: "c-2", code: "GEY 325", title: "Structural Geology", units: 3, score: null, grade: "B" },
        ],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function scoreToGrade(score: number, scale: GradeScale = 5): LetterGrade {
  if (scale === 4) {
    if (score >= 70) return "A";
    if (score >= 60) return "B";
    if (score >= 50) return "C";
    if (score >= 45) return "D";
    return "F";
  }
  // Standard Nigerian University / EKSU 5.0 Grading Scale
  if (score >= 70) return "A";
  if (score >= 60) return "B";
  if (score >= 50) return "C";
  if (score >= 45) return "D";
  if (score >= 40) return "E";
  return "F";
}

export function gradeToPoint(grade: LetterGrade, scale: GradeScale = 5): number {
  if (scale === 4) {
    switch (grade) {
      case "A":
        return 4;
      case "B":
        return 3;
      case "C":
        return 2;
      case "D":
        return 1;
      default:
        return 0;
    }
  }
  switch (grade) {
    case "A":
      return 5;
    case "B":
      return 4;
    case "C":
      return 3;
    case "D":
      return 2;
    case "E":
      return 1;
    case "F":
    default:
      return 0;
  }
}

export function computeSemesterStats(
  courses: CgpaCourseRow[],
  scale: GradeScale
): { gpa: number; totalUnits: number; totalPoints: number } {
  let totalUnits = 0;
  let totalPoints = 0;
  for (const c of courses) {
    const units = Number(c.units) || 0;
    if (units <= 0) continue;
    totalUnits += units;
    totalPoints += units * gradeToPoint(c.grade, scale);
  }
  return {
    gpa: totalUnits > 0 ? Number((totalPoints / totalUnits).toFixed(2)) : 0,
    totalUnits,
    totalPoints,
  };
}

export function computeCumulativeStats(data: StudentCgpaData): {
  cgpa: number;
  totalUnits: number;
  totalPoints: number;
  totalCourses: number;
  standing: string;
} {
  let totalUnits = 0;
  let totalPoints = 0;
  let totalCourses = 0;

  if (
    data.priorCgpa !== null &&
    data.priorUnits !== null &&
    data.priorUnits > 0 &&
    data.priorCgpa >= 0
  ) {
    totalUnits += data.priorUnits;
    totalPoints += data.priorCgpa * data.priorUnits;
  }

  for (const sem of data.semesters) {
    const semStats = computeSemesterStats(sem.courses, data.scale);
    totalUnits += semStats.totalUnits;
    totalPoints += semStats.totalPoints;
    totalCourses += sem.courses.filter((c) => Number(c.units) > 0).length;
  }

  const cgpa = totalUnits > 0 ? Number((totalPoints / totalUnits).toFixed(2)) : 0;
  return {
    cgpa,
    totalUnits,
    totalPoints,
    totalCourses,
    standing: getAcademicStanding(cgpa, data.scale, totalUnits > 0),
  };
}

export function getAcademicStanding(
  cgpa: number,
  scale: GradeScale,
  hasUnits = true
): string {
  if (!hasUnits) return "No Units Yet";
  if (scale === 4) {
    if (cgpa >= 3.5) return "First Class";
    if (cgpa >= 3.0) return "Second Class Upper (2:1)";
    if (cgpa >= 2.0) return "Second Class Lower (2:2)";
    if (cgpa >= 1.0) return "Third Class";
    return "Pass / Probation";
  }
  if (cgpa >= 4.5) return "First Class Honours";
  if (cgpa >= 3.5) return "Second Class Upper (2:1)";
  if (cgpa >= 2.4) return "Second Class Lower (2:2)";
  if (cgpa >= 1.5) return "Third Class";
  if (cgpa >= 1.0) return "Pass";
  return "Probation";
}

function normalizeLetterGrade(raw: string, scale: GradeScale): LetterGrade {
  const trimmed = raw.trim().toUpperCase();
  if (["A", "B", "C", "D", "E", "F"].includes(trimmed)) {
    if (scale === 4 && trimmed === "E") return "D";
    return trimmed as LetterGrade;
  }
  const num = Number(trimmed);
  if (!Number.isNaN(num) && num >= 0 && num <= 100) {
    return scoreToGrade(num, scale);
  }
  return "F";
}

export async function parseGradeSheetFile(
  file: File,
  scale: GradeScale = 5
): Promise<CgpaCourseRow[]> {
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  let matrix: unknown[][] = [];

  if (ext === "csv") {
    const text = await file.text();
    matrix = Papa.parse<string[]>(text, { skipEmptyLines: true }).data;
  } else if (ext === "xlsx" || ext === "xls") {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const first = wb.SheetNames[0];
    if (!first) return [];
    matrix = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[first], { header: 1 });
  } else {
    throw new Error("Please upload a CSV (.csv) or Excel (.xlsx, .xls) grade file.");
  }

  if (matrix.length === 0) return [];
  const rows = matrix.map((r) =>
    (Array.isArray(r) ? r : []).map((c) => String(c ?? "").trim())
  );

  let codeIdx = -1;
  let titleIdx = -1;
  let unitsIdx = -1;
  let gradeIdx = -1;
  let scoreIdx = -1;
  let startRow = 0;

  for (let i = 0; i < Math.min(4, rows.length); i++) {
    const lower = rows[i].map((c) => c.toLowerCase());
    if (
      lower.some((c) => c.includes("unit") || c.includes("credit")) &&
      lower.some((c) => c.includes("grade") || c.includes("score") || c.includes("code") || c.includes("course"))
    ) {
      startRow = i + 1;
      lower.forEach((col, idx) => {
        if (col.includes("code")) codeIdx = idx;
        else if (col.includes("title") || col.includes("name") || (col.includes("course") && codeIdx !== idx)) titleIdx = idx;
        else if (col.includes("unit") || col.includes("credit")) unitsIdx = idx;
        else if (col.includes("grade")) gradeIdx = idx;
        else if (col.includes("score") || col.includes("mark")) scoreIdx = idx;
      });
      break;
    }
  }

  const parsed: CgpaCourseRow[] = [];
  for (let i = startRow; i < rows.length; i++) {
    const r = rows[i];
    if (r.every((c) => !c)) continue;

    let code = codeIdx !== -1 ? r[codeIdx] || "" : r[0] || "";
    let title = titleIdx !== -1 ? r[titleIdx] || "" : "";
    let unitsRaw = unitsIdx !== -1 ? r[unitsIdx] || "" : "";
    let gradeRaw = gradeIdx !== -1 ? r[gradeIdx] || "" : "";
    let scoreRaw = scoreIdx !== -1 ? r[scoreIdx] || "" : "";

    // Headerless fallback: [Code, Units, Grade/Score] or [Code, Title, Units, Grade/Score]
    if (startRow === 0) {
      const cleaned = r.filter(Boolean);
      if (cleaned.length >= 3) {
        code = cleaned[0];
        if (cleaned.length >= 4 && !/^\d+$/.test(cleaned[1])) {
          title = cleaned[1];
          unitsRaw = cleaned[2];
          gradeRaw = cleaned[3];
        } else {
          unitsRaw = cleaned[1];
          gradeRaw = cleaned[2];
        }
      }
    }

    const units = Number(unitsRaw);
    if (!code || Number.isNaN(units) || units <= 0 || units > 20) continue;

    let score: number | null = null;
    if (scoreRaw && !Number.isNaN(Number(scoreRaw))) {
      score = Math.max(0, Math.min(100, Number(scoreRaw)));
    } else if (gradeRaw && !Number.isNaN(Number(gradeRaw))) {
      score = Math.max(0, Math.min(100, Number(gradeRaw)));
    }

    const grade =
      gradeRaw && ["A", "B", "C", "D", "E", "F"].includes(gradeRaw.trim().toUpperCase())
        ? normalizeLetterGrade(gradeRaw, scale)
        : score !== null
        ? scoreToGrade(score, scale)
        : "F";

    parsed.push({
      id: `imp-${i}-${Math.random().toString(36).slice(2, 7)}`,
      code: code.toUpperCase(),
      title: title || code.toUpperCase(),
      units,
      score,
      grade,
    });
  }

  return parsed;
}
