import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getDb } from "@/lib/db";
import { getServerSession } from "@/lib/auth/session";
import { GovernorShell } from "@/components/GovernorShell";

export const dynamic = "force-dynamic";

export default async function GovernorPortalPage() {
  const db = getDb();
  const [config, session] = await Promise.all([
    db.getPortalConfig(),
    getServerSession(),
  ]);

  const initialAdmin =
    session?.type === "ADMIN" ? await db.getAdminById(session.sub) : null;

  return (
    <div className="min-h-screen bg-[#f7f6fa] pb-16">
      <div className="brand-gradient text-white shadow-xs">
        <div className="max-w-xl mx-auto px-4 py-3 flex items-center justify-between text-xs">
          <span className="font-extrabold tracking-wider text-white">
            EKSU SLT GEOLOGY • ADMIN
          </span>
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-full bg-white/20 hover:bg-white/30 px-3 py-1 font-bold text-white transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Class Portal
          </Link>
        </div>
      </div>

      <main className="max-w-xl mx-auto px-4 pt-5">
        <GovernorShell initialAdmin={initialAdmin} initialConfig={config} />
      </main>
    </div>
  );
}
