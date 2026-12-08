import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getServerSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    const [config, stats, session, lectures] = await Promise.all([
      db.getPortalConfig(),
      db.getDashboardStats(),
      getServerSession(),
      db.listLectures(false),
    ]);

    let currentStudent = null;
    let currentAdmin = null;
    if (session?.type === "STUDENT") {
      currentStudent = await db.getStudentById(session.sub);
    } else if (session?.type === "ADMIN") {
      currentAdmin = await db.getAdminById(session.sub);
    }

    return NextResponse.json({
      config,
      stats,
      backendMode: db.mode,
      session,
      student: currentStudent,
      admin: currentAdmin,
      lectures: lectures.slice(0, 6),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load portal summary" },
      { status: 500 }
    );
  }
}
