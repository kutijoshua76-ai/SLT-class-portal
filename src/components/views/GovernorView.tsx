"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Archive,
  CalendarDays,
  CheckCircle2,
  Clock,
  Database,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Plus,
  Save,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import {
  DEFAULT_WEEKLY_TIMETABLE,
  MASTER_GOVERNOR_EMAIL,
  type AdminPermissions,
  type AdminRecord,
  type AuditLogRecord,
  type ImportantNotice,
  type LectureAnnouncementRecord,
  type LectureCourseItem,
  type PaymentSubmissionRecord,
  type PortalConfig,
  type PublicLedgerStudent,
  type TimetableCell,
  type WeeklyTimetableData,
} from "@/lib/types";
import type { DashboardStats } from "@/lib/db/interface";

interface GovernorViewProps {
  admin: AdminRecord | null;
  config: PortalConfig;
  onAdminLogin: (admin: AdminRecord) => void;
  onLogout: () => void;
  onRefreshSummary: () => void;
}

type GovTab = "approvals" | "students" | "lectures" | "reports" | "settings";

export function GovernorView({
  admin,
  config,
  onAdminLogin,
  onLogout,
  onRefreshSummary,
}: GovernorViewProps) {
  // Auth gate state
  const [governorInitialized, setGovernorInitialized] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const savedEmail = localStorage.getItem("slt_geology_remembered_gov_email");
      if (savedEmail) setEmail(savedEmail);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Dashboard state
  const [tab, setTab] = useState<GovTab>("approvals");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Approvals state
  const [submissions, setSubmissions] = useState<PaymentSubmissionRecord[]>([]);
  const [subFilter, setSubFilter] = useState<"PENDING" | "ALL">("PENDING");
  const [previewReceipt, setPreviewReceipt] = useState<PaymentSubmissionRecord | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectingId, setRejectingId] = useState<string | null>(null);

  // Students state
  const [students, setStudents] = useState<PublicLedgerStudent[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    paidCount: 0,
    pendingCount: 0,
    debtorCount: 0,
  });
  const [studentSearch, setStudentSearch] = useState("");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<Array<{ matric_number: string; full_name: string }> | null>(null);
  const [importing, setImporting] = useState(false);
  const [manualMatric, setManualMatric] = useState("");
  const [manualName, setManualName] = useState("");
  const [editingStudent, setEditingStudent] = useState<PublicLedgerStudent | null>(null);

  // Lectures state
  const [lectures, setLectures] = useState<LectureAnnouncementRecord[]>([]);
  const [lecTitle, setLecTitle] = useState("");
  const [lecNotes, setLecNotes] = useState("");
  const [lecCourses, setLecCourses] = useState<LectureCourseItem[]>([
    { course_code: "", course_title: "", lecturer: "", venue: "", time: "" },
  ]);
  const [lecMode, setLecMode] = useState<"SCHEDULE_8PM" | "PUBLISH_NOW" | "DRAFT">("SCHEDULE_8PM");
  const [editingLectureId, setEditingLectureId] = useState<string | null>(null);

  // Editable Weekly Timetable & Important Notices state
  const [timetable, setTimetable] = useState<WeeklyTimetableData>(DEFAULT_WEEKLY_TIMETABLE);
  const [editingCell, setEditingCell] = useState<{
    dayIndex: number;
    slot: string;
    cell: TimetableCell;
  } | null>(null);
  const [savingTimetable, setSavingTimetable] = useState(false);
  const [notifyOnTableSave, setNotifyOnTableSave] = useState(true);
  const [tableBroadcastNote, setTableBroadcastNote] = useState("");
  const [notices, setNotices] = useState<ImportantNotice[]>([]);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [noticePriority, setNoticePriority] = useState<"GENERAL" | "URGENT">("GENERAL");
  const [postingNotice, setPostingNotice] = useState(false);

  // Settings, Assistants & Logs
  const [accountNameInput, setAccountNameInput] = useState(config.accountName);
  const [welcomeInput, setWelcomeInput] = useState(config.welcomeMessage);
  const [assistants, setAssistants] = useState<AdminRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [backendMode, setBackendMode] = useState<string>("local-sqlite");
  const [asstEmail, setAsstEmail] = useState("");
  const [asstName, setAsstName] = useState("");
  const [asstPassword, setAsstPassword] = useState("");
  const [asstPerms, setAsstPerms] = useState<AdminPermissions>({
    can_approve_payments: true,
    can_manage_lectures: true,
    can_manage_students: false,
    can_export_data: false,
  });

  useEffect(() => {
    setAccountNameInput(config.accountName);
    setWelcomeInput(config.welcomeMessage);
  }, [config]);

  useEffect(() => {
    if (!admin) {
      fetch("/api/auth/governor/status", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => setGovernorInitialized(Boolean(d.governorInitialized)))
        .catch(() => setGovernorInitialized(true));
    }
  }, [admin]);

  async function loadAllAdminData() {
    if (!admin) return;
    const [payRes, stuRes, lecRes, setRes, ttRes, notRes] = await Promise.all([
      fetch(`/api/governor/payments${subFilter === "PENDING" ? "?status=PENDING" : ""}`, {
        cache: "no-store",
      }),
      fetch("/api/governor/students", { cache: "no-store" }),
      fetch("/api/governor/lectures", { cache: "no-store" }),
      fetch("/api/governor/settings", { cache: "no-store" }),
      fetch("/api/governor/timetable", { cache: "no-store" }),
      fetch("/api/governor/notices", { cache: "no-store" }),
    ]);

    if (payRes.ok) {
      const d = await payRes.json();
      setSubmissions(d.submissions || []);
    }
    if (stuRes.ok) {
      const d = await stuRes.json();
      setStudents(d.students || []);
      if (d.stats) setStats(d.stats);
    }
    if (lecRes.ok) {
      const d = await lecRes.json();
      setLectures(d.lectures || []);
    }
    if (setRes.ok) {
      const d = await setRes.json();
      setAuditLogs(d.logs || []);
      if (d.backendMode) setBackendMode(d.backendMode);
    }
    if (ttRes.ok) {
      const d = await ttRes.json();
      if (d.timetable) setTimetable(d.timetable);
    }
    if (notRes.ok) {
      const d = await notRes.json();
      setNotices(d.notices || []);
    }
    if (admin.role === "GOVERNOR") {
      const asstRes = await fetch("/api/governor/assistants", { cache: "no-store" });
      if (asstRes.ok) {
        const d = await asstRes.json();
        setAssistants(d.assistants || []);
      }
    }
  }

  useEffect(() => {
    if (admin) {
      loadAllAdminData();
    }
  }, [admin?.id, subFilter]);

  function notify(type: "ok" | "err", text: string) {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 5000);
  }

  async function handleGovernorAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (governorInitialized === false) {
        if (password !== confirmPassword) {
          setAuthError("Passwords do not match.");
          return;
        }
        const res = await fetch("/api/auth/governor/setup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          setAuthError(data.error || "Setup failed");
          return;
        }
        onAdminLogin(data.admin);
        return;
      }

      const res = await fetch("/api/auth/governor/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Login failed");
        return;
      }
      try {
        if (rememberMe) {
          localStorage.setItem("slt_geology_remembered_gov_email", email.trim());
        } else {
          localStorage.removeItem("slt_geology_remembered_gov_email");
        }
      } catch {
        // ignore
      }
      onAdminLogin(data.admin);
    } catch {
      setAuthError("Network error. Please try again.");
    } finally {
      setAuthLoading(false);
    }
  }

  // Payment Approvals
  async function handleApprovePayment(submissionId: string) {
    const res = await fetch("/api/governor/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "approve", submissionId }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Failed to approve payment");
      return;
    }
    notify(
      "ok",
      `Approved ${data.student.full_name} (${data.student.matric_number}) — Green PAID Digital ID Card (${data.student.unique_id_code}) issued immediately!`
    );
    setPreviewReceipt(null);
    await loadAllAdminData();
    onRefreshSummary();
  }

  async function handleRejectPayment(submissionId: string) {
    const res = await fetch("/api/governor/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reject",
        submissionId,
        reason: rejectReason || "Receipt could not be verified",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Failed to reject payment");
      return;
    }
    notify("ok", "Payment submission disapproved and marked DEBTOR.");
    setRejectingId(null);
    setRejectReason("");
    setPreviewReceipt(null);
    await loadAllAdminData();
    onRefreshSummary();
  }

  // Class List Import & CRUD
  async function handleImportClassList(previewOnly: boolean) {
    if (!importFile) {
      notify("err", "Select an Excel (.xlsx/.xls), CSV, or PDF file first.");
      return;
    }
    setImporting(true);
    try {
      const formData = new FormData();
      formData.append("file", importFile);
      formData.append("previewOnly", String(previewOnly));

      const res = await fetch("/api/governor/students/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || "Import failed");
        return;
      }

      if (previewOnly) {
        setImportPreview(data.previewRows || []);
        notify(
          "ok",
          `Preview ready: ${data.detectedCount} students detected (${data.duplicatesInFile} in-file duplicates removed). Click Confirm Import to save.`
        );
      } else {
        setImportPreview(null);
        setImportFile(null);
        notify(
          "ok",
          `Imported ${data.insertedCount} new students! (${data.skippedDuplicates} duplicates skipped)`
        );
        await loadAllAdminData();
        onRefreshSummary();
      }
    } finally {
      setImporting(false);
    }
  }

  async function handleAddStudent(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/governor/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "add",
        matric_number: manualMatric,
        full_name: manualName,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Failed to add student");
      return;
    }
    setManualMatric("");
    setManualName("");
    notify("ok", `Added ${data.student.full_name} to the official class list.`);
    await loadAllAdminData();
    onRefreshSummary();
  }

  async function handleMarkPaidDirectly(studentId: string) {
    const res = await fetch("/api/governor/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_paid", studentId }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Failed");
      return;
    }
    notify(
      "ok",
      `${data.student.full_name} marked PAID — Digital ID Card (${data.student.unique_id_code}) generated!`
    );
    await loadAllAdminData();
    onRefreshSummary();
  }

  async function handleResetStudentPassword(studentId: string) {
    const res = await fetch("/api/governor/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset_password", studentId }),
    });
    if (!res.ok) {
      notify("err", "Failed to reset password");
      return;
    }
    notify("ok", "Student password cleared — they can now create a new password on next login.");
  }

  async function handleSaveStudentEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStudent) return;
    const res = await fetch("/api/governor/students", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingStudent.id,
        matric_number: editingStudent.matric_number,
        full_name: editingStudent.full_name,
        payment_status: editingStudent.payment_status,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Update failed");
      return;
    }
    setEditingStudent(null);
    notify("ok", "Student record updated.");
    await loadAllAdminData();
    onRefreshSummary();
  }

  async function handleDeleteStudent(id: string) {
    const res = await fetch(`/api/governor/students?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      notify("err", "Failed to delete student");
      return;
    }
    notify("ok", "Student removed from class list.");
    await loadAllAdminData();
    onRefreshSummary();
  }

  // Lecture Announcements
  async function handleSaveLecture(e: React.FormEvent) {
    e.preventDefault();
    if (editingLectureId) {
      const res = await fetch("/api/governor/lectures", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingLectureId,
          title: lecTitle,
          courses: lecCourses,
          notes: lecNotes,
          status:
            lecMode === "PUBLISH_NOW"
              ? "PUBLISHED"
              : lecMode === "DRAFT"
              ? "DRAFT"
              : "SCHEDULED",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || "Update failed");
        return;
      }
      setEditingLectureId(null);
      notify("ok", "Lecture announcement updated.");
    } else {
      const res = await fetch("/api/governor/lectures", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: lecTitle,
          courses: lecCourses,
          notes: lecNotes,
          mode: lecMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || "Failed to save lecture update");
        return;
      }
      notify(
        "ok",
        lecMode === "PUBLISH_NOW"
          ? "Lecture update published immediately!"
          : lecMode === "SCHEDULE_8PM"
          ? "Scheduled for automatic 8:00 PM WAT publication!"
          : "Saved as draft."
      );
    }
    setLecTitle("");
    setLecNotes("");
    setLecCourses([
      { course_code: "", course_title: "", lecturer: "", venue: "", time: "" },
    ]);
    await loadAllAdminData();
    onRefreshSummary();
  }

  async function handleLectureStatusChange(
    id: string,
    status: "PUBLISHED" | "ARCHIVED" | "SCHEDULED"
  ) {
    const res = await fetch("/api/governor/lectures", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      notify("ok", `Announcement marked ${status}.`);
      await loadAllAdminData();
      onRefreshSummary();
    }
  }

  async function handleRunSchedulerNow() {
    const res = await fetch("/api/cron/publish-lectures", { method: "POST" });
    const data = await res.json();
    if (res.ok) {
      notify(
        "ok",
        `Scheduler executed: ${data.publishedCount} scheduled update(s) published, ${data.archivedCount} previous update(s) archived.`
      );
      await loadAllAdminData();
      onRefreshSummary();
    }
  }

  // Weekly Timetable Editing & Publishing
  async function handleSaveTimetable(nextTable: WeeklyTimetableData, notifyAll: boolean) {
    setSavingTimetable(true);
    try {
      const res = await fetch("/api/governor/timetable", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timetable: nextTable,
          notifyUsers: notifyAll,
          notifyMessage: tableBroadcastNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || "Failed to save weekly timetable");
        return;
      }
      setTimetable(data.timetable);
      setTableBroadcastNote("");
      notify(
        "ok",
        notifyAll
          ? "Weekly Timetable saved & all portal users notified!"
          : "Weekly Timetable saved."
      );
      await loadAllAdminData();
      onRefreshSummary();
    } finally {
      setSavingTimetable(false);
    }
  }

  function handleApplyCellEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCell) return;
    const { dayIndex, slot, cell } = editingCell;
    const nowIso = new Date().toISOString();
    const updatedDays = timetable.days.map((d, idx) => {
      if (idx !== dayIndex) return d;
      const isEmpty = !cell.course_code.trim() && !cell.course_title.trim();
      return {
        ...d,
        slots: {
          ...d.slots,
          [slot]: isEmpty
            ? null
            : {
                course_code: cell.course_code.trim(),
                course_title: cell.course_title.trim(),
                lecturer: cell.lecturer.trim(),
                location: cell.location.trim(),
                updatedAt: nowIso,
              },
        },
      };
    });
    setTimetable({ ...timetable, days: updatedDays });
    setEditingCell(null);
    notify("ok", `Updated ${timetable.days[dayIndex].day} (${slot}) — click Save Table to publish & notify students.`);
  }

  function handleClearCell(dayIndex: number, slot: string) {
    const updatedDays = timetable.days.map((d, idx) =>
      idx === dayIndex ? { ...d, slots: { ...d.slots, [slot]: null } } : d
    );
    setTimetable({ ...timetable, days: updatedDays });
    setEditingCell(null);
  }

  function handleAddFridayRow() {
    if (timetable.days.some((d) => d.day === "FRIDAY")) return;
    const emptySlots: Record<string, TimetableCell | null> = {};
    for (const s of timetable.timeSlots) emptySlots[s] = null;
    setTimetable({
      ...timetable,
      days: [...timetable.days, { day: "FRIDAY", slots: emptySlots }],
    });
  }

  // Important Class Updates / Notices
  async function handlePostNotice(e: React.FormEvent) {
    e.preventDefault();
    setPostingNotice(true);
    try {
      const res = await fetch("/api/governor/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: noticeTitle,
          message: noticeMessage,
          priority: noticePriority,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || "Failed to publish notice");
        return;
      }
      setNoticeTitle("");
      setNoticeMessage("");
      setNoticePriority("GENERAL");
      notify("ok", "Important update published — all portal users notified immediately!");
      await loadAllAdminData();
      onRefreshSummary();
    } finally {
      setPostingNotice(false);
    }
  }

  // Settings & Assistants
  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/governor/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accountName: accountNameInput,
        welcomeMessage: welcomeInput,
      }),
    });
    if (!res.ok) {
      notify("err", "Failed to save settings (Master Governor only).");
      return;
    }
    notify("ok", "Portal bank & display settings updated live!");
    onRefreshSummary();
  }

  async function handleCreateAssistant(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/governor/assistants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: asstEmail,
        full_name: asstName,
        password: asstPassword,
        permissions: asstPerms,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error || "Failed to add assistant");
      return;
    }
    setAsstEmail("");
    setAsstName("");
    setAsstPassword("");
    notify("ok", `Restricted assistant ${data.assistant.email} created.`);
    await loadAllAdminData();
  }

  // LOGIN / INITIAL SETUP GATE
  if (!admin) {
    return (
      <div className="space-y-4">
        <div className="rounded-3xl brand-gradient text-white p-5 shadow-lg border border-purple-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white text-purple-700 flex items-center justify-center shrink-0">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-purple-200">
                Restricted Master Access
              </p>
              <h1 className="text-lg font-extrabold">Class Governor Portal</h1>
              <p className="text-xs text-slate-300">
                Authorized Class Governor credentials required
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleGovernorAuth}
          autoComplete="on"
          className="rounded-3xl bg-white p-5 shadow-sm border border-slate-200/80 space-y-4"
        >
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              {governorInitialized === false
                ? "First-Time Master Governor Setup"
                : "Governor Sign In"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {governorInitialized === false
                ? "Set your master Governor password to initialize the portal."
                : "Enter your authorized Governor email and password."}
            </p>
          </div>

          {authError && (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Governor Email
            </label>
            <input
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter authorized email"
              className="w-full rounded-2xl bg-[#f7f6fa] border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Password
            </label>
            <input
              type="password"
              name="password"
              autoComplete={governorInitialized === false ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password (min 6 chars)"
              className="w-full rounded-2xl bg-[#f7f6fa] border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
              required
            />
          </div>

          {governorInitialized === false && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Confirm Master Password
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full rounded-2xl bg-[#f7f6fa] border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400"
                required
              />
            </div>
          )}

          <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded accent-purple-600 cursor-pointer"
            />
            <span>Remember me on this device</span>
          </label>

          <button
            type="submit"
            disabled={authLoading}
            className="w-full rounded-2xl brand-gradient text-white font-bold text-sm py-3 shadow-md hover:opacity-95 transition cursor-pointer disabled:opacity-60"
          >
            {authLoading
              ? "Verifying..."
              : governorInitialized === false
              ? "Create Governor Password & Open Portal"
              : "Sign In to Governor Portal"}
          </button>
        </form>
      </div>
    );
  }

  const filteredStudents = students.filter((s) => {
    const q = studentSearch.trim().toLowerCase();
    return (
      !q ||
      s.full_name.toLowerCase().includes(q) ||
      s.matric_number.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-3xl brand-gradient text-white p-4 shadow-md border border-purple-200 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-purple-200">
            {admin.role === "GOVERNOR" ? "Master Class Governor" : "Assistant Admin"}
          </p>
          <h1 className="text-base font-extrabold truncate">{admin.email}</h1>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="shrink-0 rounded-full bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {/* Live Stats Bar */}
      <div className="grid grid-cols-4 gap-2">
        <div className="rounded-2xl bg-white p-3 border border-slate-200/80 text-center">
          <p className="text-lg font-extrabold text-slate-900">{stats.totalStudents}</p>
          <p className="text-[10px] font-bold text-slate-400 uppercase">Students</p>
        </div>
        <div className="rounded-2xl bg-emerald-50 p-3 border border-emerald-200 text-center">
          <p className="text-lg font-extrabold text-emerald-700">{stats.paidCount}</p>
          <p className="text-[10px] font-bold text-emerald-600 uppercase">Paid</p>
        </div>
        <div className="rounded-2xl bg-amber-50 p-3 border border-amber-200 text-center">
          <p className="text-lg font-extrabold text-amber-700">{stats.pendingCount}</p>
          <p className="text-[10px] font-bold text-amber-600 uppercase">Pending</p>
        </div>
        <div className="rounded-2xl bg-red-50 p-3 border border-red-200 text-center">
          <p className="text-lg font-extrabold text-red-700">{stats.debtorCount}</p>
          <p className="text-[10px] font-bold text-red-600 uppercase">Debtors</p>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-semibold border ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Sub-navigation Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ["approvals", "Approvals"],
            ["students", "Class List"],
            ["lectures", "Lectures"],
            ["reports", "IDs & Backup"],
            ["settings", "Settings"],
          ] as Array<[GovTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
              tab === key
                ? "brand-gradient text-white shadow-sm"
                : "bg-white text-slate-600 border border-slate-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: PAYMENT APPROVALS */}
      {tab === "approvals" && (
        <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-200/80 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">
              Payment Verification Queue
            </h2>
            <div className="flex gap-1">
              {(["PENDING", "ALL"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setSubFilter(f)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                    subFilter === f
                      ? "bg-purple-700 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {submissions.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">
              No {subFilter === "PENDING" ? "pending" : ""} payment receipts right now.
            </p>
          ) : (
            <div className="space-y-2.5">
              {submissions.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-2xl bg-[#f7f6fa] p-3.5 border border-slate-200 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">
                        {sub.student_name}
                      </p>
                      <p className="text-xs font-mono text-slate-500">
                        {sub.student_matric}
                      </p>
                      <p className="text-xs text-slate-600 mt-1">
                        Sender: <span className="font-bold">{sub.sender_name}</span> • ₦
                        {sub.amount.toLocaleString("en-US")}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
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

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewReceipt(sub)}
                      className="rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-900 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View Receipt
                    </button>

                    {sub.status === "PENDING" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleApprovePayment(sub.id)}
                          className="rounded-xl bg-emerald-600 text-white px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve &amp; Issue ID
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectingId(sub.id)}
                          className="rounded-xl bg-red-600 text-white px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-red-700"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Disapprove
                        </button>
                      </>
                    )}
                  </div>

                  {rejectingId === sub.id && (
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Reason (e.g., unclear screenshot / amount mismatch)"
                        className="flex-1 rounded-xl bg-white border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleRejectPayment(sub.id)}
                        className="rounded-xl bg-red-700 text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                      >
                        Confirm Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Receipt Preview Modal */}
          {previewReceipt && (
            <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
              <div className="bg-white rounded-3xl max-w-md w-full p-4 space-y-3 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {previewReceipt.student_name}
                    </h3>
                    <p className="text-xs font-mono text-slate-500">
                      {previewReceipt.student_matric}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewReceipt(null)}
                    className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                {previewReceipt.receipt_mime === "application/pdf" ? (
                  <iframe
                    src={`/api/payments/receipt/${previewReceipt.id}`}
                    className="w-full h-80 rounded-2xl border"
                    title="Receipt PDF"
                  />
                ) : (
                  <img
                    src={`/api/payments/receipt/${previewReceipt.id}`}
                    alt="Payment Receipt"
                    className="w-full rounded-2xl border border-slate-200 max-h-96 object-contain bg-slate-50"
                  />
                )}

                {previewReceipt.status === "PENDING" && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleApprovePayment(previewReceipt.id)}
                      className="rounded-2xl bg-emerald-600 text-white py-2.5 text-xs font-extrabold cursor-pointer"
                    >
                      Approve Payment
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectPayment(previewReceipt.id)}
                      className="rounded-2xl bg-red-600 text-white py-2.5 text-xs font-extrabold cursor-pointer"
                    >
                      Disapprove
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: OFFICIAL CLASS LIST UPLOAD & CRUD */}
      {tab === "students" && (
        <div className="space-y-4">
          {/* Excel / CSV / PDF Uploader */}
          <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-200/80 space-y-3">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-purple-600" />
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Upload Official Class List (Excel, CSV, PDF)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Automatically extracts names &amp; matric numbers, creates profiles, and skips duplicates.
                </p>
              </div>
            </div>

            <input
              type="file"
              accept=".xlsx,.xls,.csv,.pdf"
              onChange={(e) => {
                setImportFile(e.target.files?.[0] || null);
                setImportPreview(null);
              }}
              className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-purple-700 file:px-3.5 file:py-2 file:text-xs file:font-bold file:text-white cursor-pointer"
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!importFile || importing}
                onClick={() => handleImportClassList(true)}
                className="rounded-2xl bg-[#f7f6fa] border border-slate-200 py-2.5 text-xs font-bold text-slate-900 cursor-pointer disabled:opacity-50"
              >
                Preview Records
              </button>
              <button
                type="button"
                disabled={!importFile || importing}
                onClick={() => handleImportClassList(false)}
                className="rounded-2xl brand-gradient py-2.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {importing ? "Importing..." : "Import Now"}
              </button>
            </div>

            {importPreview && (
              <div className="rounded-2xl bg-[#f7f6fa] p-3 border border-slate-200 space-y-2">
                <p className="text-xs font-bold text-slate-900">
                  Preview ({importPreview.length} students found):
                </p>
                <div className="max-h-40 overflow-y-auto space-y-1 text-xs">
                  {importPreview.slice(0, 50).map((r, i) => (
                    <div key={i} className="flex justify-between gap-2">
                      <span className="font-semibold text-slate-800 truncate">
                        {r.full_name}
                      </span>
                      <span className="font-mono text-slate-500 shrink-0">
                        {r.matric_number}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Manual Add Student */}
          <form
            onSubmit={handleAddStudent}
            className="rounded-3xl bg-white p-4 shadow-xs border border-slate-200/80 space-y-3"
          >
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-purple-600" />
              Add Single Student
            </h3>
            <div className="grid sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Full Name (e.g., Adeyemi Johnson)"
                className="rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs"
                required
              />
              <input
                type="text"
                value={manualMatric}
                onChange={(e) => setManualMatric(e.target.value)}
                placeholder="Matric Number"
                className="rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs font-mono"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-purple-700 text-white py-2.5 text-xs font-bold cursor-pointer"
            >
              Add to Official Class List
            </button>
          </form>

          {/* Manage Student Records */}
          <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">
                Student Records ({students.length})
              </h3>
            </div>
            <input
              type="text"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Filter by name or matric..."
              className="w-full rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs"
            />

            {editingStudent && (
              <form
                onSubmit={handleSaveStudentEdit}
                className="rounded-2xl bg-purple-50 border border-purple-400 p-3 space-y-2"
              >
                <p className="text-xs font-extrabold text-slate-900">
                  Edit Student Record
                </p>
                <input
                  type="text"
                  value={editingStudent.full_name}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, full_name: e.target.value })
                  }
                  className="w-full rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={editingStudent.matric_number}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      matric_number: e.target.value,
                    })
                  }
                  className="w-full rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-mono"
                />
                <select
                  value={editingStudent.payment_status}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      payment_status: e.target.value as PublicLedgerStudent["payment_status"],
                    })
                  }
                  className="w-full rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold"
                >
                  <option value="DEBTOR">DEBTOR</option>
                  <option value="PENDING">PENDING</option>
                  <option value="PAID">PAID (Issues Digital ID)</option>
                </select>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-purple-700 text-white py-1.5 text-xs font-bold cursor-pointer"
                  >
                    Save Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingStudent(null)}
                    className="rounded-xl bg-white border px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {filteredStudents.map((s) => (
                <div
                  key={s.id}
                  className="py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 truncate">
                      {s.full_name}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">
                      {s.matric_number}{" "}
                      <span
                        className={`ml-1 font-sans font-bold ${
                          s.payment_status === "PAID"
                            ? "text-emerald-600"
                            : s.payment_status === "PENDING"
                            ? "text-amber-600"
                            : "text-red-600"
                        }`}
                      >
                        • {s.payment_status}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {s.payment_status !== "PAID" && (
                      <button
                        type="button"
                        title="Mark PAID & Issue ID Card"
                        onClick={() => handleMarkPaidDirectly(s.id)}
                        className="rounded-lg bg-emerald-600 text-white px-2 py-1 text-[10px] font-bold cursor-pointer"
                      >
                        Mark Paid
                      </button>
                    )}
                    <button
                      type="button"
                      title="Reset Student Password"
                      onClick={() => handleResetStudentPassword(s.id)}
                      className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Edit"
                      onClick={() => setEditingStudent(s)}
                      className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      onClick={() => handleDeleteStudent(s.id)}
                      className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: WEEKLY TIMETABLE EDITOR, IMPORTANT NOTICES & LECTURE BROADCASTS */}
      {tab === "lectures" && (
        <div className="space-y-4">
          {/* 1. Interactive Editable General Weekly Timetable */}
          <div className="rounded-3xl bg-white p-4 shadow-xs border border-purple-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-purple-600" />
                  Editable Weekly Timetable &amp; Lecture Locations
                </h2>
                <p className="text-[11px] text-slate-500">
                  Tap any cell below to add/edit its Lecture Location (Venue), Course, or Lecturer.
                </p>
              </div>
              {!timetable.days.some((d) => d.day === "FRIDAY") && (
                <button
                  type="button"
                  onClick={handleAddFridayRow}
                  className="rounded-full bg-purple-50 border border-purple-200 px-2.5 py-1 text-[10px] font-bold text-purple-800 cursor-pointer"
                >
                  + Add Friday
                </button>
              )}
            </div>

            <div className="overflow-x-auto rounded-2xl border border-purple-100">
              <table className="w-full min-w-[660px] border-collapse text-center">
                <thead>
                  <tr className="bg-[#1e1b4b] text-white text-[10px] font-extrabold">
                    <th className="py-2 px-2.5 text-left sticky left-0 bg-[#1e1b4b] z-10">
                      DAY
                    </th>
                    {timetable.timeSlots.map((slot) => (
                      <th key={slot} className="py-2 px-2 border-l border-white/10">
                        {slot}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-100 text-[10px]">
                  {timetable.days.map((dayRow, dayIndex) => (
                    <tr
                      key={dayRow.day}
                      className={dayIndex % 2 === 0 ? "bg-[#f5f3ff]/60" : "bg-white"}
                    >
                      <td className="py-2.5 px-2.5 text-left font-extrabold text-white bg-purple-700 sticky left-0 z-10 whitespace-nowrap">
                        {dayRow.day}
                      </td>
                      {timetable.timeSlots.map((slot) => {
                        const cell = dayRow.slots[slot];
                        return (
                          <td
                            key={slot}
                            className="p-1.5 border-l border-purple-100 align-top min-w-[105px]"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setEditingCell({
                                  dayIndex,
                                  slot,
                                  cell: cell
                                    ? { ...cell }
                                    : {
                                        course_code: "",
                                        course_title: "",
                                        lecturer: "",
                                        location: "",
                                      },
                                })
                              }
                              className="w-full h-full rounded-xl p-1.5 hover:bg-purple-100/70 transition text-center cursor-pointer"
                            >
                              {cell ? (
                                <div className="space-y-0.5">
                                  <p className="font-extrabold text-slate-900 leading-tight">
                                    {cell.course_code}
                                  </p>
                                  <p className="text-[9px] text-slate-600 leading-tight">
                                    {cell.course_title}
                                  </p>
                                  <span
                                    className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold mt-0.5 ${
                                      cell.location
                                        ? "bg-emerald-100 text-emerald-800"
                                        : "bg-amber-100 text-amber-800"
                                    }`}
                                  >
                                    <MapPin className="w-2.5 h-2.5" />
                                    {cell.location || "Add Venue"}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-slate-400 text-xs font-bold">
                                  + Add
                                </span>
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Inline Cell Editor Modal/Card */}
            {editingCell && (
              <form
                onSubmit={handleApplyCellEdit}
                className="rounded-2xl bg-purple-50 border border-purple-300 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-slate-900">
                    Edit {timetable.days[editingCell.dayIndex].day} • {editingCell.slot}
                  </p>
                  <button
                    type="button"
                    onClick={() => setEditingCell(null)}
                    className="text-[11px] font-bold text-slate-500 cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-emerald-800 mb-1">
                    Lecture Location / Hall (Where lecture will be held)
                  </label>
                  <input
                    type="text"
                    value={editingCell.cell.location}
                    onChange={(e) =>
                      setEditingCell({
                        ...editingCell,
                        cell: { ...editingCell.cell, location: e.target.value },
                      })
                    }
                    placeholder="e.g., SLT Lecture Hall 2 / Geology Lab / ETF Hall"
                    className="w-full rounded-xl bg-white border border-emerald-300 px-3 py-2 text-xs font-semibold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={editingCell.cell.course_code}
                    onChange={(e) =>
                      setEditingCell({
                        ...editingCell,
                        cell: { ...editingCell.cell, course_code: e.target.value },
                      })
                    }
                    placeholder="Course Code (e.g., GEY 325)"
                    className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={editingCell.cell.lecturer}
                    onChange={(e) =>
                      setEditingCell({
                        ...editingCell,
                        cell: { ...editingCell.cell, lecturer: e.target.value },
                      })
                    }
                    placeholder="Lecturer (e.g., Dr. Akinola)"
                    className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>

                <input
                  type="text"
                  value={editingCell.cell.course_title}
                  onChange={(e) =>
                    setEditingCell({
                      ...editingCell,
                      cell: { ...editingCell.cell, course_title: e.target.value },
                    })
                  }
                  placeholder="Course Title (e.g., Igneous Petrology)"
                  className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs"
                />

                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-xl brand-gradient text-white py-2 text-xs font-bold cursor-pointer"
                  >
                    Apply to Table
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleClearCell(editingCell.dayIndex, editingCell.slot)
                    }
                    className="rounded-xl bg-red-50 text-red-600 border border-red-200 px-3 py-2 text-xs font-bold cursor-pointer"
                  >
                    Clear Slot
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ["DAY_OR_UPDATED", "Day of Lecture + Updated"],
                    ["FULL_WEEK", "Show Full Week"],
                  ] as const
                ).map(([mode, label]) => {
                  const active = (timetable.visibilityMode || "DAY_OR_UPDATED") === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        setTimetable({ ...timetable, visibilityMode: mode })
                      }
                      className={`rounded-xl py-2 text-[11px] font-bold border cursor-pointer ${
                        active
                          ? "brand-gradient text-white border-purple-600"
                          : "bg-[#f7f6fa] text-slate-600 border-slate-200"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={tableBroadcastNote}
                onChange={(e) => setTableBroadcastNote(e.target.value)}
                placeholder="Optional notification summary (e.g., Added venues for Thursday lectures)"
                className="w-full rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs"
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyOnTableSave}
                  onChange={(e) => setNotifyOnTableSave(e.target.checked)}
                  className="w-4 h-4 rounded accent-purple-600"
                />
                <span>Notify all portal users immediately on save</span>
              </label>
              <button
                type="button"
                disabled={savingTimetable}
                onClick={() => handleSaveTimetable(timetable, notifyOnTableSave)}
                className="w-full rounded-2xl brand-gradient text-white py-3 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {savingTimetable
                  ? "Saving Timetable..."
                  : notifyOnTableSave
                  ? "Save Weekly Timetable & Notify All Users"
                  : "Save Weekly Timetable"}
              </button>
            </div>
          </div>

          {/* 2. Post Important General Class Update / Notice */}
          <form
            onSubmit={handlePostNotice}
            className="rounded-3xl bg-white p-4 shadow-xs border border-slate-200/80 space-y-3"
          >
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Megaphone className="w-4 h-4 text-purple-600" />
              Post Important Class Update / Notice
            </h2>
            <p className="text-[11px] text-slate-500">
              Immediately sends a live notification &amp; banner to all portal users.
            </p>

            <input
              type="text"
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              placeholder="Update Title (e.g., Practical Class Venue / Urgent Class Meeting)"
              className="w-full rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs"
              required
            />
            <textarea
              value={noticeMessage}
              onChange={(e) => setNoticeMessage(e.target.value)}
              placeholder="Write the full important update for the class..."
              rows={2}
              className="w-full rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs"
              required
            />

            <div className="grid grid-cols-2 gap-2">
              {(["GENERAL", "URGENT"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setNoticePriority(p)}
                  className={`rounded-xl py-2 text-xs font-bold border cursor-pointer ${
                    noticePriority === p
                      ? p === "URGENT"
                        ? "bg-red-600 text-white border-red-600"
                        : "brand-gradient text-white border-purple-600"
                      : "bg-[#f7f6fa] text-slate-600 border-slate-200"
                  }`}
                >
                  {p === "URGENT" ? "Urgent Notice" : "General Update"}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={postingNotice}
              className="w-full rounded-2xl brand-gradient text-white py-3 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              {postingNotice ? "Publishing..." : "Publish & Notify All Students Now"}
            </button>

            {notices.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <p className="text-xs font-bold text-slate-600">
                  Active Class Notices ({notices.length})
                </p>
                {notices.slice(0, 5).map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl bg-[#f7f6fa] px-3 py-2 flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {n.priority === "URGENT" ? "[URGENT] " : ""}
                        {n.title}
                      </p>
                      <p className="text-[11px] text-slate-500 line-clamp-1">
                        {n.message}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(
                          `/api/governor/notices?id=${encodeURIComponent(n.id)}`,
                          { method: "DELETE" }
                        );
                        await loadAllAdminData();
                        onRefreshSummary();
                      }}
                      className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </form>

          {/* 3. Multi-Course Daily 8:00 PM WAT Lecture Broadcasts */}
          <form
            onSubmit={handleSaveLecture}
            className="rounded-3xl bg-white p-4 shadow-xs border border-slate-200/80 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900">
                {editingLectureId ? "Edit Lecture Update" : "New Lecture Update"}
              </h2>
              <button
                type="button"
                onClick={handleRunSchedulerNow}
                className="rounded-full bg-purple-50 border border-purple-400 px-2.5 py-1 text-[10px] font-bold text-slate-900 cursor-pointer"
              >
                Run 8 PM Publisher Now
              </button>
            </div>

            <input
              type="text"
              value={lecTitle}
              onChange={(e) => setLecTitle(e.target.value)}
              placeholder="Announcement Title (e.g., Tuesday SLT Geology Lectures)"
              className="w-full rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs"
              required
            />

            <div className="space-y-2.5">
              {lecCourses.map((course, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-[#f7f6fa] p-3 border border-slate-200 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-slate-900">
                      Course #{idx + 1}
                    </span>
                    {lecCourses.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setLecCourses(lecCourses.filter((_, i) => i !== idx))
                        }
                        className="text-[11px] font-bold text-red-600 cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={course.course_code}
                      onChange={(e) => {
                        const copy = [...lecCourses];
                        copy[idx].course_code = e.target.value;
                        setLecCourses(copy);
                      }}
                      placeholder="Code (e.g., GEO 301)"
                      className="rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-xs"
                      required
                    />
                    <input
                      type="text"
                      value={course.time}
                      onChange={(e) => {
                        const copy = [...lecCourses];
                        copy[idx].time = e.target.value;
                        setLecCourses(copy);
                      }}
                      placeholder="Time (e.g., 8:00 AM - 10:00 AM)"
                      className="rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-xs"
                      required
                    />
                  </div>
                  <input
                    type="text"
                    value={course.course_title}
                    onChange={(e) => {
                      const copy = [...lecCourses];
                      copy[idx].course_title = e.target.value;
                      setLecCourses(copy);
                    }}
                    placeholder="Course Title"
                    className="w-full rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-xs"
                    required
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={course.lecturer}
                      onChange={(e) => {
                        const copy = [...lecCourses];
                        copy[idx].lecturer = e.target.value;
                        setLecCourses(copy);
                      }}
                      placeholder="Lecturer"
                      className="rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={course.venue}
                      onChange={(e) => {
                        const copy = [...lecCourses];
                        copy[idx].venue = e.target.value;
                        setLecCourses(copy);
                      }}
                      placeholder="Venue"
                      className="rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setLecCourses([
                    ...lecCourses,
                    { course_code: "", course_title: "", lecturer: "", venue: "", time: "" },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 hover:text-purple-600 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Another Course to This Update
              </button>
            </div>

            <textarea
              value={lecNotes}
              onChange={(e) => setLecNotes(e.target.value)}
              placeholder="Additional class notes (optional)"
              rows={2}
              className="w-full rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs"
            />

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["SCHEDULE_8PM", "Schedule 8 PM WAT"],
                  ["PUBLISH_NOW", "Publish Now"],
                  ["DRAFT", "Save Draft"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setLecMode(mode)}
                  className={`rounded-xl py-2 text-[11px] font-bold border cursor-pointer ${
                    lecMode === mode
                      ? "brand-gradient text-white border-purple-600"
                      : "bg-[#f7f6fa] text-slate-600 border-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="w-full rounded-2xl brand-gradient text-white py-3 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-purple-200" />
              {editingLectureId ? "Update Announcement" : "Save Lecture Announcement"}
            </button>
          </form>

          {/* Existing Announcements */}
          <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-200/80 space-y-2.5">
            <h3 className="text-sm font-extrabold text-slate-900">
              Manage Lecture Announcements ({lectures.length})
            </h3>
            {lectures.map((l) => (
              <div
                key={l.id}
                className="rounded-2xl bg-[#f7f6fa] p-3 border border-slate-200 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-slate-900">
                      {l.title}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {l.courses.length} course(s) • Status:{" "}
                      <span className="font-bold text-slate-900">{l.status}</span>
                    </p>
                  </div>
                  <div className="flex gap-1">
                    {l.status !== "PUBLISHED" && (
                      <button
                        type="button"
                        onClick={() => handleLectureStatusChange(l.id, "PUBLISHED")}
                        className="rounded-lg bg-emerald-600 text-white px-2 py-1 text-[10px] font-bold cursor-pointer"
                      >
                        Publish
                      </button>
                    )}
                    {l.status === "PUBLISHED" && (
                      <button
                        type="button"
                        onClick={() => handleLectureStatusChange(l.id, "ARCHIVED")}
                        className="rounded-lg bg-slate-600 text-white px-2 py-1 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Archive className="w-3 h-3" />
                        Archive
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLectureId(l.id);
                        setLecTitle(l.title);
                        setLecNotes(l.notes || "");
                        setLecCourses(l.courses);
                      }}
                      className="p-1.5 rounded-lg bg-white border text-slate-600 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/governor/lectures?id=${encodeURIComponent(l.id)}`, {
                          method: "DELETE",
                        });
                        await loadAllAdminData();
                        onRefreshSummary();
                      }}
                      className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: ID CARDS, REPORTS & BACKUPS */}
      {tab === "reports" && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-200/80 space-y-3">
            <h2 className="text-sm font-extrabold text-slate-900">
              Financial Statistics &amp; Database Backups
            </h2>
            <div className="rounded-2xl bg-[#f7f6fa] p-3.5 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Dues Per Student:</span>
                <span className="font-bold text-slate-900">
                  ₦{config.duesAmount.toLocaleString("en-US")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Verified Collected:</span>
                <span className="font-extrabold text-emerald-700">
                  ₦{(stats.paidCount * config.duesAmount).toLocaleString("en-US")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Outstanding (Debtors + Pending):</span>
                <span className="font-extrabold text-red-700">
                  ₦
                  {(
                    (stats.debtorCount + stats.pendingCount) *
                    config.duesAmount
                  ).toLocaleString("en-US")}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href="/api/governor/backup?format=csv"
                className="rounded-2xl bg-purple-700 text-white py-3 px-3 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4 text-purple-200" />
                Export CSV Report
              </a>
              <a
                href="/api/governor/backup?format=json"
                className="rounded-2xl bg-white border border-slate-200 text-slate-900 py-3 px-3 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Database className="w-4 h-4 text-emerald-600" />
                Full JSON Backup
              </a>
            </div>
          </div>

          <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-200/80 space-y-2.5">
            <h3 className="text-sm font-extrabold text-slate-900">
              Issued Digital ID Cards ({students.filter((s) => s.payment_status === "PAID").length})
            </h3>
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {students
                .filter((s) => s.payment_status === "PAID")
                .map((s) => (
                  <div
                    key={s.id}
                    className="py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{s.full_name}</p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {s.matric_number} • {s.unique_id_code}
                      </p>
                    </div>
                    {s.unique_id_code && (
                      <a
                        href={`/verify/${encodeURIComponent(s.unique_id_code)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold"
                      >
                        Verify QR
                      </a>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SETTINGS, ASSISTANTS & AUDIT LOGS */}
      {tab === "settings" && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <Settings className="w-4 h-4 text-purple-600" />
                Portal &amp; Bank Settings
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-mono font-bold text-slate-600">
                DB: {backendMode}
              </span>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Moniepoint Account Name (7062335627)
                </label>
                <input
                  type="text"
                  value={accountNameInput}
                  onChange={(e) => setAccountNameInput(e.target.value)}
                  className="w-full rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Homepage Welcome Message
                </label>
                <textarea
                  value={welcomeInput}
                  onChange={(e) => setWelcomeInput(e.target.value)}
                  rows={2}
                  className="w-full rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-purple-700 text-white py-2.5 text-xs font-bold cursor-pointer"
              >
                Save Portal Settings
              </button>
            </form>
          </div>

          {admin.role === "GOVERNOR" && (
            <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-200/80 space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-purple-600" />
                Restricted Assistant Administrators
              </h3>
              <form onSubmit={handleCreateAssistant} className="space-y-2">
                <input
                  type="text"
                  value={asstName}
                  onChange={(e) => setAsstName(e.target.value)}
                  placeholder="Assistant Full Name"
                  className="w-full rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs"
                  required
                />
                <input
                  type="email"
                  value={asstEmail}
                  onChange={(e) => setAsstEmail(e.target.value)}
                  placeholder="Assistant Email"
                  className="w-full rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs"
                  required
                />
                <input
                  type="password"
                  value={asstPassword}
                  onChange={(e) => setAsstPassword(e.target.value)}
                  placeholder="Temporary Password (min 6 chars)"
                  className="w-full rounded-xl bg-[#f7f6fa] border border-slate-200 px-3 py-2 text-xs"
                  required
                />
                <div className="grid grid-cols-2 gap-1.5 text-[11px] pt-1">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={asstPerms.can_approve_payments}
                      onChange={(e) =>
                        setAsstPerms({
                          ...asstPerms,
                          can_approve_payments: e.target.checked,
                        })
                      }
                    />
                    Approve Payments
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={asstPerms.can_manage_lectures}
                      onChange={(e) =>
                        setAsstPerms({
                          ...asstPerms,
                          can_manage_lectures: e.target.checked,
                        })
                      }
                    />
                    Manage Lectures
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={asstPerms.can_manage_students}
                      onChange={(e) =>
                        setAsstPerms({
                          ...asstPerms,
                          can_manage_students: e.target.checked,
                        })
                      }
                    />
                    Edit Class List
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={asstPerms.can_export_data}
                      onChange={(e) =>
                        setAsstPerms({
                          ...asstPerms,
                          can_export_data: e.target.checked,
                        })
                      }
                    />
                    Export Reports
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-purple-700 text-white py-2 text-xs font-bold cursor-pointer"
                >
                  Create Restricted Assistant
                </button>
              </form>

              {assistants.length > 0 && (
                <div className="divide-y divide-slate-100 pt-2">
                  {assistants.map((a) => (
                    <div
                      key={a.id}
                      className="py-2 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{a.full_name}</p>
                        <p className="text-[11px] text-slate-500">{a.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(
                            `/api/governor/assistants?id=${encodeURIComponent(a.id)}`,
                            { method: "DELETE" }
                          );
                          await loadAllAdminData();
                        }}
                        className="rounded-lg bg-red-50 text-red-600 px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Audit Logs */}
          <div className="rounded-3xl bg-white p-4 shadow-xs border border-slate-200/80 space-y-2">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Recent Security &amp; Activity Logs
            </h3>
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 text-[11px]">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2 flex justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{log.action}</p>
                    <p className="text-slate-500">{log.actor_label}</p>
                  </div>
                  <span className="text-slate-400 shrink-0 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(log.created_at).toLocaleTimeString("en-NG", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Africa/Lagos",
                    })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
