"use client";

import type { GradeScale } from "@/lib/cgpa";
import {
  extractGradesFromText,
  type ResultExtractionOutput,
} from "@/lib/parsers/result-extractor";

async function preprocessImageForOcr(file: File): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const minWidth = 1400;
  const scale = bitmap.width < minWidth ? Math.min(2.5, minWidth / bitmap.width) : 1;
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Canvas unavailable in this browser.");
  }

  // Slight contrast & grayscale boost improves table text & letter grade OCR accuracy
  ctx.filter = "grayscale(100%) contrast(135%)";
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas;
}

export async function extractGradesFromImageFile(
  file: File,
  scale: GradeScale,
  targetSemesterId: string,
  onProgress?: (pct: number, statusLabel: string) => void
): Promise<ResultExtractionOutput> {
  onProgress?.(10, "Preparing result screenshot for OCR...");
  const canvas = await preprocessImageForOcr(file);

  onProgress?.(20, "Loading OCR reader...");
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", undefined, {
    logger: (m) => {
      if (m.status === "recognizing text" && typeof m.progress === "number") {
        onProgress?.(
          Math.min(95, 25 + Math.round(m.progress * 70)),
          `Reading courses & grades (${Math.round(m.progress * 100)}%)...`
        );
      }
    },
  });

  try {
    const {
      data: { text },
    } = await worker.recognize(canvas);
    onProgress?.(98, "Matching courses & calculating GPA/CGPA...");
    return extractGradesFromText(text || "", scale, targetSemesterId, "image-ocr");
  } finally {
    await worker.terminate();
  }
}
