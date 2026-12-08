import { getDb } from "@/lib/db";
import { getServerSession } from "@/lib/auth/session";
import { PortalApp } from "@/components/PortalApp";
import { buildNotificationFeed } from "@/lib/notifications/build-feed";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const db = getDb();
  const [config, stats, session, lectures, timetable, notices] = await Promise.all([
    db.getPortalConfig(),
    db.getDashboardStats(),
    getServerSession(),
    db.listLectures(false),
    db.getWeeklyTimetable(),
    db.listImportantNotices(),
  ]);

  const initialStudent =
    session?.type === "STUDENT" ? await db.getStudentById(session.sub) : null;
  const initialAdmin =
    session?.type === "ADMIN" ? await db.getAdminById(session.sub) : null;

  const initialNotifications = buildNotificationFeed(lectures, notices, timetable);

  return (
    <PortalApp
      initialConfig={config}
      initialStats={stats}
      initialStudent={initialStudent}
      initialAdmin={initialAdmin}
      initialLectures={lectures}
      initialTimetable={timetable}
      initialNotices={notices}
      initialNotifications={initialNotifications}
    />
  );
}
