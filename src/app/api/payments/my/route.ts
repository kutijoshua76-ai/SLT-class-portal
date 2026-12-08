import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getServerSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession();
  if (!session || session.type !== "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDb();
  const [student, submissions] = await Promise.all([
    db.getStudentById(session.sub),
    db.listStudentPaymentSubmissions(session.sub),
  ]);
  return NextResponse.json({ student, submissions });
}
