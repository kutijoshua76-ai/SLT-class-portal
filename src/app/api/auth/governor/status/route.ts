import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  const initialized = await db.hasGovernorAccount();
  return NextResponse.json({
    governorInitialized: initialized,
  });
}
