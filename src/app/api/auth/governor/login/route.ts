import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { setSessionCookie, verifyPassword } from "@/lib/auth/session";
import { MASTER_GOVERNOR_EMAIL } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
      rememberMe?: boolean;
    };
    const email = (body.email ?? "").trim().toLowerCase();
    const password = body.password ?? "";
    const rememberMe = body.rememberMe ?? true;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const db = getDb();
    const admin = await db.getAdminWithAuthByEmail(email);

    if (!admin || !admin.is_active) {
      return NextResponse.json(
        {
          error:
            email === MASTER_GOVERNOR_EMAIL
              ? "Governor password has not been set yet or credentials are invalid."
              : `Access denied. Only ${MASTER_GOVERNOR_EMAIL} (or authorized assistants) can access the Governor Portal.`,
        },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(password, admin.password_hash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    await setSessionCookie(
      {
        sub: admin.id,
        type: "ADMIN",
        role: admin.role,
        email: admin.email,
        full_name: admin.full_name,
        permissions: admin.permissions,
      },
      rememberMe
    );

    await db.logAudit({
      actor_type: admin.role,
      actor_id: admin.id,
      actor_label: admin.email,
      action: "ADMIN_LOGIN",
    });

    const { password_hash: _ignored, ...safeAdmin } = admin;
    return NextResponse.json({ admin: safeAdmin });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Governor login failed" },
      { status: 500 }
    );
  }
}
