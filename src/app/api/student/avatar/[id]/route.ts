import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const student = await db.getStudentById(id);
  if (!student?.avatar_path) {
    return NextResponse.json({ error: "No profile photo" }, { status: 404 });
  }

  const file = await db.readProfilePhoto(student.avatar_path);
  if (!file) {
    return NextResponse.json({ error: "Photo file missing" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
