"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  FileUp,
  Search,
  ShieldAlert,
  Upload,
  AlertCircle,
} from "lucide-react";
import type {
  PaymentSubmissionRecord,
  PortalConfig,
  PublicLedgerStudent,
  StudentRecord,
} from "@/lib/types";
import type { DashboardStats } from "@/lib/db/interface";
import { StudentAuthCard } from "../StudentAuthCard";
import type { PortalTab } from "./HomeView";

interface ClassDuesViewProps {
  config: PortalConfig;
  student: StudentRecord | null;
  onStudentLogin: (student: StudentRecord, isNewActivation?: boolean) => void;
  onRefreshSummary: () => void;
  onNavigate: (tab: PortalTab) => void;
}

export function ClassDuesView({
  config,
  student,
  onStudentLogin,
  onRefreshSummary,
  onNavigate,
}: ClassDuesViewProps) {
  const [ledger, setLedger] = useState<PublicLedgerStudent[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    paidCount: 0,
    pendingCount: 0,
    debtorCount: 0,
  });
  const [loadingLedger, setLoadingLedger] = useState(true);
  const [filter, setFilter] = useState<"ALL" | "PAID" | "DEBTOR" | "PENDING">("ALL");
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState(false);

  // Receipt upload state (NO EMAIL!)
  const [senderName, setSenderName] = useState("");
  const [transferRef, setTransferRef] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [mySubmissions, setMySubmissions] = useState<PaymentSubmissionRecord[]>([]);

  async function loadLedger() {
    try {
      const res = await fetch("/api/ledger", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setLedger(data.students || []);
        if (data.stats) setStats(data.stats);
      }
    } finally {
      setLoadingLedger(false);
    }
  }

  async function loadMySubmissions() {
    if (!student) return;
    const res = await fetch("/api/payments/my", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setMySubmissions(data.submissions || []);
      if (data.student) onStudentLogin(data.student);
    }
  }

  useEffect(() => {
    loadLedger();
  }, []);

  useEffect(() => {
    if (student) {
      loadMySubmissions();
    }
  }, [student?.id]);

  function copyAccountNumber() {
    navigator.clipboard?.writeText(config.accountNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleUploadReceipt(e: React.FormEvent) {
    e.preventDefault();
    setUploadErr(null);
    setUploadMsg(null);
    if (!receiptFile) {
      setUploadErr("Please select your payment receipt image or PDF.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", receiptFile);
      formData.append("senderName", senderName);
      formData.append("transferReference", transferRef);

      const res = await fetch("/api/payments/submit", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadErr(data.error || "Failed to upload receipt");
        return;
      }

      setUploadMsg(
        "Receipt uploaded! Your status is now PENDING. Once the Class Governor approves, your Green PAID Digital ID Card unlocks immediately."
      );
      setReceiptFile(null);
      setSenderName("");
      setTransferRef("");
      if (data.student) onStudentLogin(data.student);
      await loadLedger();
      await loadMySubmissions();
      onRefreshSummary();
    } catch {
      setUploadErr("Network error during upload.");
    } finally {
      setUploading(false);
    }
  }

  const filteredLedger = ledger.filter((row) => {
    const matchesStatus =
      filter === "ALL" ? true : row.payment_status === filter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      row.full_name.toLowerCase().includes(q) ||
      row.matric_number.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-5">
      {/* Bank Payment Account Card */}
      <div className="rounded-3xl brand-gradient text-white p-5 shadow-[0_12px_28px_rgba(147,51,234,0.25)] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-purple-100">
              Official Class Dues Account
            </p>
            <h1 className="text-2xl font-extrabold mt-0.5">
              ₦{config.duesAmount.toLocaleString("en-US")}
            </h1>
            <p className="text-xs text-purple-100">
              SLT Geology • Ekiti State University (EKSU)
            </p>
          </div>
          <span className="rounded-full bg-white text-purple-700 px-3 py-1 text-xs font-extrabold shadow-xs">
            {config.bankName}
          </span>
        </div>

        <div className="rounded-2xl bg-white/15 border border-white/25 p-3.5 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-purple-100">
              Account Number ({config.bankName})
            </p>
            <p className="font-mono text-xl font-extrabold tracking-widest text-white">
              {config.accountNumber}
            </p>
            <p className="text-xs text-white mt-0.5">
              Account Name:{" "}
              <span className="font-extrabold">{config.accountName}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={copyAccountNumber}
            className="shrink-0 rounded-xl bg-white text-purple-700 px-3 py-2 text-xs font-extrabold flex items-center gap-1.5 shadow hover:bg-purple-50 transition cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy
              </>
            )}
          </button>
        </div>
      </div>

      {/* Student Payment Submission / Status Section (Zero Email!) */}
      {!student ? (
        <StudentAuthCard
          title="Sign In to Upload Your Payment Receipt"
          subtitle="Enter your Matriculation Number or first 3 letters of your name to confirm your full name and submit your receipt. No email needed."
          onSuccess={(s) => onStudentLogin(s)}
        />
      ) : student.payment_status === "PAID" ? (
        <div className="rounded-3xl bg-emerald-50 border border-emerald-200 p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-emerald-700 uppercase">
                  Payment Verified — PAID
                </p>
                <h3 className="text-base font-extrabold text-emerald-950">
                  {student.full_name}
                </h3>
                <p className="text-xs font-mono text-emerald-800">
                  {student.matric_number}
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("profile")}
            className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm py-3 shadow-sm transition cursor-pointer"
          >
            View &amp; Save Your Green PAID Digital ID Card
          </button>
        </div>
      ) : (
        <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200/80 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-[#0a192f]">
                Upload Payment Receipt
              </h3>
              <p className="text-xs text-slate-500">
                {student.full_name} ({student.matric_number})
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-extrabold ${
                student.payment_status === "PENDING"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {student.payment_status}
            </span>
          </div>

          {uploadMsg && (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 font-medium">
              {uploadMsg}
            </div>
          )}
          {uploadErr && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{uploadErr}</span>
            </div>
          )}

          {student.payment_status === "PENDING" && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
              <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Receipt Submitted — Awaiting Governor Approval</p>
                <p className="mt-0.5">
                  Once approved, your status immediately switches to PAID and your Digital ID Card unlocks.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleUploadReceipt} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Sender Account Name (on transfer receipt)
              </label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Name shown on the bank transfer"
                className="w-full rounded-2xl bg-[#f4f6fa] border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#d4af37]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Transaction Reference / Session ID (Optional)
              </label>
              <input
                type="text"
                value={transferRef}
                onChange={(e) => setTransferRef(e.target.value)}
                placeholder="Optional bank reference"
                className="w-full rounded-2xl bg-[#f4f6fa] border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#d4af37]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Receipt Screenshot or PDF (Max 5 MB)
              </label>
              <label className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-[#f4f6fa] hover:border-[#d4af37] p-4 cursor-pointer transition">
                <FileUp className="w-5 h-5 text-[#0a192f]" />
                <span className="text-xs font-bold text-slate-700 truncate">
                  {receiptFile
                    ? receiptFile.name
                    : "Tap to attach Moniepoint receipt (JPG, PNG, PDF)"}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={uploading}
              className="w-full rounded-2xl brand-gradient text-white font-bold text-sm py-3 shadow-md hover:opacity-95 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-4 h-4" />
              {uploading ? "Uploading Receipt..." : "Submit Receipt for Verification"}
            </button>
          </form>

          {mySubmissions.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <p className="text-xs font-bold text-slate-600">
                Your Recent Submissions
              </p>
              {mySubmissions.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-xl bg-slate-50 px-3 py-2 text-xs flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 truncate">
                      ₦{sub.amount.toLocaleString("en-US")} • {sub.sender_name}
                    </p>
                    {sub.rejection_reason && (
                      <p className="text-red-600 text-[11px]">
                        Rejected: {sub.rejection_reason}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                      sub.status === "APPROVED"
                        ? "bg-emerald-100 text-emerald-700"
                        : sub.status === "REJECTED"
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {sub.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Public Class-Wide Paid / Debtor Ledger (Visible to Everyone) */}
      <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200/80 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#0a192f]">
              Official Class Dues Roster
            </h2>
            <p className="text-xs text-slate-500">
              Live status for all registered SLT Geology students ({stats.paidCount} Paid • {stats.debtorCount + stats.pendingCount} Unpaid/Debtor)
            </p>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap gap-1.5">
          {(["ALL", "PAID", "DEBTOR", "PENDING"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                filter === tab
                  ? "brand-gradient text-white shadow-xs"
                  : "bg-[#f7f6fa] text-slate-600 hover:bg-purple-50"
              }`}
            >
              {tab === "ALL"
                ? `All (${stats.totalStudents})`
                : tab === "PAID"
                ? `PAID (${stats.paidCount})`
                : tab === "DEBTOR"
                ? `DEBTOR (${stats.debtorCount})`
                : `PENDING (${stats.pendingCount})`}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student name or matric number..."
            className="w-full rounded-2xl bg-[#f4f6fa] border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#d4af37]"
          />
        </div>

        {/* Ledger Rows */}
        {loadingLedger ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            Loading official class list...
          </p>
        ) : filteredLedger.length === 0 ? (
          <div className="rounded-2xl bg-[#f4f6fa] p-6 text-center space-y-1.5">
            <ShieldAlert className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="text-sm font-bold text-[#0a192f]">
              {ledger.length === 0
                ? "Official class list has not been uploaded yet"
                : "No matching students found"}
            </p>
            <p className="text-xs text-slate-500">
              {ledger.length === 0
                ? "Once the Class Governor uploads the Excel, CSV, or PDF class list in the Governor Portal, every student appears here with PAID or DEBTOR status."
                : "Try a different name or matriculation number."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto pr-1">
            {filteredLedger.map((item, idx) => (
              <div
                key={item.id}
                className="py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex items-center gap-3">
                  <span className="w-7 h-7 rounded-full bg-[#f4f6fa] text-[11px] font-bold text-slate-500 flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0a192f] truncate">
                      {item.full_name}
                    </p>
                    <p className="text-xs font-mono text-slate-500">
                      {item.matric_number}
                    </p>
                  </div>
                </div>

                {/* Clear PAID (Green) or DEBTOR (Red) Status Badge */}
                {item.payment_status === "PAID" ? (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 px-3 py-1 text-[11px] font-extrabold tracking-wide">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    PAID
                  </span>
                ) : item.payment_status === "PENDING" ? (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 px-3 py-1 text-[11px] font-extrabold tracking-wide">
                    <Clock className="w-3.5 h-3.5" />
                    PENDING
                  </span>
                ) : (
                  <span className="shrink-0 inline-flex items-center rounded-full bg-red-100 text-red-700 border border-red-200 px-3 py-1 text-[11px] font-extrabold tracking-wide">
                    DEBTOR
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
