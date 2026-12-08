"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { toPng } from "html-to-image";
import {
  Camera,
  CheckCircle2,
  Download,
  Lock,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import type { StudentRecord } from "@/lib/types";
import { BrandCrest } from "./BrandCrest";
import { StudentAvatar } from "./StudentAvatar";

interface DigitalIdCardProps {
  student: StudentRecord;
  onGoToDues?: () => void;
}

export function DigitalIdCard({ student, onGoToDues }: DigitalIdCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [downloading, setDownloading] = useState(false);

  const isPaid = student.payment_status === "PAID";
  const idCode = student.unique_id_code || "PENDING-APPROVAL";

  useEffect(() => {
    if (!isPaid || !student.unique_id_code) {
      setQrDataUrl("");
      return;
    }
    const verifyUrl = `${window.location.origin}/verify/${encodeURIComponent(
      student.unique_id_code
    )}`;
    QRCode.toDataURL(verifyUrl, {
      width: 220,
      margin: 1,
      color: {
        dark: "#0A192F",
        light: "#FFFFFF",
      },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [isPaid, student.unique_id_code]);

  async function handleDownload() {
    if (!cardRef.current || !isPaid) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 3,
      });
      const link = document.createElement("a");
      link.download = `EKSU-SLT-GEOLOGY-ID-${student.matric_number.replace(
        /[^a-zA-Z0-9_-]/g,
        "-"
      )}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  }

  if (!isPaid) {
    return (
      <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200/80">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-11 h-11 rounded-2xl bg-purple-100 flex items-center justify-center text-purple-700">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900">Digital Student ID Card Locked</h3>
            <p className="text-xs text-slate-500">
              Current Status:{" "}
              <span
                className={
                  student.payment_status === "PENDING"
                    ? "font-bold text-amber-600"
                    : "font-bold text-red-600"
                }
              >
                {student.payment_status}
              </span>
            </p>
          </div>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed mb-4">
          {student.payment_status === "PENDING"
            ? "Your payment receipt has been submitted and is awaiting Class Governor approval. As soon as it is approved, your Green PAID Digital ID Card with QR scanning code will appear here automatically."
            : "Pay your ₦1,020 SLT Geology Class Dues and upload your receipt. Once approved by the Class Governor, your Green PAID Digital ID Card and scannable QR code will unlock immediately."}
        </p>
        {onGoToDues && (
          <button
            type="button"
            onClick={onGoToDues}
            className="w-full py-3 rounded-2xl brand-gradient text-white font-semibold text-sm shadow-md hover:opacity-95 transition cursor-pointer"
          >
            {student.payment_status === "PENDING"
              ? "Check Payment Status"
              : "Pay Class Dues (₦1,020) Now"}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Important Save / Screenshot Notice */}
      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-start gap-3">
        <Camera className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <div className="text-xs text-emerald-900 leading-relaxed">
          <span className="font-bold block text-emerald-800">
            Save or Screenshot Your Digital ID Card!
          </span>
          Your payment is verified. Please save or screenshot the card below so you can present your{" "}
          <span className="font-bold text-emerald-700">PAID</span> badge and scanning QR code anytime.
        </div>
      </div>

      {/* Downloadable ID Card */}
      <div
        ref={cardRef}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1e1b4b] via-[#3b0764] to-[#6b21a8] text-white p-5 shadow-xl border-2 border-[#c084fc]"
      >
        {/* Subtle decorative corner glow */}
        <div className="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-purple-400/20 blur-xl pointer-events-none" />
        <div className="absolute -left-10 -bottom-10 w-36 h-36 rounded-full bg-white/10 blur-xl pointer-events-none" />

        {/* Header Strip */}
        <div className="relative flex items-center justify-between gap-3 pb-4 border-b border-white/15">
          <div className="flex items-center gap-2.5">
            <BrandCrest size={42} />
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] text-purple-200 uppercase">
                Ekiti State University
              </p>
              <h4 className="text-sm font-extrabold tracking-wide text-white">
                SLT GEOLOGY CLASS PORTAL
              </h4>
              <p className="text-[11px] text-purple-200/80">Official Digital Student ID</p>
            </div>
          </div>

          {/* Green PAID Badge */}
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-extrabold tracking-wider text-white shadow-lg ring-2 ring-emerald-300/70">
            <CheckCircle2 className="w-4 h-4" />
            <span>PAID</span>
          </div>
        </div>

        {/* Body */}
        <div className="relative pt-4 flex items-center justify-between gap-3.5">
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex items-center gap-3">
              <StudentAvatar
                student={student}
                size={54}
                cacheKey={student.updated_at}
              />
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-purple-200 font-semibold">
                  Student Full Name
                </p>
                <p className="text-base sm:text-lg font-extrabold text-white leading-tight break-words">
                  {student.full_name}
                </p>
              </div>
            </div>

            <div>
              <p className="text-[10px] uppercase tracking-wider text-purple-200 font-semibold">
                Matriculation Number
              </p>
              <p className="font-mono text-sm font-bold text-white tracking-wide">
                {student.matric_number}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[10px] font-mono text-purple-100 border border-purple-300/30">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                {idCode}
              </span>
            </div>
          </div>

          {/* Scannable QR Code */}
          <div className="shrink-0 bg-white rounded-2xl p-2 shadow-md text-center">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR Code for ${student.matric_number}`}
                className="w-24 h-24 sm:w-28 sm:h-28 block"
              />
            ) : (
              <div className="w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center text-slate-400">
                <QrCode className="w-10 h-10" />
              </div>
            )}
            <p className="text-[9px] font-bold text-slate-900 tracking-wider uppercase mt-1">
              Scan to Verify
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="relative mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-[10px] text-purple-100/80">
          <span>Option: SLT Geology • Class Dues Cleared (₦1,020)</span>
          <span className="text-emerald-300 font-semibold">
            {student.paid_at
              ? new Date(student.paid_at).toLocaleDateString("en-NG", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                  timeZone: "Africa/Lagos",
                })
              : "Verified"}
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="flex items-center justify-center gap-2 rounded-2xl brand-gradient text-white py-3 px-4 text-xs font-bold shadow-sm hover:opacity-95 transition cursor-pointer disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          {downloading ? "Generating..." : "Download ID Card"}
        </button>

        {student.unique_id_code && (
          <a
            href={`/verify/${encodeURIComponent(student.unique_id_code)}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-2 rounded-2xl bg-white text-slate-900 border border-slate-200 py-3 px-4 text-xs font-bold shadow-sm hover:bg-purple-50 transition"
          >
            <QrCode className="w-4 h-4 text-emerald-600" />
            Test QR Verification
          </a>
        )}
      </div>
    </div>
  );
}
