import Link from "next/link";
import { CheckCircle2, XCircle, ShieldCheck } from "lucide-react";
import { getDb } from "@/lib/db";
import { BrandCrest } from "@/components/BrandCrest";
import { StudentAvatar } from "@/components/StudentAvatar";

export const dynamic = "force-dynamic";

export default async function VerifyIdPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const decodedCode = decodeURIComponent(code);
  const db = getDb();
  const student = await db.getStudentByIdCode(decodedCode);
  const isVerifiedPaid = Boolean(student && student.payment_status === "PAID");

  return (
    <div className="min-h-screen bg-[#f7f6fa] flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-3xl bg-white shadow-xl border border-purple-100 overflow-hidden">
        <div className="brand-gradient text-white p-5 flex items-center gap-3">
          <BrandCrest size={44} />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-purple-100">
              Ekiti State University (EKSU)
            </p>
            <h1 className="text-base font-extrabold">
              SLT GEOLOGY ID VERIFICATION
            </h1>
          </div>
        </div>

        <div className="p-6 text-center space-y-4">
          {isVerifiedPaid && student ? (
            <>
              <div className="flex flex-col items-center gap-2">
                <StudentAvatar
                  student={student}
                  size={76}
                  cacheKey={student.updated_at}
                />
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 text-white px-4 py-1 text-xs font-extrabold tracking-wider">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  VERIFIED • PAID
                </span>
                <h2 className="text-xl font-extrabold text-[#0a192f] mt-1">
                  {student.full_name}
                </h2>
                <p className="font-mono text-sm font-bold text-[#b89220]">
                  {student.matric_number}
                </p>
              </div>

              <div className="rounded-2xl bg-[#f4f6fa] p-4 text-xs text-left space-y-2 border border-slate-200">
                <div className="flex justify-between">
                  <span className="text-slate-500">ID Code:</span>
                  <span className="font-mono font-bold text-[#0a192f]">
                    {student.unique_id_code}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Department Option:</span>
                  <span className="font-bold text-[#0a192f]">SLT Geology</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Class Dues (₦1,020):</span>
                  <span className="font-extrabold text-emerald-700">PAID</span>
                </div>
                {student.paid_at && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Cleared Date:</span>
                    <span className="font-semibold text-[#0a192f]">
                      {new Date(student.paid_at).toLocaleDateString("en-NG", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                )}
              </div>

              <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                <ShieldCheck className="w-4 h-4" />
                Authentic Digital ID verified against live portal database.
              </p>
            </>
          ) : (
            <>
              <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <XCircle className="w-10 h-10" />
              </div>
              <h2 className="text-lg font-extrabold text-[#0a192f]">
                Invalid or Unpaid ID Code
              </h2>
              <p className="text-xs text-slate-500">
                Code <span className="font-mono font-bold">{decodedCode}</span> could not be verified as a paid SLT Geology student record.
              </p>
            </>
          )}

          <Link
            href="/"
            className="block w-full rounded-2xl brand-gradient text-white py-3 text-xs font-extrabold hover:opacity-95 transition"
          >
            Back to SLT Geology Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
