"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Calculator,
  Camera,
  CheckCircle2,
  Crown,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  MoreVertical,
  Phone,
  Receipt,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type {
  LectureAnnouncementRecord,
  PaymentSubmissionRecord,
  PortalConfig,
  StudentRecord,
} from "@/lib/types";
import { BrandCrest } from "../BrandCrest";
import { DigitalIdCard } from "../DigitalIdCard";
import { StudentAuthCard } from "../StudentAuthCard";
import { StudentAvatar } from "../StudentAvatar";
import { computeCumulativeStats, type StudentCgpaData } from "@/lib/cgpa";
import type { PortalTab } from "./HomeView";

interface ProfileViewProps {
  config: PortalConfig;
  student: StudentRecord | null;
  lectures: LectureAnnouncementRecord[];
  onStudentLogin: (student: StudentRecord, isNewActivation?: boolean) => void;
  onLogout: () => void;
  onNavigate: (tab: PortalTab) => void;
}

export function ProfileView({
  config,
  student,
  lectures,
  onStudentLogin,
  onLogout,
  onNavigate,
}: ProfileViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const idCardSectionRef = useRef<HTMLDivElement>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const [photoErr, setPhotoErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);

  const [submissions, setSubmissions] = useState<PaymentSubmissionRecord[]>([]);
  const [cgpaData, setCgpaData] = useState<StudentCgpaData | null>(null);

  useEffect(() => {
    if (!student) {
      setSubmissions([]);
      setCgpaData(null);
      return;
    }
    fetch("/api/payments/my", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.submissions) setSubmissions(d.submissions);
      })
      .catch(() => undefined);

    try {
      const localRaw = localStorage.getItem(`slt_geology_cgpa_${student.id}`);
      if (localRaw) setCgpaData(JSON.parse(localRaw) as StudentCgpaData);
    } catch {
      // ignore
    }
    fetch("/api/student/cgpa", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.cgpaData) setCgpaData(d.cgpaData);
      })
      .catch(() => undefined);
  }, [student?.id, student?.payment_status]);

  if (!student) {
    return (
      <div className="space-y-4">
        <div className="rounded-3xl brand-gradient text-white p-5 shadow-md flex items-center gap-3.5">
          <BrandCrest size={48} />
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-purple-100">
              SLT Geology • EKSU
            </p>
            <h1 className="text-lg font-extrabold">Student Profile &amp; ID Card</h1>
            <p className="text-xs text-purple-100">
              Sign in with your Matric No. or first 3 letters of your name to upload your profile photo and access your Digital ID Card.
            </p>
          </div>
        </div>

        <StudentAuthCard onSuccess={onStudentLogin} />
      </div>
    );
  }

  const isPaid = student.payment_status === "PAID";

  const uniqueCourses = Array.from(
    new Map(
      lectures
        .flatMap((l) => l.courses)
        .map((c) => [c.course_code.trim().toUpperCase(), c])
    ).values()
  ).slice(0, 4);

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoErr(null);
    setPhotoMsg(null);
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("photo", file);
      const res = await fetch("/api/student/profile", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setPhotoErr(data.error || "Could not upload profile photo.");
        return;
      }
      if (data.student) onStudentLogin(data.student);
      setPhotoMsg("Profile photo updated! It now appears on your Profile and Digital ID Card.");
      setTimeout(() => setPhotoMsg(null), 4000);
    } catch {
      setPhotoErr("Network error uploading photo.");
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdMsg(null);
    setPhotoErr(null);
    setSavingPassword(true);
    try {
      const res = await fetch("/api/student/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPhotoErr(data.error || "Failed to update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setPwdMsg("Password updated successfully.");
    } catch {
      setPhotoErr("Network error updating password.");
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handlePhotoSelected}
        className="hidden"
      />

      {/* Exact Right Screen Top Header: "Profile" left + circular "..." button right */}
      <div className="flex items-center justify-between pt-1">
        <h1 className="text-xl font-extrabold text-slate-900">Profile</h1>
        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          title="Profile Settings"
          className="w-10 h-10 rounded-full bg-white shadow-xs border border-slate-100 flex items-center justify-center text-slate-700 hover:text-purple-700 transition cursor-pointer"
        >
          {showSettings ? <X className="w-4 h-4" /> : <MoreVertical className="w-4 h-4" />}
        </button>
      </div>

      {/* Feedback Alerts */}
      {photoMsg && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {photoMsg}
        </div>
      )}
      {photoErr && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{photoErr}</span>
        </div>
      )}

      {/* Profile Settings Drawer (toggled via "..." button) */}
      {showSettings && (
        <div className="rounded-3xl bg-white p-5 shadow-md border border-purple-200 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">
              Profile Settings
            </h2>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 rounded-full bg-red-50 text-red-600 px-3 py-1 text-xs font-bold hover:bg-red-100 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>

          <div className="rounded-2xl bg-[#f7f6fa] p-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-slate-900">Profile Photo</p>
              <p className="text-[11px] text-slate-500">
                Appears on Profile, Home &amp; Digital ID Card
              </p>
            </div>
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="shrink-0 rounded-xl brand-gradient text-white px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Camera className="w-3.5 h-3.5" />
              {uploadingPhoto ? "Uploading..." : student.avatar_path ? "Change" : "Upload"}
            </button>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-2.5 pt-1 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-purple-600" />
              Change Password
            </p>
            {pwdMsg && (
              <p className="text-xs font-semibold text-emerald-700">{pwdMsg}</p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs"
                required
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password"
                className="rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs"
                required
              />
            </div>
            <button
              type="submit"
              disabled={savingPassword}
              className="w-full rounded-xl bg-slate-900 text-white py-2 text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {savingPassword ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>
      )}

      {/* Exact Right Mockup Profile Arrangement */}
      <div className="space-y-4">
        {/* 1. Centered Circular Profile Photo with Clean Upload Icon */}
        <div className="flex justify-center pt-1">
          <div className="relative">
            <StudentAvatar
              student={student}
              size={92}
              cacheKey={student.updated_at}
              className="shadow-md"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              title="Upload Profile Photo"
              className="absolute bottom-0 right-0 w-8 h-8 rounded-full brand-gradient text-white border-2 border-white shadow-md flex items-center justify-center hover:scale-105 transition cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 2. Name + Department Left, Black Status Pill Right (Exact Alex Smith / Premium Row) */}
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-slate-900 truncate">
              {student.full_name}
            </h2>
            <p className="text-xs text-slate-500">
              SLT {config.option} • EKSU
            </p>
          </div>

          <span
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-xs ${
              isPaid
                ? "bg-[#111827] text-white"
                : student.payment_status === "PENDING"
                ? "bg-amber-100 text-amber-800"
                : "bg-red-100 text-red-700"
            }`}
          >
            {isPaid ? (
              <Crown className="w-3.5 h-3.5 text-emerald-400" />
            ) : null}
            {student.payment_status}
          </span>
        </div>

        {/* 3. 3-Column Summary Card (Exact Match to "3.85 GPA | 94 Credits | 6 Courses") */}
        <div className="grid grid-cols-3 gap-2 rounded-3xl bg-white p-4 shadow-xs border border-slate-100 text-center">
          <div>
            <p className="text-sm font-mono font-extrabold text-slate-900 truncate">
              {student.matric_number}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Matric No.</p>
          </div>
          <div className="border-x border-slate-100 px-1">
            <p
              className={`text-sm font-extrabold ${
                isPaid
                  ? "text-emerald-600"
                  : student.payment_status === "PENDING"
                  ? "text-amber-600"
                  : "text-red-600"
              }`}
            >
              {student.payment_status}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Dues Status</p>
          </div>
          <div>
            <p className="text-sm font-mono font-extrabold text-slate-900 truncate">
              {student.unique_id_code
                ? student.unique_id_code.replace("EKSU-SLT-GEO-", "")
                : "LOCKED"}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">ID Code</p>
          </div>
        </div>

        {/* 4. Purple Gradient Pill Banner (Exact Match to "AI Study Assistant | Go AI") */}
        <div className="rounded-3xl brand-gradient text-white p-3.5 shadow-[0_10px_24px_rgba(147,51,234,0.25)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold truncate">
                Official Digital ID Card
              </p>
              <p className="text-[11px] text-purple-100 truncate">
                {isPaid ? "Green PAID badge & QR ready" : "Pay ₦1,020 dues to unlock"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (isPaid) {
                idCardSectionRef.current?.scrollIntoView({ behavior: "smooth" });
              } else {
                onNavigate("dues");
              }
            }}
            className="shrink-0 rounded-full bg-white text-slate-900 px-4 py-1.5 text-xs font-extrabold shadow-xs hover:bg-purple-50 transition cursor-pointer"
          >
            {isPaid ? "View ID" : "Pay Dues"}
          </button>
        </div>
      </div>

      {/* 5. Academic & Dues Progress (Exact Match to "Academic Progress" Cards with Circular Right Badge) */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-extrabold text-slate-900">
            Academic Progress
          </h3>
          <button
            type="button"
            onClick={() => onNavigate("cgpa")}
            className="inline-flex items-center gap-1 rounded-full bg-[#efe7fd] hover:bg-purple-200 text-purple-800 px-3 py-1 text-[11px] font-extrabold cursor-pointer transition"
          >
            <Calculator className="w-3.5 h-3.5" />
            {cgpaData ? "CGPA Calculator" : "Calculate CGPA"}
          </button>
        </div>

        {cgpaData && (() => {
          const cgpaStats = computeCumulativeStats(cgpaData);
          return (
            <button
              type="button"
              onClick={() => onNavigate("cgpa")}
              className="w-full text-left rounded-2xl bg-white p-3.5 shadow-xs border border-purple-200 hover:border-purple-400 transition flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-[#efe7fd] text-purple-700 flex items-center justify-center shrink-0">
                  <Calculator className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900">
                    Saved CGPA • {cgpaStats.standing}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {cgpaStats.totalUnits} Total Units • {cgpaStats.totalCourses} Course(s) ({cgpaData.scale}.0 scale)
                  </p>
                </div>
              </div>
              <span className="w-10 h-10 rounded-full brand-gradient text-white flex items-center justify-center text-xs font-extrabold shrink-0">
                {cgpaStats.cgpa.toFixed(2)}
              </span>
            </button>
          );
        })()}

        <div className="rounded-2xl bg-white p-3.5 shadow-xs border border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#f7f6fa] text-purple-600 flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900">
                SLT Geology Class Dues
              </p>
              <p className="text-[11px] text-slate-500">
                ₦{config.duesAmount.toLocaleString("en-US")} • {submissions.length} submission(s)
              </p>
            </div>
          </div>
          <span
            className={`w-10 h-10 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
              isPaid
                ? "bg-emerald-600 text-white"
                : student.payment_status === "PENDING"
                ? "bg-amber-500 text-white"
                : "bg-red-600 text-white"
            }`}
          >
            {isPaid ? "PAID" : student.payment_status === "PENDING" ? "PEND" : "DUE"}
          </span>
        </div>

        {uniqueCourses.map((course) => (
          <div
            key={course.course_code}
            className="rounded-2xl bg-white p-3.5 shadow-xs border border-slate-100 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#f7f6fa] text-purple-600 flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900 truncate">
                  {course.course_title || course.course_code}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {course.lecturer || "Lecturer TBA"} • {course.venue || "Venue TBA"}
                </p>
              </div>
            </div>
            <span className="shrink-0 w-10 h-10 rounded-full bg-[#a855f7] text-white flex items-center justify-center text-[9px] font-extrabold text-center leading-tight px-1">
              {course.course_code.slice(0, 7)}
            </span>
          </div>
        ))}
      </div>

      {/* 6. Digital Student ID Card (Green PAID + QR Code + Photo) */}
      <div ref={idCardSectionRef}>
        <DigitalIdCard student={student} onGoToDues={() => onNavigate("dues")} />
      </div>

      {/* 7. Read-Only Official Record Details */}
      <div className="rounded-3xl bg-white p-5 shadow-xs border border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            Official Academic Record
          </h3>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400">
            <Lock className="w-3 h-3" />
            Read-Only
          </span>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between rounded-2xl bg-[#f7f6fa] px-3.5 py-2.5">
            <span className="text-slate-500">Full Name</span>
            <span className="font-bold text-slate-900">{student.full_name}</span>
          </div>
          <div className="flex items-center justify-between rounded-2xl bg-[#f7f6fa] px-3.5 py-2.5">
            <span className="text-slate-500">Matriculation Number</span>
            <span className="font-mono font-bold text-slate-900">
              {student.matric_number}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-2xl bg-[#f7f6fa] px-3.5 py-2.5">
            <span className="text-slate-500">Official Verification</span>
            <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
              <ShieldCheck className="w-3.5 h-3.5" />
              Class List Verified
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <a
            href={`tel:${config.governorPhone}`}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-slate-900 text-white py-2.5 text-xs font-bold"
          >
            <Phone className="w-3.5 h-3.5 text-purple-300" />
            {config.governorPhone}
          </a>
          <a
            href={config.governorWhatsapp}
            target="_blank"
            rel="noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-white py-2.5 text-xs font-bold"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp Governor
          </a>
        </div>
      </div>
    </div>
  );
}
