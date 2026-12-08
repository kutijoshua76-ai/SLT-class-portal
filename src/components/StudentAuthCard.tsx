"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Search,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import type { PaymentStatus, StudentRecord } from "@/lib/types";

interface LookupCandidate {
  id: string;
  matric_number: string;
  full_name: string;
  is_activated: boolean;
  payment_status: PaymentStatus;
}

interface RememberedStudent {
  id: string;
  matric_number: string;
  full_name: string;
}

const REMEMBERED_STUDENTS_KEY = "slt_geology_remembered_students";

interface StudentAuthCardProps {
  onSuccess: (student: StudentRecord, isNewActivation?: boolean) => void;
  title?: string;
  subtitle?: string;
}

export function StudentAuthCard({
  onSuccess,
  title = "Student Sign In / Activation",
  subtitle = "Search with your Matric / Reg Number (e.g. 240910004) or the first 3 letters of your name. No email required.",
}: StudentAuthCardProps) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [candidates, setCandidates] = useState<LookupCandidate[]>([]);
  const [selected, setSelected] = useState<LookupCandidate | null>(null);
  const [confirmedName, setConfirmedName] = useState(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [rememberedList, setRememberedList] = useState<RememberedStudent[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(REMEMBERED_STUDENTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as RememberedStudent[];
        if (Array.isArray(parsed)) setRememberedList(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  function saveRemembered(student: StudentRecord) {
    try {
      const next: RememberedStudent[] = [
        {
          id: student.id,
          matric_number: student.matric_number,
          full_name: student.full_name,
        },
        ...rememberedList.filter((r) => r.id !== student.id),
      ].slice(0, 3);
      localStorage.setItem(REMEMBERED_STUDENTS_KEY, JSON.stringify(next));
      setRememberedList(next);
    } catch {
      // ignore
    }
  }

  function removeRemembered(id: string) {
    try {
      const next = rememberedList.filter((r) => r.id !== id);
      localStorage.setItem(REMEMBERED_STUDENTS_KEY, JSON.stringify(next));
      setRememberedList(next);
    } catch {
      // ignore
    }
  }

  function handleQuickSelectRemembered(saved: RememberedStudent) {
    setError(null);
    setSelected({
      id: saved.id,
      matric_number: saved.matric_number,
      full_name: saved.full_name,
      is_activated: true,
      payment_status: "DEBTOR",
    });
    setConfirmedName(true);
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSearching(true);
    try {
      const res = await fetch("/api/auth/student/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Lookup failed");
        setCandidates([]);
        return;
      }
      if (!data.matches || data.matches.length === 0) {
        setError(
          data.message ||
            "No matching student found on the official SLT Geology class list."
        );
        setCandidates([]);
        return;
      }
      setCandidates(data.matches);
      if (data.matches.length === 1) {
        setSelected(data.matches[0]);
        setConfirmedName(false);
      } else {
        setSelected(null);
        setConfirmedName(false);
      }
    } catch {
      setError("Network error while looking up your name.");
    } finally {
      setSearching(false);
    }
  }

  async function handleConfirmPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setError(null);

    const action = selected.is_activated ? "login" : "activate";
    if (action === "activate") {
      if (password.length < 4) {
        setError("Create a password with at least 4 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match. Please re-enter carefully.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/student/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selected.id,
          action,
          password,
          rememberMe,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed");
        return;
      }

      if (rememberMe && data.student) {
        saveRemembered(data.student);
      } else {
        removeRemembered(selected.id);
      }

      onSuccess(data.student, action === "activate");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetLookup() {
    setSelected(null);
    setConfirmedName(false);
    setPassword("");
    setConfirmPassword("");
    setError(null);
  }

  return (
      <div className="rounded-3xl bg-white p-5 shadow-sm border border-slate-100 space-y-4">
      <div>
        <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Remembered Quick-Sign-In Pop-up */}
      {!selected && rememberedList.length > 0 && (
        <div className="rounded-2xl bg-[#efe7fd]/60 border border-purple-200 p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-purple-900">
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
            <span>Saved Login — Tap to Sign In Fast</span>
          </div>
          <div className="space-y-2">
            {rememberedList.map((saved) => (
              <div
                key={saved.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-white border border-purple-100 px-3 py-2 shadow-2xs"
              >
                <button
                  type="button"
                  onClick={() => handleQuickSelectRemembered(saved)}
                  className="flex-1 text-left cursor-pointer min-w-0"
                >
                  <p className="text-xs font-extrabold text-slate-900 truncate">
                    {saved.full_name}
                  </p>
                  <p className="text-[11px] font-mono text-purple-700">
                    {saved.matric_number}
                  </p>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleQuickSelectRemembered(saved)}
                    className="rounded-lg brand-gradient text-white px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                  >
                    Continue
                  </button>
                  <button
                    type="button"
                    onClick={() => removeRemembered(saved.id)}
                    title="Forget saved login"
                    className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step 1: Search by Matric or first 3 letters */}
      {!selected && (
        <form onSubmit={handleLookup} className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Matric / Reg No. (e.g. 240910004) or first 3 letters of name..."
              className="w-full rounded-2xl bg-[#f4f6fa] border border-slate-200 pl-10 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#d4af37]"
              required
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="w-full rounded-2xl brand-gradient text-white font-bold text-sm py-3 shadow-md hover:opacity-95 transition cursor-pointer disabled:opacity-60"
          >
            {searching ? "Checking Official Class List..." : "Find My Name"}
          </button>

          {candidates.length > 1 && (
            <div className="space-y-2 pt-2">
              <p className="text-xs font-bold text-slate-600">
                Select your name from the official class list:
              </p>
              <div className="max-h-56 overflow-y-auto space-y-2">
                {candidates.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelected(c);
                      setConfirmedName(false);
                      setError(null);
                    }}
                    className="w-full text-left rounded-2xl border border-slate-200 hover:border-[#d4af37] bg-slate-50/70 hover:bg-[#fbf5df]/50 px-4 py-3 transition flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#0a192f]">
                        {c.full_name}
                      </p>
                      <p className="text-xs font-mono text-slate-500">
                        {c.matric_number}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${
                        c.payment_status === "PAID"
                          ? "bg-emerald-100 text-emerald-700"
                          : c.payment_status === "PENDING"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {c.payment_status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      )}

      {/* Step 2: Confirm Full Name */}
      {selected && !confirmedName && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#f4f6fa] border border-[#d4af37]/50 p-4 text-center space-y-1">
            <UserCheck className="w-8 h-8 text-[#0a192f] mx-auto mb-1" />
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Is this your full name?
            </p>
            <p className="text-lg font-extrabold text-[#0a192f]">
              {selected.full_name}
            </p>
            <p className="text-xs font-mono font-bold text-[#b89220]">
              {selected.matric_number}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={resetLookup}
              className="rounded-2xl border border-slate-200 bg-white text-slate-700 font-bold text-xs py-3 hover:bg-slate-50 transition cursor-pointer"
            >
              No, Search Again
            </button>
            <button
              type="button"
              onClick={() => setConfirmedName(true)}
              className="rounded-2xl brand-gradient text-white font-bold text-xs py-3 shadow-md hover:opacity-95 transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Yes, That&apos;s Me
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Create Password (First Time) or Enter Password (Returning) */}
      {selected && confirmedName && (
        <form onSubmit={handleConfirmPassword} autoComplete="on" className="space-y-3">
          {/* Hidden username field tied to Matric Number so browser Password Manager pops up saved password */}
          <input
            type="text"
            name="username"
            autoComplete="username"
            value={selected.matric_number}
            readOnly
            className="sr-only"
            tabIndex={-1}
          />

          <button
            type="button"
            onClick={resetLookup}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#0a192f] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Change student
          </button>

          <div className="rounded-2xl brand-gradient text-white px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-xs text-purple-100 font-bold">
                {selected.is_activated ? "Welcome Back" : "First-Time Setup"}
              </p>
              <p className="text-sm font-extrabold">{selected.full_name}</p>
              <p className="text-[11px] font-mono text-purple-100">
                {selected.matric_number}
              </p>
            </div>
            <KeyRound className="w-5 h-5 text-white" />
          </div>

          {!selected.is_activated && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900 font-medium">
              Create a password you won&apos;t forget. Check &ldquo;Remember me&rdquo; below so your browser saves your login for next time.
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {selected.is_activated ? "Your Password" : "Create Password"}
            </label>
            <input
              type="password"
              name="password"
              autoComplete={selected.is_activated ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                selected.is_activated
                  ? "Enter your password"
                  : "Create a memorable password (min 4 chars)"
              }
              className="w-full rounded-2xl bg-[#f4f6fa] border border-slate-200 px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#d4af37]"
              required
            />
          </div>

          {!selected.is_activated && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Confirm Password
              </label>
              <input
                type="password"
                name="confirm-password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className="w-full rounded-2xl bg-[#f4f6fa] border border-slate-200 px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#d4af37]"
                required
              />
            </div>
          )}

          <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer select-none pt-0.5">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded accent-[#0a192f] cursor-pointer"
            />
            <span>Remember me on this device (stay signed in &amp; save login)</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl brand-gradient text-white font-bold text-sm py-3 shadow-md hover:opacity-95 transition cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? "Signing In..."
              : selected.is_activated
              ? "Sign In to Portal"
              : "Save Password & Enter Portal"}
          </button>
        </form>
      )}
    </div>
  );
}
