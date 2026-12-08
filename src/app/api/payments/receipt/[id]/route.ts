import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getServerSession } from "@/lib/auth/session";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const db = getDb();
  const submission = await db.getPaymentSubmissionById(id);
  if (!submission) {
    return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
  }

  if (session.type === "STUDENT" && submission.student_id !== session.sub) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const file = await db.readReceiptFile(submission.receipt_path);
  if (!file) {
    return NextResponse.json({ error: "Receipt file missing" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": submission.receipt_mime || file.mimeType,
      "Cache-Control": "private, max-age=300",
    },
  });
}
