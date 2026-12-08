import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/session";
import type { PaymentStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminSession();
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const db = getDb();
  const [students, stats] = await Promise.all([
    db.listPublicLedger(),
    db.getDashboardStats(),
  ]);
  return NextResponse.json({ students, stats });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession("can_manage_students");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await req.json()) as {
      action?: "add" | "mark_paid" | "reset_password";
      matric_number?: string;
      full_name?: string;
      studentId?: string;
      newPassword?: string;
    };

    const db = getDb();

    if (body.action === "mark_paid" && body.studentId) {
      const updated = await db.markStudentPaidDirectly(body.studentId, auth.admin.id);
      await db.logAudit({
        actor_type: auth.admin.role,
        actor_id: auth.admin.id,
        actor_label: auth.admin.email,
        action: "STUDENT_MARKED_PAID_DIRECTLY",
        target_id: updated.id,
        metadata: { matric_number: updated.matric_number, unique_id_code: updated.unique_id_code },
      });
      return NextResponse.json({ student: updated });
    }

    if (body.action === "reset_password" && body.studentId) {
      const hash = body.newPassword?.trim()
        ? await hashPassword(body.newPassword.trim())
        : null;
      const updated = await db.resetStudentPassword(body.studentId, hash);
      await db.logAudit({
        actor_type: auth.admin.role,
        actor_id: auth.admin.id,
        actor_label: auth.admin.email,
        action: "STUDENT_PASSWORD_RESET",
        target_id: updated.id,
      });
      return NextResponse.json({ student: updated });
    }

    if (!body.matric_number?.trim() || !body.full_name?.trim()) {
      return NextResponse.json(
        { error: "Matriculation number and full name are required." },
        { status: 400 }
      );
    }

    const created = await db.addStudent(body.matric_number, body.full_name);
    await db.logAudit({
      actor_type: auth.admin.role,
      actor_id: auth.admin.id,
      actor_label: auth.admin.email,
      action: "STUDENT_ADDED_MANUALLY",
      target_id: created.id,
      metadata: { matric_number: created.matric_number },
    });

    return NextResponse.json({ student: created });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to manage student" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminSession("can_manage_students");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await req.json()) as {
      id?: string;
      matric_number?: string;
      full_name?: string;
      payment_status?: PaymentStatus;
    };
    if (!body.id) {
      return NextResponse.json({ error: "Student id is required." }, { status: 400 });
    }
    const db = getDb();
    const updated = await db.updateStudent(body.id, {
      matric_number: body.matric_number,
      full_name: body.full_name,
      payment_status: body.payment_status,
    });
    await db.logAudit({
      actor_type: auth.admin.role,
      actor_id: auth.admin.id,
      actor_label: auth.admin.email,
      action: "STUDENT_UPDATED",
      target_id: updated.id,
    });
    return NextResponse.json({ student: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminSession("can_manage_students");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Student id is required." }, { status: 400 });
  }
  const db = getDb();
  await db.deleteStudent(id);
  await db.logAudit({
    actor_type: auth.admin.role,
    actor_id: auth.admin.id,
    actor_label: auth.admin.email,
    action: "STUDENT_DELETED",
    target_id: id,
  });
  return NextResponse.json({ ok: true });
}
