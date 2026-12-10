import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth/guards";
import { sendWebPushBroadcast } from "@/lib/notifications/web-push";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminSession("can_manage_lectures");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const db = getDb();
  const notices = await db.listImportantNotices();
  return NextResponse.json({ notices });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession("can_manage_lectures");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await req.json()) as {
      title?: string;
      message?: string;
      priority?: "URGENT" | "GENERAL";
    };

    const title = (body.title ?? "").trim();
    const message = (body.message ?? "").trim();

    if (!title || !message) {
      return NextResponse.json(
        { error: "Update title and message are required." },
        { status: 400 }
      );
    }

    const db = getDb();
    const notice = await db.createImportantNotice({
      title,
      message,
      priority: body.priority === "URGENT" ? "URGENT" : "GENERAL",
      createdBy: auth.admin.email,
    });

    await db.logAudit({
      actor_type: auth.admin.role,
      actor_id: auth.admin.id,
      actor_label: auth.admin.email,
      action: "IMPORTANT_NOTICE_PUBLISHED",
      target_id: notice.id,
      metadata: { title, priority: notice.priority },
    });

    await sendWebPushBroadcast({
      title: notice.priority === "URGENT" ? `URGENT: ${notice.title}` : notice.title,
      body: notice.message,
      url: "/",
      tag: `notice-${notice.id}`,
    });

    return NextResponse.json({ notice });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to post notice" },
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
    return NextResponse.json({ error: "Notice id is required." }, { status: 400 });
  }
  const db = getDb();
  await db.deleteImportantNotice(id);
  return NextResponse.json({ ok: true });
}
