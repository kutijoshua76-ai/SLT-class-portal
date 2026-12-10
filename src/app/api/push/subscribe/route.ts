import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getServerSession } from "@/lib/auth/session";
import { getOrCreateVapidKeys } from "@/lib/notifications/web-push";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [{ publicKey }, subs] = await Promise.all([
      getOrCreateVapidKeys(),
      getDb().listPushSubscriptions(),
    ]);
    return NextResponse.json({
      configured: true,
      publicKey,
      subscriberCount: subs.length,
    });
  } catch (err) {
    return NextResponse.json(
      {
        configured: false,
        error: err instanceof Error ? err.message : "Push not ready",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      subscription?: {
        endpoint?: string;
        expirationTime?: number | null;
        keys?: {
          p256dh?: string;
          auth?: string;
        };
      };
    };

    const sub = body.subscription;
    if (
      !sub?.endpoint ||
      !sub.keys?.p256dh ||
      !sub.keys?.auth
    ) {
      return NextResponse.json(
        { error: "Valid Web Push subscription object is required." },
        { status: 400 }
      );
    }

    const session = await getServerSession();
    const studentId = session?.type === "STUDENT" ? session.sub : null;

    await getDb().upsertPushSubscription({
      endpoint: sub.endpoint,
      expirationTime: sub.expirationTime ?? null,
      keys: {
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
      },
      studentId,
      userAgent: req.headers.get("user-agent")?.slice(0, 180) ?? null,
    });

    return NextResponse.json({ ok: true, subscribed: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to save push subscription",
      },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = (await req.json()) as { endpoint?: string };
    if (!body.endpoint) {
      return NextResponse.json({ error: "endpoint is required" }, { status: 400 });
    }
    await getDb().removePushSubscriptions([body.endpoint]);
    return NextResponse.json({ ok: true, unsubscribed: true });
  } catch {
    return NextResponse.json({ error: "Failed to unsubscribe" }, { status: 400 });
  }
}
