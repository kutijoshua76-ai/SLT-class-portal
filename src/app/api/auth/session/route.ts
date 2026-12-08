import { NextResponse } from "next/server";
import { clearSessionCookie, getServerSession } from "@/lib/auth/session";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ session: null, student: null, admin: null });
  }

  const db = getDb();
  if (session.type === "STUDENT") {
    const student = await db.getStudentById(session.sub);
    if (!student) {
      return NextResponse.json({ session: null, student: null, admin: null });
    }
    return NextResponse.json({ session, student, admin: null });
  }

  const admin = await db.getAdminById(session.sub);
  if (!admin || !admin.is_active) {
    return NextResponse.json({ session: null, student: null, admin: null });
  }
  return NextResponse.json({ session, student: null, admin });
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
