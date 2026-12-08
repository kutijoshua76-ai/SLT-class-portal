import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/session";
import { MASTER_GOVERNOR_EMAIL, type AdminPermissions } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminSession("GOVERNOR_ONLY");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const db = getDb();
  const assistants = await db.listAssistants();
  return NextResponse.json({ assistants });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession("GOVERNOR_ONLY");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await req.json()) as {
      email?: string;
      full_name?: string;
      password?: string;
      permissions?: AdminPermissions;
    };

    const email = (body.email ?? "").trim().toLowerCase();
    const fullName = (body.full_name ?? "").trim();
    const password = body.password ?? "";

    if (!email || !fullName || password.length < 6) {
      return NextResponse.json(
        { error: "Email, full name, and password (min 6 chars) are required." },
        { status: 400 }
      );
    }

    if (email === MASTER_GOVERNOR_EMAIL) {
      return NextResponse.json(
        { error: "Cannot duplicate master Governor account." },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = await db.getAdminByEmail(email);
    if (existing) {
      return NextResponse.json({ error: "Admin with this email already exists." }, { status: 409 });
    }

    const assistant = await db.createAdmin({
      email,
      full_name: fullName,
      password_hash: await hashPassword(password),
      role: "ASSISTANT",
      permissions: body.permissions ?? {
        can_approve_payments: false,
        can_manage_lectures: true,
        can_manage_students: false,
        can_export_data: false,
      },
    });

    await db.logAudit({
      actor_type: "GOVERNOR",
      actor_id: auth.admin.id,
      actor_label: auth.admin.email,
      action: "ASSISTANT_ADMIN_CREATED",
      target_id: assistant.id,
      metadata: { assistant_email: assistant.email },
    });

    return NextResponse.json({ assistant });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create assistant" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminSession("GOVERNOR_ONLY");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = (await req.json()) as {
    id?: string;
    is_active?: boolean;
    permissions?: AdminPermissions;
  };
  if (!body.id) {
    return NextResponse.json({ error: "Assistant id is required." }, { status: 400 });
  }
  const db = getDb();
  const updated = await db.updateAssistant(body.id, {
    is_active: body.is_active,
    permissions: body.permissions,
  });
  return NextResponse.json({ assistant: updated });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminSession("GOVERNOR_ONLY");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Assistant id is required." }, { status: 400 });
  }
  const db = getDb();
  await db.deleteAssistant(id);
  return NextResponse.json({ ok: true });
}
