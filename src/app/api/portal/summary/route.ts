import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getServerSession } from "@/lib/auth/session";
import { buildNotificationFeed } from "@/lib/notifications/build-feed";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    const [config, stats, session, lectures, timetable, notices] = await Promise.all([
      db.getPortalConfig(),
      db.getDashboardStats(),
      getServerSession(),
      db.listLectures(false),
      db.getWeeklyTimetable(),
      db.listImportantNotices(),
    ]);

    let currentStudent = null;
    let currentAdmin = null;
    if (session?.type === "STUDENT") {
      currentStudent = await db.getStudentById(session.sub);
    } else if (session?.type === "ADMIN") {
      currentAdmin = await db.getAdminById(session.sub);
    }

    const notifications = buildNotificationFeed(lectures, notices, timetable);

    return NextResponse.json({
      config,
      stats,
      backendMode: db.mode,
      session,
      student: currentStudent,
      admin: currentAdmin,
      lectures: lectures.slice(0, 10),
      timetable,
      notices: notices.slice(0, 15),
      notifications: notifications.slice(0, 20),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load portal summary" },
      { status: 500 }
    );
  }
}
