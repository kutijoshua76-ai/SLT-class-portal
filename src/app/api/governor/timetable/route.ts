import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth/guards";
import { sendWebPushBroadcast } from "@/lib/notifications/web-push";
import type { WeeklyTimetableData } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminSession("can_manage_lectures");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const db = getDb();
  const timetable = await db.getWeeklyTimetable();
  return NextResponse.json({ timetable });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdminSession("can_manage_lectures");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await req.json()) as {
      timetable?: WeeklyTimetableData;
      notifyUsers?: boolean;
      notifyMessage?: string;
    };

    if (!body.timetable || !Array.isArray(body.timetable.days)) {
      return NextResponse.json(
        { error: "Valid timetable data is required." },
        { status: 400 }
      );
    }

    const db = getDb();
    const saved = await db.saveWeeklyTimetable({
      ...body.timetable,
      notifyMessage:
        body.notifyUsers !== false
          ? body.notifyMessage?.trim() ||
            "General Weekly Timetable & lecture locations were updated by the Class Governor."
          : undefined,
    });

    if (body.notifyUsers !== false) {
      const msg =
        body.notifyMessage?.trim() ||
        "The Class Governor updated the Weekly Timetable / lecture venues. Check Lecture Updates for locations & times.";
      await db.createImportantNotice({
        title: "Weekly Timetable Updated",
        message: msg,
        priority: "GENERAL",
        createdBy: auth.admin.email,
      });
      await sendWebPushBroadcast({
        title: "Weekly Timetable Updated",
        body: msg,
        url: "/",
        tag: "timetable-update",
      });
    }

    await db.logAudit({
      actor_type: auth.admin.role,
      actor_id: auth.admin.id,
      actor_label: auth.admin.email,
      action: "WEEKLY_TIMETABLE_UPDATED",
      metadata: { notifyUsers: body.notifyUsers !== false },
    });

    return NextResponse.json({ timetable: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save timetable" },
      { status: 400 }
    );
  }
}
