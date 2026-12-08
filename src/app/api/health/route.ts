import { NextResponse } from "next/server";
import { getDb, isSupabaseConfigured } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    const [config, stats, governorInitialized] = await Promise.all([
      db.getPortalConfig(),
      db.getDashboardStats(),
      db.hasGovernorAccount(),
    ]);
    return NextResponse.json({
      ok: true,
      backendMode: db.mode,
      supabaseConfigured: isSupabaseConfigured(),
      governorInitialized,
      portal: config.portalName,
      stats,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        supabaseConfigured: isSupabaseConfigured(),
        error: err instanceof Error ? err.message : "Database check failed",
      },
      { status: 500 }
    );
  }
}
