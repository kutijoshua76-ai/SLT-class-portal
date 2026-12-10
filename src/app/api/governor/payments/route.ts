import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAdminSession } from "@/lib/auth/guards";
import { sendWebPushBroadcast } from "@/lib/notifications/web-push";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAdminSession("can_approve_payments");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const statusParam = req.nextUrl.searchParams.get("status") as
    | "PENDING"
    | "APPROVED"
    | "REJECTED"
    | null;

  const db = getDb();
  const submissions = await db.listPaymentSubmissions(statusParam || undefined);
  return NextResponse.json({ submissions });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession("can_approve_payments");
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await req.json()) as {
      action?: "approve" | "reject";
      submissionId?: string;
      reason?: string;
    };

    if (!body.submissionId || !body.action) {
      return NextResponse.json(
        { error: "submissionId and action are required." },
        { status: 400 }
      );
    }

    const db = getDb();

    if (body.action === "approve") {
      const result = await db.approvePaymentSubmission(
        body.submissionId,
        auth.admin.id
      );

      await db.logAudit({
        actor_type: auth.admin.role,
        actor_id: auth.admin.id,
        actor_label: auth.admin.email,
        action: "PAYMENT_APPROVED",
        target_id: result.student.id,
        metadata: {
          submission_id: result.submission.id,
          matric_number: result.student.matric_number,
          unique_id_code: result.student.unique_id_code,
        },
      });

      await sendWebPushBroadcast({
        title: "Class Dues Approved!",
        body: `Your ₦1,020 payment was approved (${result.student.unique_id_code}). Open the portal to save your Digital Student ID Card.`,
        url: "/",
        tag: `payment-approved-${result.student.id}`,
        studentId: result.student.id,
      });

      return NextResponse.json(result);
    }

    const rejected = await db.rejectPaymentSubmission(
      body.submissionId,
      auth.admin.id,
      body.reason?.trim() || "Payment receipt could not be verified."
    );

    await db.logAudit({
      actor_type: auth.admin.role,
      actor_id: auth.admin.id,
      actor_label: auth.admin.email,
      action: "PAYMENT_REJECTED",
      target_id: rejected.student_id,
      metadata: {
        submission_id: rejected.id,
        reason: rejected.rejection_reason,
      },
    });

    await sendWebPushBroadcast({
      title: "Class Dues Receipt Rejected",
      body: rejected.rejection_reason || "Please re-upload a clear transfer receipt.",
      url: "/",
      tag: `payment-rejected-${rejected.student_id}`,
      studentId: rejected.student_id,
    });

    return NextResponse.json({ submission: rejected });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Payment review failed" },
      { status: 500 }
    );
  }
}
