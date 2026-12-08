import type {
  ImportantNotice,
  LectureAnnouncementRecord,
  PortalNotificationItem,
  WeeklyTimetableData,
} from "@/lib/types";

export function buildNotificationFeed(
  lectures: LectureAnnouncementRecord[],
  notices: ImportantNotice[],
  timetable: WeeklyTimetableData
): PortalNotificationItem[] {
  const items: PortalNotificationItem[] = [];

  for (const n of notices) {
    items.push({
      id: `notice-${n.id}`,
      kind: "NOTICE",
      priority: n.priority,
      title: n.title,
      body: n.message,
      createdAt: n.createdAt,
    });
  }

  for (const l of lectures) {
    if (l.status !== "PUBLISHED") continue;
    const summaryCourses = l.courses
      .map((c) => `${c.course_code}${c.venue ? ` @ ${c.venue}` : ""}`)
      .join(", ");
    items.push({
      id: `lecture-${l.id}`,
      kind: "LECTURE",
      priority: "GENERAL",
      title: l.title,
      body: summaryCourses || "New lecture schedule published.",
      createdAt: l.published_at || l.created_at,
    });
  }

  if (timetable.notifyMessage && timetable.updatedAt) {
    items.push({
      id: `tt-${timetable.updatedAt}`,
      kind: "TIMETABLE",
      priority: "GENERAL",
      title: "Weekly Timetable Updated",
      body: timetable.notifyMessage,
      createdAt: timetable.updatedAt,
    });
  }

  return items.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}
