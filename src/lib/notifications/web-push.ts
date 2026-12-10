import * as webpush from "web-push";
import { getDb } from "@/lib/db";

const VAPID_SUBJECT = "mailto:akinsurojujohnson54@gmail.com";

export async function getOrCreateVapidKeys(): Promise<{
  publicKey: string;
  privateKey: string;
}> {
  const envPublic =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ||
    process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();

  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate };
  }

  const db = getDb();
  const existing = await db.getVapidKeys();
  if (existing?.publicKey && existing?.privateKey) {
    return {
      publicKey: existing.publicKey,
      privateKey: existing.privateKey,
    };
  }

  const generated = webpush.generateVAPIDKeys();
  await db.saveVapidKeys({
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    createdAt: new Date().toISOString(),
  });
  return generated;
}

export async function sendWebPushBroadcast(input: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  studentId?: string;
}): Promise<{ sent: number; failed: number }> {
  try {
    const db = getDb();
    const allSubs = await db.listPushSubscriptions();
    const targets = input.studentId
      ? allSubs.filter((s) => s.studentId === input.studentId)
      : allSubs;

    if (targets.length === 0) {
      return { sent: 0, failed: 0 };
    }

    const { publicKey, privateKey } = await getOrCreateVapidKeys();
    webpush.setVapidDetails(VAPID_SUBJECT, publicKey, privateKey);

    const payload = JSON.stringify({
      title: input.title,
      body: input.body,
      url: input.url ?? "/",
      tag: input.tag ?? "slt-geology-update",
    });

    const expiredEndpoints: string[] = [];
    let sent = 0;
    let failed = 0;

    await Promise.allSettled(
      targets.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              expirationTime: sub.expirationTime,
              keys: sub.keys,
            },
            payload,
            { TTL: 86400 }
          );
          sent++;
        } catch (err: unknown) {
          failed++;
          const statusCode =
            typeof err === "object" && err !== null && "statusCode" in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            expiredEndpoints.push(sub.endpoint);
          }
        }
      })
    );

    if (expiredEndpoints.length > 0) {
      await db.removePushSubscriptions(expiredEndpoints);
    }

    return { sent, failed };
  } catch {
    return { sent: 0, failed: 0 };
  }
}
