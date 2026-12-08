import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getServerSession } from "@/lib/auth/session";

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession();
    if (!session || session.type !== "STUDENT") {
      return NextResponse.json(
        { error: "Please sign in with your Matriculation Number or Name first." },
        { status: 401 }
      );
    }

    const db = getDb();
    const student = await db.getStudentById(session.sub);
    if (!student) {
      return NextResponse.json({ error: "Student record not found." }, { status: 404 });
    }

    if (student.payment_status === "PAID") {
      return NextResponse.json(
        { error: "Your class dues are already marked PAID and your Digital ID Card is active." },
        { status: 400 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const senderName = String(formData.get("senderName") ?? "").trim();
    const transferReference = String(formData.get("transferReference") ?? "").trim() || null;

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach your Moniepoint transfer receipt (image or PDF)." },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIMES.has(file.type)) {
      return NextResponse.json(
        { error: "Invalid receipt file type. Upload JPG, PNG, WEBP, or PDF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_RECEIPT_BYTES) {
      return NextResponse.json(
        { error: "Receipt file is too large (max 5 MB)." },
        { status: 400 }
      );
    }

    if (!senderName) {
      return NextResponse.json(
        { error: "Please enter the account sender name on your receipt." },
        { status: 400 }
      );
    }

    const config = await db.getPortalConfig();
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const receiptPath = await db.saveReceiptFile(file.name, buffer, file.type);

    const submission = await db.createPaymentSubmission({
      student_id: student.id,
      amount: config.duesAmount,
      receipt_path: receiptPath,
      receipt_mime: file.type,
      sender_name: senderName,
      transfer_reference: transferReference,
    });

    await db.logAudit({
      actor_type: "STUDENT",
      actor_id: student.id,
      actor_label: `${student.full_name} (${student.matric_number})`,
      action: "PAYMENT_RECEIPT_UPLOADED",
      target_id: submission.id,
      metadata: { amount: config.duesAmount, sender_name: senderName },
    });

    const updatedStudent = await db.getStudentById(student.id);
    return NextResponse.json({ submission, student: updatedStudent });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Receipt upload failed" },
      { status: 500 }
    );
  }
}
