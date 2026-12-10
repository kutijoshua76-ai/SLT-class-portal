import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getServerSession } from "@/lib/auth/session";
import type { StudentCgpaData } from "@/lib/cgpa";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession();
  if (!session || session.type !== "STUDENT") {
    return NextResponse.json({ cgpaData: null });
  }
  const db = getDb();
  const cgpaData = await db.getStudentCgpa(session.sub);
  return NextResponse.json({ cgpaData });
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession();
  if (!session || session.type !== "STUDENT") {
    return NextResponse.json({ error: "Please sign in to save to your profile." }, { status: 401 });
  }
  try {
    const body = (await req.json()) as { cgpaData?: StudentCgpaData };
    if (!body.cgpaData || !Array.isArray(body.cgpaData.semesters)) {
      return NextResponse.json({ error: "Invalid CGPA payload." }, { status: 400 });
    }
    const db = getDb();
    const saved = await db.saveStudentCgpa(session.sub, body.cgpaData);
    return NextResponse.json({ cgpaData: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save CGPA" },
      { status: 500 }
    );
  }
}
