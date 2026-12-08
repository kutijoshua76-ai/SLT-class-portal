import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { query?: string };
    const query = (body.query ?? "").trim();

    if (!query) {
      return NextResponse.json(
        { error: "Enter your Matriculation Number or first 3 letters of your name." },
        { status: 400 }
      );
    }

    const db = getDb();
    const matches = await db.lookupStudents(query);

    if (matches.length === 0) {
      return NextResponse.json({
        matches: [],
        message:
          query.length < 3
            ? "Enter your full Matriculation Number or at least the first 3 letters of your name."
            : "No matching student found on the official SLT Geology class list. Please check spelling or contact the Class Governor.",
      });
    }

    const enriched = await Promise.all(
      matches.map(async (m) => {
        const full = await db.getStudentById(m.id);
        return {
          id: m.id,
          matric_number: m.matric_number,
          full_name: m.full_name,
          is_activated: full?.is_activated ?? false,
          payment_status: m.payment_status,
        };
      })
    );

    return NextResponse.json({ matches: enriched });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lookup failed" },
      { status: 500 }
    );
  }
}
