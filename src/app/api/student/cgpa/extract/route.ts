import { NextRequest, NextResponse } from "next/server";
import type { GradeScale } from "@/lib/cgpa";
import {
  extractGradesFromRows,
  extractGradesFromSpreadsheet,
  extractGradesFromText,
} from "@/lib/parsers/result-extractor";

export const dynamic = "force-dynamic";

function parseHtmlTablesToRows(html: string): string[][] {
  const rows: string[][] = [];
  const rowMatches = html.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];
  for (const tr of rowMatches) {
    const cellMatches = tr.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) ?? [];
    if (cellMatches.length === 0) continue;
    const cells = cellMatches.map((cell) =>
      cell
        .replace(/<[^>]+>/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    );
    if (cells.some(Boolean)) {
      rows.push(cells);
    }
  }
  return rows;
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const scaleRaw = Number(formData.get("scale") ?? 5);
    const scale: GradeScale = scaleRaw === 4 ? 4 : 5;
    const targetSemesterId = String(formData.get("targetSemesterId") ?? "AUTO");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select a PDF, Word (.docx), Excel, or CSV file." },
        { status: 400 }
      );
    }

    if (file.size > 12 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File too large. Maximum size is 12 MB." },
        { status: 400 }
      );
    }

    const ext = file.name.toLowerCase().split(".").pop() ?? "";
    const arrayBuf = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);

    if (ext === "csv" || ext === "xlsx" || ext === "xls") {
      const result = extractGradesFromSpreadsheet(
        file.name,
        arrayBuf,
        scale,
        targetSemesterId
      );
      return NextResponse.json(result);
    }

    if (ext === "pdf") {
      const pdfParseModule = await import("pdf-parse/lib/pdf-parse.js");
      const pdfParse = pdfParseModule.default ?? pdfParseModule;
      const parsed = await pdfParse(buffer);
      const rawText = (parsed?.text ?? "").trim();

      if (!rawText || rawText.length < 10) {
        return NextResponse.json(
          {
            error:
              "This PDF looks like a scanned image with no selectable text. Take a screenshot of it and upload the image instead so our OCR scanner can read the grades!",
          },
          { status: 422 }
        );
      }

      const result = extractGradesFromText(
        rawText,
        scale,
        targetSemesterId,
        "pdf"
      );
      return NextResponse.json(result);
    }

    if (ext === "docx") {
      const mammoth = await import("mammoth");
      const [htmlRes, textRes] = await Promise.all([
        mammoth.convertToHtml({ buffer }),
        mammoth.extractRawText({ buffer }),
      ]);

      const tableRows = parseHtmlTablesToRows(htmlRes.value || "");
      if (tableRows.length > 0) {
        const tableResult = extractGradesFromRows(
          tableRows,
          scale,
          targetSemesterId,
          "docx-table"
        );
        if (tableResult.extracted.length > 0) {
          return NextResponse.json(tableResult);
        }
      }

      const textResult = extractGradesFromText(
        textRes.value || "",
        scale,
        targetSemesterId,
        "docx-text"
      );
      return NextResponse.json(textResult);
    }

    if (ext === "doc") {
      return NextResponse.json(
        {
          error:
            "Legacy .doc files are not supported directly — save as .docx, .pdf, or upload a screenshot image.",
        },
        { status: 400 }
      );
    }

    if (ext === "txt") {
      const text = buffer.toString("utf8");
      const result = extractGradesFromText(text, scale, targetSemesterId, "txt");
      return NextResponse.json(result);
    }

    return NextResponse.json(
      {
        error:
          "Unsupported document format. Upload Image (.png/.jpg), PDF (.pdf), Word (.docx), Excel (.xlsx/.xls), or CSV (.csv).",
      },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to read grades from document.",
      },
      { status: 500 }
    );
  }
}
