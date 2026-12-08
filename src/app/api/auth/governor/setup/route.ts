import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword, setSessionCookie } from "@/lib/auth/session";
import { MASTER_GOVERNOR_EMAIL } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string; password?: string; fullName?: string };
    const email = (body.email ?? "").trim().toLowerCase();
    const password = body.password ?? "";

    if (email !== MASTER_GOVERNOR_EMAIL) {
      return NextResponse.json(
        { error: `Only ${MASTER_GOVERNOR_EMAIL} can initialize the Governor Portal.` },
        { status: 403 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Governor password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const db = getDb();
    const alreadyExists = await db.hasGovernorAccount();
    if (alreadyExists) {
      return NextResponse.json(
        { error: "Governor account is already initialized. Please sign in." },
        { status: 409 }
      );
    }

    const password_hash = await hashPassword(password);
    const admin = await db.createAdmin({
      email: MASTER_GOVERNOR_EMAIL,
      full_name: body.fullName?.trim() || "Class Governor",
      password_hash,
      role: "GOVERNOR",
      permissions: {
        can_approve_payments: true,
        can_manage_lectures: true,
        can_manage_students: true,
        can_export_data: true,
      },
    });

    await setSessionCookie({
      sub: admin.id,
      type: "ADMIN",
      role: admin.role,
      email: admin.email,
      full_name: admin.full_name,
      permissions: admin.permissions,
    });

    await db.logAudit({
      actor_type: "GOVERNOR",
      actor_id: admin.id,
      actor_label: admin.email,
      action: "GOVERNOR_INITIAL_SETUP",
    });

    return NextResponse.json({ admin });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Governor setup failed" },
      { status: 500 }
    );
  }
}
