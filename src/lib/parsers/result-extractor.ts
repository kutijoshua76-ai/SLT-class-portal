import * as XLSX from "xlsx";
import Papa from "papaparse";
import {
  build100LevelSemesters,
  build200LevelSemesters,
  build300LevelSemesters,
  scoreToGrade,
  type CgpaCourseRow,
  type GradeScale,
  type LetterGrade,
} from "@/lib/cgpa";

export interface ExtractedCourseGrade {
  semesterId: string;
  courseId?: string;
  code: string;
  title: string;
  units: number;
  score: number | null;
  grade: LetterGrade;
  matchedOfficial: boolean;
}

export interface ResultExtractionOutput {
  detectedSemesterId: string;
  extracted: ExtractedCourseGrade[];
  sourceFormat: string;
}

interface CatalogEntry {
  semesterId: string;
  course: CgpaCourseRow;
  normCode: string;
  ocrSkeleton: string;
  normTitle: string;
}

function normalizeCodeKey(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/\bEKSU[-\s]?/g, "")
    .replace(/[^A-Z0-9]/g, "");
}

function toOcrSkeleton(raw: string): string {
  return normalizeCodeKey(raw)
    .replace(/O/g, "0")
    .replace(/[IL|]/g, "1")
    .replace(/S/g, "5")
    .replace(/B/g, "8")
    .replace(/Z/g, "2");
}

function normalizeTitleKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(and|in|of|the|to|for|with)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const ALL_CURRICULUM_SEMESTERS = [
  ...build100LevelSemesters(),
  ...build200LevelSemesters(),
  ...build300LevelSemesters(),
];

const CATALOG_ENTRIES: CatalogEntry[] = ALL_CURRICULUM_SEMESTERS.flatMap((sem) =>
  sem.courses.map((course) => ({
    semesterId: sem.id,
    course,
    normCode: normalizeCodeKey(course.code),
    ocrSkeleton: toOcrSkeleton(course.code),
    normTitle: normalizeTitleKey(course.title),
  }))
);

const COURSE_CODE_PATTERN =
  /\b(?:EKSU[-\s]?)?(?:[A-Z]{2,4})[-\s]?(?:\d{3})\b/gi;

const OCR_TOLERANT_CODE_PATTERN =
  /\b(?:EKSU[-\s]?)?(?:[A-Z0-9]{2,4})[-\s]?(?:[0-9OILSBZ]{3})\b/gi;

function isBoilerplateLine(line: string): boolean {
  const lower = line.toLowerCase();
  return (
    lower.includes("ekiti state university") ||
    lower.includes("knowledge.honour") ||
    lower.includes("level required") ||
    lower.includes("registration information") ||
    lower.includes("course code") ||
    lower.includes("first semester") ||
    lower.includes("second semester") ||
    /^(?:total|gpa|cgpa|grade point|tnu|tcp|wgp)\b/i.test(lower.trim())
  );
}

function findBestCatalogMatch(
  candidateText: string,
  targetSemesterId: string
): CatalogEntry | null {
  const scopeEntries =
    targetSemesterId !== "AUTO" &&
    ALL_CURRICULUM_SEMESTERS.some((s) => s.id === targetSemesterId)
      ? CATALOG_ENTRIES.filter((e) => e.semesterId === targetSemesterId)
      : CATALOG_ENTRIES;

  const matches = [
    ...(candidateText.match(COURSE_CODE_PATTERN) ?? []),
    ...(candidateText.match(OCR_TOLERANT_CODE_PATTERN) ?? []),
  ];

  // 1. Exact normalized code match (within target semester first, then global)
  for (const m of matches) {
    const key = normalizeCodeKey(m);
    if (!key) continue;
    const exactInScope = scopeEntries.find((e) => e.normCode === key);
    if (exactInScope) return exactInScope;
  }
  for (const m of matches) {
    const key = normalizeCodeKey(m);
    if (!key) continue;
    const exactGlobal = CATALOG_ENTRIES.find((e) => e.normCode === key);
    if (exactGlobal) return exactGlobal;
  }

  // 2. OCR-tolerant skeleton match (handles O/0, l/1, S/5, etc.)
  for (const m of matches) {
    const skel = toOcrSkeleton(m);
    if (!skel || !/\d{2}/.test(skel)) continue;
    const skelInScope = scopeEntries.find((e) => e.ocrSkeleton === skel);
    if (skelInScope) return skelInScope;
  }

  // 3. Unique course-title match (handles screenshots with cropped code column)
  const normLineTitle = normalizeTitleKey(candidateText);
  if (normLineTitle.length >= 10) {
    const titleHit = scopeEntries.find(
      (e) => e.normTitle.length >= 10 && normLineTitle.includes(e.normTitle)
    );
    if (titleHit) return titleHit;
  }

  return null;
}

function normalizeGradeLetter(raw: string, scale: GradeScale): LetterGrade | null {
  const clean = raw.trim().toUpperCase().replace(/[^A-F]/g, "");
  if (clean.length !== 1) return null;
  if (!["A", "B", "C", "D", "E", "F"].includes(clean)) return null;
  if (scale === 4 && clean === "E") return "D";
  return clean as LetterGrade;
}

function extractGradeAndScoreFromTail(
  tailText: string,
  knownUnits: number | null,
  scale: GradeScale
): { grade: LetterGrade | null; score: number | null; detectedUnits: number | null } {
  // Strip noisy status words and trailing points labels so "Compulsory" / "Elective" / "I" aren't misread
  const cleaned = tailText
    .replace(/\b(?:compulsory|compuls|comp|elective|elect|required|passed|pass|failed|core|absent)\b/gi, " ")
    .replace(/[|•·\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    return { grade: null, score: null, detectedUnits: knownUnits };
  }

  const tokens = cleaned.split(" ").filter(Boolean);

  // Locate explicit standalone letter grade A-F (ignore single-letter words only if impossible; course title is already stripped!)
  let gradeIdx = -1;
  let detectedGrade: LetterGrade | null = null;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i].toUpperCase().replace(/[.,:;()[\]]/g, "");
    if (/^[A-F]$/.test(t)) {
      detectedGrade = normalizeGradeLetter(t, scale);
      gradeIdx = i;
      break;
    }
  }

  // Extract numeric tokens in order
  const numericTokens: Array<{ idx: number; val: number }> = [];
  for (let i = 0; i < tokens.length; i++) {
    const rawNum = tokens[i].replace(/[,%]/g, "");
    if (/^\d{1,3}(?:\.\d+)?$/.test(rawNum)) {
      const val = Number(rawNum);
      if (val >= 0 && val <= 100) {
        numericTokens.push({ idx: i, val });
      }
    }
  }

  let detectedUnits: number | null = knownUnits;
  let detectedScore: number | null = null;

  if (gradeIdx !== -1 && detectedGrade) {
    // Look at numbers BEFORE the grade letter for Units and/or Score
    const beforeGrade = numericTokens.filter((n) => n.idx < gradeIdx);
    for (const num of beforeGrade) {
      if (num.val >= 10 && num.val <= 100 && Number.isInteger(num.val)) {
        // Double-digit score (0-100) before Grade column
        detectedScore = num.val;
      } else if (detectedUnits === null && num.val >= 0 && num.val <= 6) {
        detectedUnits = num.val;
      }
    }
    return { grade: detectedGrade, score: detectedScore, detectedUnits };
  }

  // No letter grade found — look for Score (e.g. "2  74" or "74")
  if (numericTokens.length > 0) {
    // Check from left to right: skip leading unit count if it matches knownUnits or <= 6 when a bigger score exists
    const candidateScores = numericTokens.filter((n) => n.val >= 10 && n.val <= 100);
    if (candidateScores.length > 0) {
      detectedScore = Math.round(candidateScores[0].val);
      detectedGrade = scoreToGrade(detectedScore, scale);
    }
    if (detectedUnits === null) {
      const unitCand = numericTokens.find((n) => n.val >= 0 && n.val <= 6);
      if (unitCand) detectedUnits = unitCand.val;
    }
  }

  return { grade: detectedGrade, score: detectedScore, detectedUnits };
}

function resolveDetectedSemester(
  extracted: ExtractedCourseGrade[],
  targetSemesterId: string
): string {
  if (targetSemesterId !== "AUTO") return targetSemesterId;
  const counts = new Map<string, number>();
  for (const item of extracted) {
    counts.set(item.semesterId, (counts.get(item.semesterId) ?? 0) + 1);
  }
  let bestSem = "300l-sem-1";
  let bestCount = -1;
  for (const [semId, count] of counts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestSem = semId;
    }
  }
  return bestSem;
}

function deduplicateExtracted(items: ExtractedCourseGrade[]): ExtractedCourseGrade[] {
  const map = new Map<string, ExtractedCourseGrade>();
  for (const item of items) {
    const key = item.courseId || normalizeCodeKey(item.code);
    if (!key) continue;
    const prev = map.get(key);
    if (!prev || (item.score !== null && prev.score === null)) {
      map.set(key, item);
    }
  }
  return Array.from(map.values());
}

/**
 * Extracts course grades from structured table rows (Excel, CSV, Word HTML tables).
 */
export function extractGradesFromRows(
  rows: string[][],
  scale: GradeScale = 5,
  targetSemesterId = "AUTO",
  sourceFormat = "table"
): ResultExtractionOutput {
  const extracted: ExtractedCourseGrade[] = [];
  const fallbackSemId = targetSemesterId === "AUTO" ? "300l-sem-1" : targetSemesterId;

  for (const rawRow of rows) {
    const cells = rawRow.map((c) => String(c ?? "").replace(/\s+/g, " ").trim());
    if (cells.every((c) => !c)) continue;
    const joined = cells.join(" ");
    if (isBoilerplateLine(joined)) continue;

    const match = findBestCatalogMatch(joined, targetSemesterId);
    if (match) {
      // Remove matched course code and title text so letters in titles don't pollute grade parsing
      let tail = joined;
      for (const codePart of match.course.code.split(/[\s-]+/)) {
        if (codePart.length >= 2) {
          tail = tail.replace(new RegExp(`\\b${codePart}\\b`, "gi"), " ");
        }
      }
      // Also strip title words from cells that hold the title
      const cleanCells = cells.filter(
        (c) => normalizeTitleKey(c) !== match.normTitle && normalizeCodeKey(c) !== match.normCode
      );
      const cellTail = cleanCells.join(" ").trim() || tail;
      const { grade, score } = extractGradeAndScoreFromTail(
        cellTail,
        match.course.units,
        scale
      );
      if (grade) {
        extracted.push({
          semesterId: match.semesterId,
          courseId: match.course.id,
          code: match.course.code,
          title: match.course.title,
          units: match.course.units,
          score,
          grade,
          matchedOfficial: true,
        });
      }
      continue;
    }

    // Fallback for custom / extra courses not in the 100L-300L catalog
    const codeHit = joined.match(COURSE_CODE_PATTERN);
    if (codeHit && codeHit[0]) {
      const code = codeHit[0].toUpperCase().replace(/\s+/g, " ").trim();
      const tail = joined.replace(codeHit[0], " ");
      const { grade, score, detectedUnits } = extractGradeAndScoreFromTail(tail, null, scale);
      if (grade) {
        extracted.push({
          semesterId: fallbackSemId,
          code,
          title: code,
          units: detectedUnits ?? 2,
          score,
          grade,
          matchedOfficial: false,
        });
      }
    }
  }

  const unique = deduplicateExtracted(extracted);
  return {
    detectedSemesterId: resolveDetectedSemester(unique, targetSemesterId),
    extracted: unique,
    sourceFormat,
  };
}

/**
 * Extracts course grades from OCR text, PDF text, or plain Word text.
 * Handles both single-line rows and multi-line wrapped table cells.
 */
export function extractGradesFromText(
  rawText: string,
  scale: GradeScale = 5,
  targetSemesterId = "AUTO",
  sourceFormat = "text"
): ResultExtractionOutput {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 0 && !isBoilerplateLine(l));

  const extracted: ExtractedCourseGrade[] = [];
  const fallbackSemId = targetSemesterId === "AUTO" ? "300l-sem-1" : targetSemesterId;

  // Group lines into logical course blocks starting whenever a course code/match appears
  interface CourseBlock {
    match: CatalogEntry | null;
    customCode: string | null;
    lines: string[];
  }

  const blocks: CourseBlock[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const cleanedLine = line.replace(/^\d{1,2}[.)\s]+(?=[A-Z])/i, "").trim();
    const catalogMatch = findBestCatalogMatch(cleanedLine, targetSemesterId);
    const genericCodeHit = cleanedLine.match(COURSE_CODE_PATTERN);

    if (catalogMatch || genericCodeHit) {
      blocks.push({
        match: catalogMatch,
        customCode: catalogMatch ? null : genericCodeHit![0].toUpperCase().trim(),
        lines: [cleanedLine],
      });
    } else if (blocks.length > 0 && blocks[blocks.length - 1].lines.length < 6) {
      // Skip standalone S/N lines (e.g. "12") right before the next course row
      const nextLine = lines[i + 1];
      if (
        /^\d{1,2}$/.test(cleanedLine) &&
        Number(cleanedLine) <= 25 &&
        nextLine &&
        (findBestCatalogMatch(nextLine, targetSemesterId) || COURSE_CODE_PATTERN.test(nextLine))
      ) {
        COURSE_CODE_PATTERN.lastIndex = 0;
        continue;
      }
      COURSE_CODE_PATTERN.lastIndex = 0;
      blocks[blocks.length - 1].lines.push(cleanedLine);
    }
  }

  for (const block of blocks) {
    const fullBlock = block.lines.join(" ");
    if (block.match) {
      const m = block.match;
      // Strip exact course code and title words so words like "I", "Business", "Chemistry" don't confuse parser
      let tail = fullBlock
        .replace(new RegExp(m.course.code.replace(/[-\s]+/g, "[-\\s]*"), "gi"), " ")
        .replace(
          new RegExp(
            m.course.title
              .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
              .replace(/\s+/g, "\\s+"),
            "gi"
          ),
          " "
        );
      // Also strip individual >=3-letter title words safely
      for (const word of m.normTitle.split(" ")) {
        if (word.length >= 3) {
          tail = tail.replace(new RegExp(`\\b${word}\\b`, "gi"), " ");
        }
      }
      // Strip Roman numerals "I", "II", "III"
      tail = tail.replace(/\b(?:III|II|I|IV)\b/g, " ");

      const { grade, score } = extractGradeAndScoreFromTail(
        tail,
        m.course.units,
        scale
      );
      if (grade) {
        extracted.push({
          semesterId: m.semesterId,
          courseId: m.course.id,
          code: m.course.code,
          title: m.course.title,
          units: m.course.units,
          score,
          grade,
          matchedOfficial: true,
        });
      }
    } else if (block.customCode) {
      const tail = fullBlock
        .replace(block.customCode, " ")
        .replace(/\b(?:III|II|I|IV)\b/g, " ");
      const { grade, score, detectedUnits } = extractGradeAndScoreFromTail(
        tail,
        null,
        scale
      );
      if (grade) {
        extracted.push({
          semesterId: fallbackSemId,
          code: block.customCode,
          title: block.customCode,
          units: detectedUnits ?? 2,
          score,
          grade,
          matchedOfficial: false,
        });
      }
    }
  }

  const unique = deduplicateExtracted(extracted);
  return {
    detectedSemesterId: resolveDetectedSemester(unique, targetSemesterId),
    extracted: unique,
    sourceFormat,
  };
}

/**
 * Extracts rows from Excel (.xlsx, .xls) or CSV (.csv) buffer or file matrix.
 */
export function extractGradesFromSpreadsheet(
  filename: string,
  buffer: ArrayBuffer,
  scale: GradeScale = 5,
  targetSemesterId = "AUTO"
): ResultExtractionOutput {
  const ext = filename.toLowerCase().split(".").pop() ?? "";
  let matrix: unknown[][] = [];

  if (ext === "csv") {
    const text = new TextDecoder("utf-8").decode(buffer);
    matrix = Papa.parse<string[]>(text, { skipEmptyLines: true }).data;
  } else {
    const wb = XLSX.read(buffer, { type: "array" });
    const first = wb.SheetNames[0];
    if (first) {
      matrix = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[first], { header: 1 });
    }
  }

  const rows = matrix.map((r) =>
    (Array.isArray(r) ? r : []).map((c) => String(c ?? "").trim())
  );
  return extractGradesFromRows(rows, scale, targetSemesterId, ext || "spreadsheet");
}
