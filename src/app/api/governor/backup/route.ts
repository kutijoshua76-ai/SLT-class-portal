import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession("can_export_data");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const format = req.nextUrl.searchParams.get("format") || "json";
  const db = getDb();

  if (format === "csv") {
    const ledger = await db.listPublicLedger();
    const header = "Matriculation Number,Full Name,Payment Status,Unique ID Code,Paid At\n";
    const rows = ledger
      .map((s) =>
        [
          `"${s.matric_number.replace(/"/g, '""')}"`,
          `"${s.full_name.replace(/"/g, '""')}"`,
          s.payment_status,
          s.unique_id_code || "",
          s.paid_at || "",
        ].join(",")
      )
      .join("\n");

    return new NextResponse(header + rows, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="slt-geology-dues-report-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  const backup = await db.exportFullBackup();
  return new NextResponse(JSON.stringify(backup, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="slt-geology-full-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
