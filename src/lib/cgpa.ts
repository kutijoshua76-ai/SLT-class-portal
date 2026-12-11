import * as XLSX from "xlsx";
import Papa from "papaparse";

export type GradeScale = 5 | 4;
export type LetterGrade = "A" | "B" | "C" | "D" | "E" | "F";
export type CourseGradeInput = LetterGrade | "";

export interface CgpaCourseRow {
  id: string;
  code: string;
  title: string;
  units: number;
  status?: "Compulsory" | "Elective";
  score?: number | null;
  grade: CourseGradeInput;
}

export interface CgpaSemester {
  id: string;
  level?: "100L" | "200L" | "300L" | "400L";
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

export const LEVEL_100_FIRST_SEMESTER_COURSES: ReadonlyArray<
  Omit<CgpaCourseRow, "score" | "grade">
> = [
  { id: "100l-1-bio101", code: "BIO101", title: "General Biology I", units: 2, status: "Compulsory" },
  { id: "100l-1-bio107", code: "BIO107", title: "General Biology Practical I", units: 1, status: "Compulsory" },
  { id: "100l-1-chm101", code: "CHM101", title: "General Chemistry I", units: 2, status: "Compulsory" },
  { id: "100l-1-chm107", code: "CHM107", title: "General Chemistry Practical I", units: 1, status: "Compulsory" },
  { id: "100l-1-cos101", code: "COS101", title: "Introduction to Computing Science", units: 3, status: "Compulsory" },
  { id: "100l-1-gst115", code: "EKSU-GST115", title: "Information and Communication Technology", units: 2, status: "Compulsory" },
  { id: "100l-1-gey101", code: "GEY101", title: "Introductory Geology I", units: 2, status: "Compulsory" },
  { id: "100l-1-gst111", code: "GST111", title: "Communication in English", units: 2, status: "Compulsory" },
  { id: "100l-1-mth101", code: "MTH101", title: "Elementary Mathematics I", units: 2, status: "Compulsory" },
  { id: "100l-1-mth103", code: "MTH103", title: "Elementary Mathematics II", units: 2, status: "Compulsory" },
  { id: "100l-1-phy101", code: "PHY101", title: "General Physics I", units: 2, status: "Compulsory" },
  { id: "100l-1-phy107", code: "PHY107", title: "General Physics Practical I", units: 1, status: "Compulsory" },
  {
    id: "100l-1-slt101",
    code: "SLT101",
    title: "Hazards and Safety in the Laboratory/Laboratory Maintenance & Fittings",
    units: 2,
    status: "Compulsory",
  },
];

export const LEVEL_100_SECOND_SEMESTER_COURSES: ReadonlyArray<
  Omit<CgpaCourseRow, "score" | "grade">
> = [
  { id: "100l-2-bio102", code: "BIO102", title: "General Biology II", units: 2, status: "Compulsory" },
  { id: "100l-2-bio108", code: "BIO108", title: "General Biology Practical II", units: 1, status: "Compulsory" },
  { id: "100l-2-chm102", code: "CHM102", title: "General Chemistry II", units: 2, status: "Compulsory" },
  { id: "100l-2-chm108", code: "CHM108", title: "General Chemistry Practical II", units: 1, status: "Compulsory" },
  { id: "100l-2-gst116", code: "EKSU-GST116", title: "Use of Library and Study Skills", units: 2, status: "Compulsory" },
  { id: "100l-2-gey102", code: "GEY102", title: "Introductory Geology II", units: 2, status: "Compulsory" },
  { id: "100l-2-gst112", code: "GST112", title: "Nigerian Peoples and Culture", units: 2, status: "Compulsory" },
  { id: "100l-2-ent116", code: "GST116", title: "Introduction to Entrepreneurial Skills I", units: 2, status: "Compulsory" },
  {
    id: "100l-2-mth102",
    code: "MTH102",
    title: "Elementary Mathematics II (Vectors, Geometry and Dynamics)",
    units: 2,
    status: "Compulsory",
  },
  { id: "100l-2-phy102", code: "PHY102", title: "General Physics II", units: 2, status: "Compulsory" },
  { id: "100l-2-phy103", code: "PHY103", title: "General Physics III", units: 2, status: "Compulsory" },
  { id: "100l-2-phy108", code: "PHY108", title: "General Physics Practical II", units: 1, status: "Compulsory" },
  { id: "100l-2-slt102", code: "SLT102", title: "Workshop Technology and Practice", units: 2, status: "Compulsory" },
  { id: "100l-2-slt104", code: "SLT104", title: "Glass-Blowing Technology", units: 2, status: "Compulsory" },
];

export const LEVEL_200_FIRST_SEMESTER_COURSES: ReadonlyArray<
  Omit<CgpaCourseRow, "score" | "grade">
> = [
  { id: "200l-1-chm213", code: "CHM213", title: "Analytical Chemistry", units: 2, status: "Compulsory" },
  { id: "200l-1-cos201", code: "COS201", title: "Introductory Computer Programming", units: 2, status: "Compulsory" },
  { id: "200l-1-csc231", code: "EKSU-CSC231", title: "Introductory Computer Programming", units: 2, status: "Compulsory" },
  { id: "200l-1-ent211", code: "ENT211", title: "Entrepreneurship and Innovation", units: 2, status: "Compulsory" },
  {
    id: "200l-1-gey211",
    code: "GEY211",
    title: "Introduction to Structural Geology and Geological Map Interpretation",
    units: 2,
    status: "Compulsory",
  },
  { id: "200l-1-gey213", code: "GEY213", title: "Crystallography and Systematic Mineralogy", units: 2, status: "Compulsory" },
  { id: "200l-1-gps205", code: "GPS205", title: "Introduction to Surveying", units: 3, status: "Compulsory" },
  { id: "200l-1-phy205", code: "PHY205", title: "Thermal Physics", units: 2, status: "Compulsory" },
  { id: "200l-1-slt201", code: "SLT201", title: "Instrument Maintenance I", units: 2, status: "Compulsory" },
];

export const LEVEL_200_SECOND_SEMESTER_COURSES: ReadonlyArray<
  Omit<CgpaCourseRow, "score" | "grade">
> = [
  { id: "200l-2-chm210", code: "CHM210", title: "Physical Chemistry", units: 2, status: "Compulsory" },
  { id: "200l-2-chm212", code: "CHM212", title: "Inorganic Chemistry", units: 2, status: "Compulsory" },
  { id: "200l-2-eksu-gey202", code: "EKSU-GEY202", title: "Optical Mineralogy", units: 2, status: "Compulsory" },
  { id: "200l-2-eksu-slt202", code: "EKSU-SLT202", title: "Geology Workshop Techniques", units: 2, status: "Compulsory" },
  { id: "200l-2-gey202", code: "GEY202", title: "Optical Mineralogy", units: 2, status: "Compulsory" },
  { id: "200l-2-gey212", code: "GEY212", title: "Introduction to Field Mapping", units: 2, status: "Compulsory" },
  { id: "200l-2-gey214", code: "GEY214", title: "Invertebrate Paleontology", units: 2, status: "Compulsory" },
  { id: "200l-2-gey216", code: "GEY216", title: "Introduction to Petrology", units: 2, status: "Compulsory" },
  { id: "200l-2-gey218", code: "GEY218", title: "Principles of Stratigraphy", units: 2, status: "Compulsory" },
  { id: "200l-2-gst212", code: "GST212", title: "Philosophy, Logic and Human Existence", units: 2, status: "Compulsory" },
  { id: "200l-2-sta210", code: "STA210", title: "Statistics for Physical Sciences & Engineering", units: 3, status: "Compulsory" },
];

export const LEVEL_300_FIRST_SEMESTER_COURSES: ReadonlyArray<
  Omit<CgpaCourseRow, "score" | "grade">
> = [
  { id: "300l-1-stg305", code: "EKSU-STG 305", title: "Igneous Petrology", units: 2, status: "Compulsory" },
  { id: "300l-1-stg315", code: "EKSU-STG 315", title: "Metamorphic Petrology", units: 2, status: "Compulsory" },
  { id: "300l-1-stg319", code: "EKSU-STG 319", title: "Introductory Geochemistry", units: 2, status: "Compulsory" },
  { id: "300l-1-stg323", code: "EKSU-STG 323", title: "Sedimentology/Sedimentary Petrology", units: 2, status: "Compulsory" },
  { id: "300l-1-gey311", code: "GEY 311", title: "Principles of Geophysics", units: 2, status: "Compulsory" },
  {
    id: "300l-1-gey305",
    code: "GEY 305",
    title: "Sedimentary Depositional Environments and Basins of Africa",
    units: 2,
    status: "Compulsory",
  },
  { id: "300l-1-gey313", code: "GEY 313", title: "Structural Geology", units: 3, status: "Compulsory" },
  {
    id: "300l-1-slt301",
    code: "SLT 301",
    title: "Entrepreneurship and Management of SLT Business Venture",
    units: 2,
    status: "Compulsory",
  },
  { id: "300l-1-slt311", code: "EKSU-SLT 311", title: "General Laboratory Techniques", units: 2, status: "Compulsory" },
  {
    id: "300l-1-lsc301",
    code: "LSC 301",
    title: "Research Ethics, Integrity & Professional Conduct in the Life Sciences",
    units: 0,
    status: "Compulsory",
  },
];

export function build100LevelSemesters(): CgpaSemester[] {
  return [
    {
      id: "100l-sem-1",
      level: "100L",
      name: "100L • First Semester",
      courses: LEVEL_100_FIRST_SEMESTER_COURSES.map((c) => ({
        ...c,
        score: null,
        grade: "",
      })),
    },
    {
      id: "100l-sem-2",
      level: "100L",
      name: "100L • Second Semester",
      courses: LEVEL_100_SECOND_SEMESTER_COURSES.map((c) => ({
        ...c,
        score: null,
        grade: "",
      })),
    },
  ];
}

export function build200LevelSemesters(): CgpaSemester[] {
  return [
    {
      id: "200l-sem-1",
      level: "200L",
      name: "200L • First Semester",
      courses: LEVEL_200_FIRST_SEMESTER_COURSES.map((c) => ({
        ...c,
        score: null,
        grade: "",
      })),
    },
    {
      id: "200l-sem-2",
      level: "200L",
      name: "200L • Second Semester",
      courses: LEVEL_200_SECOND_SEMESTER_COURSES.map((c) => ({
        ...c,
        score: null,
        grade: "",
      })),
    },
  ];
}

export function build300LevelSemesters(): CgpaSemester[] {
  return [
    {
      id: "300l-sem-1",
      level: "300L",
      name: "300L • First Semester",
      courses: LEVEL_300_FIRST_SEMESTER_COURSES.map((c) => ({
        ...c,
        score: null,
        grade: "",
      })),
    },
  ];
}

export const OFFICIAL_CURRICULUM_SEMESTER_IDS = new Set([
  "100l-sem-1",
  "100l-sem-2",
  "200l-sem-1",
  "200l-sem-2",
  "300l-sem-1",
]);

export function mergeWithMissingCurriculumSemesters(
  data: StudentCgpaData
): StudentCgpaData {
  const byId = new Map(data.semesters.map((s) => [s.id, s]));
  const orderedOfficial = [
    ...build100LevelSemesters(),
    ...build200LevelSemesters(),
    ...build300LevelSemesters(),
  ].map((canonical) => byId.get(canonical.id) ?? canonical);

  const customSemesters = data.semesters.filter(
    (s) => !OFFICIAL_CURRICULUM_SEMESTER_IDS.has(s.id)
  );

  return {
    ...data,
    semesters: [...orderedOfficial, ...customSemesters],
  };
}

export function createDefaultCgpaData(): StudentCgpaData {
  return {
    scale: 5,
    priorCgpa: null,
    priorUnits: null,
    semesters: [
      ...build100LevelSemesters(),
      ...build200LevelSemesters(),
      ...build300LevelSemesters(),
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function isLegacyPlaceholderCgpaData(data: StudentCgpaData | null | undefined): boolean {
  if (!data?.semesters || data.semesters.length !== 1) return false;
  const sem = data.semesters[0];
  if (sem.id !== "sem-1") return false;
  return (
    sem.courses.length <= 2 &&
    sem.courses.every((c) => c.id === "c-1" || c.id === "c-2")
  );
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

export function gradeToPoint(grade: CourseGradeInput, scale: GradeScale = 5): number {
  if (!grade) return 0;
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

export function isValidLetterGrade(grade: CourseGradeInput): grade is LetterGrade {
  return ["A", "B", "C", "D", "E", "F"].includes(grade);
}

export function computeSemesterStats(
  courses: CgpaCourseRow[],
  scale: GradeScale
): {
  gpa: number;
  totalUnits: number;
  registeredUnits: number;
  totalPoints: number;
  gradedCount: number;
  totalCount: number;
} {
  let totalUnits = 0;
  let registeredUnits = 0;
  let totalPoints = 0;
  let gradedCount = 0;
  let totalCount = 0;
  for (const c of courses) {
    const units = Number(c.units) || 0;
    if (units <= 0) continue;
    registeredUnits += units;
    totalCount++;
    if (!isValidLetterGrade(c.grade)) continue;
    gradedCount++;
    totalUnits += units;
    totalPoints += units * gradeToPoint(c.grade, scale);
  }
  return {
    gpa: totalUnits > 0 ? Number((totalPoints / totalUnits).toFixed(2)) : 0,
    totalUnits,
    registeredUnits,
    totalPoints,
    gradedCount,
    totalCount,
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
    totalCourses += semStats.gradedCount;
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
