import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth/guards";
import type { PortalConfig } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminSession();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const db = getDb();
  const [config, logs] = await Promise.all([
    db.getPortalConfig(),
    db.listAuditLogs(40),
  ]);
  return NextResponse.json({ config, logs, backendMode: db.mode });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminSession("GOVERNOR_ONLY");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = (await req.json()) as Partial<PortalConfig>;
  const db = getDb();
  const updated = await db.updatePortalConfig(body);
  await db.logAudit({
    actor_type: "GOVERNOR",
    actor_id: auth.admin.id,
    actor_label: auth.admin.email,
    action: "PORTAL_SETTINGS_UPDATED",
    metadata: { keys: Object.keys(body) },
  });
  return NextResponse.json({ config: updated });
}
