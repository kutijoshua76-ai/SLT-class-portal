import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth/guards";
import { parseClassListFile } from "@/lib/parsers/class-list-parser";

const MAX_LIST_BYTES = 10 * 1024 * 1024; // 10MB

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession("can_manage_students");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const previewOnly = String(formData.get("previewOnly") ?? "false") === "true";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select an Excel (.xlsx/.xls), CSV (.csv), or PDF (.pdf) file." },
        { status: 400 }
      );
    }

    if (file.size > MAX_LIST_BYTES) {
      return NextResponse.json(
        { error: "Class list file exceeds 10 MB limit." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseClassListFile(file.name, buffer);

    if (parsed.rows.length === 0) {
      return NextResponse.json(
        {
          error:
            "No valid student records (Name + Matriculation Number) were detected in that file. Ensure columns or lines include both matric numbers and full names.",
        },
        { status: 400 }
      );
    }

    if (previewOnly) {
      return NextResponse.json({
        previewOnly: true,
        detectedCount: parsed.rows.length,
        duplicatesInFile: parsed.duplicatesInFile,
        skippedRows: parsed.skippedRows,
        previewRows: parsed.rows,
      });
    }

    const db = getDb();
    const imported = await db.bulkImportStudents(parsed.rows);

    await db.logAudit({
      actor_type: auth.admin.role,
      actor_id: auth.admin.id,
      actor_label: auth.admin.email,
      action: "CLASS_LIST_IMPORTED",
      metadata: {
        filename: file.name,
        insertedCount: imported.insertedCount,
        skippedDuplicates: imported.skippedDuplicates + parsed.duplicatesInFile,
      },
    });

    return NextResponse.json({
      previewOnly: false,
      insertedCount: imported.insertedCount,
      skippedDuplicates: imported.skippedDuplicates + parsed.duplicatesInFile,
      skippedRows: parsed.skippedRows,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to import class list" },
      { status: 400 }
    );
  }
}
