import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    const [students, stats, config] = await Promise.all([
      db.listPublicLedger(),
      db.getDashboardStats(),
      db.getPortalConfig(),
    ]);

    return NextResponse.json({
      students,
      stats,
      paymentInfo: {
        amount: config.duesAmount,
        bankName: config.bankName,
        accountNumber: config.accountNumber,
        accountName: config.accountName,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load class dues ledger" },
      { status: 500 }
    );
  }
}
