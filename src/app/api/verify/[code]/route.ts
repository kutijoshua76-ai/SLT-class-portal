import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const db = getDb();
  const student = await db.getStudentByIdCode(decodeURIComponent(code));
  if (!student) {
    return NextResponse.json(
      { verified: false, error: "Invalid or unrecognized SLT Geology ID code." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    verified: student.payment_status === "PAID",
    student: {
      full_name: student.full_name,
      matric_number: student.matric_number,
      payment_status: student.payment_status,
      unique_id_code: student.unique_id_code,
      paid_at: student.paid_at,
    },
  });
}
