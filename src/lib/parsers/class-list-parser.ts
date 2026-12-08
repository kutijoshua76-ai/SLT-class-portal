import * as XLSX from "xlsx";
import Papa from "papaparse";

export interface ParsedStudentRow {
  matric_number: string;
  full_name: string;
}

export interface ClassListParseResult {
  rows: ParsedStudentRow[];
  duplicatesInFile: number;
  skippedRows: number;
}

const MATRIC_REGEX =
  /\b([A-Z]{2,6}(?:\/[A-Z0-9]{1,6}){1,4}\/\d{2,5}|\d{2}\/\d{4,8}|\d{10,14}[A-Z]{1,3}|\d{7,12}|[A-Z]{2,5}\d{5,10})\b/i;

function normalizeMatric(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

function normalizeName(raw: string): string {
  return raw
    .replace(/[|•·\t]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\d.)\-\s]+/, "")
    .trim();
}

function isHeaderRow(cells: string[]): boolean {
  const joined = cells.join(" ").toLowerCase();
  return (
    (joined.includes("matric") || joined.includes("reg")) &&
    (joined.includes("name") || joined.includes("student"))
  );
}

function deduplicateRows(candidates: ParsedStudentRow[]): ClassListParseResult {
  const seen = new Set<string>();
  const rows: ParsedStudentRow[] = [];
  let duplicatesInFile = 0;

  for (const item of candidates) {
    const matric = normalizeMatric(item.matric_number);
    const name = normalizeName(item.full_name);
    if (!matric || matric.length < 5 || !name || name.length < 3) {
      continue;
    }
    if (seen.has(matric)) {
      duplicatesInFile++;
      continue;
    }
    seen.add(matric);
    rows.push({ matric_number: matric, full_name: name });
  }

  return {
    rows,
    duplicatesInFile,
    skippedRows: Math.max(0, candidates.length - rows.length - duplicatesInFile),
  };
}

function extractFromMatrix(matrix: unknown[][]): ClassListParseResult {
  if (matrix.length === 0) {
    return { rows: [], duplicatesInFile: 0, skippedRows: 0 };
  }

  const stringRows = matrix.map((r) =>
    (Array.isArray(r) ? r : []).map((cell) => String(cell ?? "").trim())
  );

  let matricIdx = -1;
  let nameIdx = -1;
  let surnameIdx = -1;
  let otherNamesIdx = -1;
  let startRow = 0;

  for (let i = 0; i < Math.min(5, stringRows.length); i++) {
    const row = stringRows[i];
    if (isHeaderRow(row)) {
      startRow = i + 1;
      row.forEach((col, idx) => {
        const lower = col.toLowerCase();
        if (lower.includes("matric") || lower.includes("reg")) {
          matricIdx = idx;
        } else if (lower.includes("surname") || lower.includes("last")) {
          surnameIdx = idx;
        } else if (lower.includes("other") || lower.includes("first")) {
          otherNamesIdx = idx;
        } else if (lower.includes("name") && nameIdx === -1) {
          nameIdx = idx;
        }
      });
      break;
    }
  }

  const candidates: ParsedStudentRow[] = [];
  let skippedRows = 0;

  for (let i = startRow; i < stringRows.length; i++) {
    const row = stringRows[i].filter((c) => c !== undefined);
    if (row.every((c) => !c)) continue;

    if (matricIdx !== -1 && (nameIdx !== -1 || surnameIdx !== -1)) {
      const matric = row[matricIdx] ?? "";
      const fullName =
        nameIdx !== -1
          ? row[nameIdx] ?? ""
          : `${row[surnameIdx] ?? ""} ${row[otherNamesIdx] ?? ""}`.trim();
      if (matric && fullName) {
        candidates.push({ matric_number: matric, full_name: fullName });
      } else {
        skippedRows++;
      }
      continue;
    }

    // Auto-detect matric cell and name cell without headers
    let foundMatric = "";
    const otherCells: string[] = [];
    for (const cell of row) {
      if (!cell) continue;
      if (!foundMatric && MATRIC_REGEX.test(cell) && /\d{4,}/.test(cell)) {
        foundMatric = cell.match(MATRIC_REGEX)![1];
      } else if (!/^\d{1,4}$/.test(cell)) {
        otherCells.push(cell);
      }
    }

    if (foundMatric && otherCells.length > 0) {
      candidates.push({
        matric_number: foundMatric,
        full_name: otherCells.join(" "),
      });
    } else {
      skippedRows++;
    }
  }

  const deduped = deduplicateRows(candidates);
  return {
    rows: deduped.rows,
    duplicatesInFile: deduped.duplicatesInFile,
    skippedRows: skippedRows + deduped.skippedRows,
  };
}

function isPdfBoilerplateLine(line: string): boolean {
  const upper = line.toUpperCase();
  return (
    upper.includes("EKITI STATE UNIVERSITY") ||
    upper.includes("DEPARTMENT OF") ||
    upper.includes("ACADEMIC SESSION") ||
    upper.includes("SEMESTER") ||
    upper.includes("COURSE CODE") ||
    /^\d{3}\s+LEVEL$/.test(upper) ||
    /^S\/N\b/.test(upper) ||
    upper === "NO" ||
    upper === "SCORE" ||
    upper === "REG NO" ||
    upper === "MATRIC NO"
  );
}

function extractFromPdfText(text: string): ClassListParseResult {
  const rawLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !isPdfBoilerplateLine(l));

  // Detect numbered multi-line table rows (e.g. "1 ADEDOYIN", "2 ONYEOZIRI...")
  const numberedLineCount = rawLines.filter((l) => /^\d{1,4}\s+[A-Z]{2,}/i.test(l)).length;
  const candidates: ParsedStudentRow[] = [];
  let skippedRows = 0;

  if (numberedLineCount >= 3) {
    const blocks: string[][] = [];
    let currentBlock: string[] = [];

    for (const line of rawLines) {
      if (/^\d{1,4}\s+[A-Z]{2,}/i.test(line)) {
        if (currentBlock.length > 0) blocks.push(currentBlock);
        currentBlock = [line.replace(/^\d{1,4}\s+/, "")];
      } else if (currentBlock.length > 0) {
        currentBlock.push(line);
      }
    }
    if (currentBlock.length > 0) blocks.push(currentBlock);

    for (const block of blocks) {
      const joined = block.join(" ");
      const match = joined.match(MATRIC_REGEX);
      if (!match || !/\d{4,}/.test(match[1])) {
        skippedRows++;
        continue;
      }
      const matric = match[1];
      const remainingName = normalizeName(joined.replace(match[0], " "));
      if (remainingName.length >= 3 && /[a-zA-Z]{2,}/.test(remainingName)) {
        candidates.push({ matric_number: matric, full_name: remainingName });
      } else {
        skippedRows++;
      }
    }
  } else {
    for (const line of rawLines) {
      const lower = line.toLowerCase();
      if (
        lower.includes("matric") &&
        (lower.includes("name") || lower.includes("student"))
      ) {
        continue;
      }

      const match = line.match(MATRIC_REGEX);
      if (!match || !/\d{4,}/.test(match[1])) {
        continue;
      }
      const matric = match[1];
      const remainingName = normalizeName(line.replace(match[0], " "));
      if (remainingName.length >= 3 && /[a-zA-Z]{2,}/.test(remainingName)) {
        candidates.push({ matric_number: matric, full_name: remainingName });
      } else {
        skippedRows++;
      }
    }
  }

  const deduped = deduplicateRows(candidates);
  return {
    rows: deduped.rows,
    duplicatesInFile: deduped.duplicatesInFile,
    skippedRows: skippedRows + deduped.skippedRows,
  };
}

export async function parseClassListFile(
  filename: string,
  buffer: Buffer
): Promise<ClassListParseResult> {
  const ext = filename.toLowerCase().split(".").pop() ?? "";

  if (ext === "csv") {
    const text = buffer.toString("utf8");
    const parsed = Papa.parse<string[]>(text, { skipEmptyLines: true });
    return extractFromMatrix(parsed.data);
  }

  if (ext === "xlsx" || ext === "xls") {
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { rows: [], duplicatesInFile: 0, skippedRows: 0 };
    }
    const sheet = workbook.Sheets[firstSheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 });
    return extractFromMatrix(matrix);
  }

  if (ext === "pdf") {
    // Load internal implementation directly to avoid pdf-parse's debug test-file import bug
    const pdfParseModule = await import("pdf-parse/lib/pdf-parse.js");
    const pdfParse = pdfParseModule.default ?? pdfParseModule;
    const result = await pdfParse(buffer);
    return extractFromPdfText(result.text || "");
  }

  throw new Error(
    "Unsupported file format. Please upload an Excel (.xlsx, .xls), CSV (.csv), or PDF (.pdf) file."
  );
}
