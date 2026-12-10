import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth/guards";
import { sendWebPushBroadcast } from "@/lib/notifications/web-push";
import type { LectureCourseItem, LectureStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

function getNext8PmWatIso(): string {
  // WAT is UTC+1 (no DST). 8:00 PM WAT = 19:00:00 UTC.
  const now = new Date();
  const target = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 19, 0, 0, 0)
  );
  if (target.getTime() <= now.getTime()) {
    target.setUTCDate(target.getUTCDate() + 1);
  }
  return target.toISOString();
}

export async function GET() {
  const auth = await requireAdminSession("can_manage_lectures");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const db = getDb();
  const lectures = await db.listLectures(true);
  return NextResponse.json({ lectures, next8PmWat: getNext8PmWatIso() });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession("can_manage_lectures");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await req.json()) as {
      title?: string;
      courses?: LectureCourseItem[];
      notes?: string;
      mode?: "PUBLISH_NOW" | "SCHEDULE_8PM" | "DRAFT";
      scheduledFor?: string;
    };

    const title = (body.title ?? "").trim();
    const courses = (body.courses ?? []).filter(
      (c) => c.course_code?.trim() || c.course_title?.trim()
    );

    if (!title || courses.length === 0) {
      return NextResponse.json(
        { error: "Announcement title and at least one course entry are required." },
        { status: 400 }
      );
    }

    const mode = body.mode ?? "SCHEDULE_8PM";
    const nowIso = new Date().toISOString();
    let status: LectureStatus = "SCHEDULED";
    let scheduled_for: string | null = body.scheduledFor || getNext8PmWatIso();
    let published_at: string | null = null;

    if (mode === "PUBLISH_NOW") {
      status = "PUBLISHED";
      published_at = nowIso;
      scheduled_for = null;
    } else if (mode === "DRAFT") {
      status = "DRAFT";
      scheduled_for = null;
    }

    const db = getDb();
    const created = await db.createLectureAnnouncement({
      title,
      courses,
      notes: body.notes?.trim() || null,
      status,
      scheduled_for,
      published_at,
      created_by: auth.admin.id,
    });

    await db.logAudit({
      actor_type: auth.admin.role,
      actor_id: auth.admin.id,
      actor_label: auth.admin.email,
      action: `LECTURE_${status}`,
      target_id: created.id,
      metadata: { title, courseCount: courses.length },
    });

    if (status === "PUBLISHED") {
      await sendWebPushBroadcast({
        title: `Lecture Update: ${title}`,
        body: courses
          .map((c) => `${c.course_code} • ${c.venue || "Venue TBA"} (${c.time || "See portal"})`)
          .join(" | "),
        url: "/",
        tag: `lecture-${created.id}`,
      });
    }

    return NextResponse.json({ lecture: created });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create lecture announcement" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminSession("can_manage_lectures");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await req.json()) as {
      id?: string;
      title?: string;
      courses?: LectureCourseItem[];
      notes?: string | null;
      status?: LectureStatus;
      scheduled_for?: string | null;
    };

    if (!body.id) {
      return NextResponse.json({ error: "Lecture announcement id is required." }, { status: 400 });
    }

    const db = getDb();
    const updates: Partial<{
      title: string;
      courses: LectureCourseItem[];
      notes: string | null;
      status: LectureStatus;
      scheduled_for: string | null;
      published_at: string | null;
    }> = {};

    if (body.title !== undefined) updates.title = body.title.trim();
    if (body.courses !== undefined) updates.courses = body.courses;
    if (body.notes !== undefined) updates.notes = body.notes;
    if (body.status !== undefined) {
      updates.status = body.status;
      if (body.status === "PUBLISHED") {
        updates.published_at = new Date().toISOString();
      } else if (body.status === "SCHEDULED") {
        updates.scheduled_for = body.scheduled_for || getNext8PmWatIso();
      }
    }

    const updated = await db.updateLectureAnnouncement(body.id, updates);

    if (updates.status === "PUBLISHED") {
      await sendWebPushBroadcast({
        title: `Lecture Update Published: ${updated.title}`,
        body: updated.courses
          .map((c) => `${c.course_code} • ${c.venue || "Venue TBA"}`)
          .join(" | "),
        url: "/",
        tag: `lecture-${updated.id}`,
      });
    }

    return NextResponse.json({ lecture: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update lecture announcement" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminSession("can_manage_lectures");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Announcement id is required." }, { status: 400 });
  }
  const db = getDb();
  await db.deleteLectureAnnouncement(id);
  return NextResponse.json({ ok: true });
}
