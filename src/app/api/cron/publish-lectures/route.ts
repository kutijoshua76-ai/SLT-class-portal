import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { sendWebPushBroadcast } from "@/lib/notifications/web-push";

export const dynamic = "force-dynamic";

async function handlePublish(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const authHeader = req.headers.get("authorization");
    const secretHeader = req.headers.get("x-cron-secret");
    const querySecret = req.nextUrl.searchParams.get("secret");
    if (
      authHeader !== `Bearer ${cronSecret}` &&
      secretHeader !== cronSecret &&
      querySecret !== cronSecret
    ) {
      return NextResponse.json({ error: "Unauthorized cron trigger" }, { status: 401 });
    }
  }

  const db = getDb();
  const nowIso = new Date().toISOString();
  const result = await db.publishDueLectures(nowIso);

  if (result.publishedCount > 0) {
    await db.logAudit({
      actor_type: "SYSTEM",
      actor_id: null,
      actor_label: "8:00 PM WAT Scheduler",
      action: "SCHEDULED_LECTURES_PUBLISHED",
      metadata: result,
    });
    await sendWebPushBroadcast({
      title: "8:00 PM WAT Lecture Update Published",
      body: "Tonight's approved SLT Geology lecture update is now live on the portal.",
      url: "/",
      tag: "lecture-8pm",
    });
  }

  return NextResponse.json({
    ok: true,
    timestamp: nowIso,
    ...result,
  });
}

export async function GET(req: NextRequest) {
  return handlePublish(req);
}

export async function POST(req: NextRequest) {
  return handlePublish(req);
}
