"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CreditCard,
  Home,
  Shield,
  Sparkles,
  UserCircle2,
} from "lucide-react";
import {
  DEFAULT_PORTAL_CONFIG,
  type AdminRecord,
  type LectureAnnouncementRecord,
  type PortalConfig,
  type StudentRecord,
} from "@/lib/types";
import type { DashboardStats } from "@/lib/db/interface";
import { HomeView, type PortalTab } from "./views/HomeView";
import { TimetableView } from "./views/TimetableView";
import { ClassDuesView } from "./views/ClassDuesView";
import { ProfileView } from "./views/ProfileView";
import { PhotoOnboardingModal } from "./PhotoOnboardingModal";

interface PortalAppProps {
  initialConfig: PortalConfig;
  initialStats: DashboardStats;
  initialStudent: StudentRecord | null;
  initialAdmin: AdminRecord | null;
  initialLectures: LectureAnnouncementRecord[];
}

export function PortalApp({
  initialConfig,
  initialStats,
  initialStudent,
  initialAdmin,
  initialLectures,
}: PortalAppProps) {
  const [activeTab, setActiveTab] = useState<PortalTab>("home");
  const [config, setConfig] = useState<PortalConfig>(initialConfig || DEFAULT_PORTAL_CONFIG);
  const [stats, setStats] = useState<DashboardStats>(initialStats);
  const [student, setStudent] = useState<StudentRecord | null>(initialStudent);
  const [admin, setAdmin] = useState<AdminRecord | null>(initialAdmin);
  const [lectures, setLectures] = useState<LectureAnnouncementRecord[]>(initialLectures);
  const [showPhotoPrompt, setShowPhotoPrompt] = useState(false);

  const refreshSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/portal/summary", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.config) setConfig(data.config);
      if (data.stats) setStats(data.stats);
      if (data.lectures) setLectures(data.lectures);
      setStudent(data.student ?? null);
      setAdmin(data.admin ?? null);
    } catch {
      // ignore transient refresh failure
    }
  }, []);

  const handleStudentLogin = useCallback(
    (loggedIn: StudentRecord, isNewActivation = false) => {
      setStudent(loggedIn);
      if (!loggedIn.avatar_path) {
        if (isNewActivation) {
          setShowPhotoPrompt(true);
        } else {
          try {
            const skipped = localStorage.getItem(
              `slt_avatar_prompt_skipped_${loggedIn.id}`
            );
            if (!skipped) setShowPhotoPrompt(true);
          } catch {
            setShowPhotoPrompt(true);
          }
        }
      }
      fetch("/api/portal/summary", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data) return;
          if (data.config) setConfig(data.config);
          if (data.stats) setStats(data.stats);
          if (data.lectures) setLectures(data.lectures);
        })
        .catch(() => undefined);
    },
    []
  );

  // Poll gently while student has PENDING dues so ID Card unlocks automatically after Governor approval
  useEffect(() => {
    if (student?.payment_status !== "PENDING") return;
    const timer = setInterval(refreshSummary, 8000);
    return () => clearInterval(timer);
  }, [student?.payment_status, refreshSummary]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setStudent(null);
    setAdmin(null);
    await refreshSummary();
  }

  return (
    <div className="min-h-screen bg-[#f7f6fa] pb-28 sm:pb-32">
      {/* Visible ONLY when Governor / Admin is already authenticated */}
      {admin && (
        <div className="bg-[#1e1b4b] text-white border-b border-purple-400/30">
          <div className="max-w-xl mx-auto px-4 py-2 flex items-center justify-between text-xs">
            <span className="font-bold text-purple-200 inline-flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#c084fc]" />
              Signed in as {admin.role === "GOVERNOR" ? "Class Governor" : "Assistant"}
            </span>
            <Link
              href="/governor"
              className="rounded-full brand-gradient text-white px-3 py-1 text-[11px] font-extrabold shadow-xs hover:opacity-95 transition"
            >
              Open Governor Portal →
            </Link>
          </div>
        </div>
      )}

      {/* Desktop Top Strip (Public) */}
      <div className="hidden md:block bg-white border-b border-purple-100">
        <div className="max-w-3xl mx-auto px-5 py-2 flex items-center justify-between text-[11px]">
          <span className="font-bold tracking-wider text-purple-700">
            EKITI STATE UNIVERSITY (EKSU) • SLT GEOLOGY
          </span>
          <span className="text-slate-500">
            Class Dues: ₦{config.duesAmount.toLocaleString("en-US")} ({config.bankName}: {config.accountNumber} • {config.accountName})
          </span>
        </div>
      </div>

      {/* Main Responsive App Container */}
      <main className="max-w-xl mx-auto px-4 pt-4">
        {activeTab === "home" && (
          <HomeView
            config={config}
            stats={stats}
            student={student}
            lectures={lectures}
            onNavigate={setActiveTab}
            onStudentLogin={handleStudentLogin}
          />
        )}

        {activeTab === "timetable" && (
          <TimetableView
            lectures={lectures}
            student={student}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "dues" && (
          <ClassDuesView
            config={config}
            student={student}
            onStudentLogin={handleStudentLogin}
            onRefreshSummary={refreshSummary}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "profile" && (
          <ProfileView
            config={config}
            student={student}
            lectures={lectures}
            onStudentLogin={handleStudentLogin}
            onLogout={handleLogout}
            onNavigate={setActiveTab}
          />
        )}
      </main>

      {/* Immediate Post-Login Photo / Default Avatar Prompt */}
      {student && showPhotoPrompt && !student.avatar_path && (
        <PhotoOnboardingModal
          student={student}
          onUploaded={(updated) => {
            setStudent(updated);
            setShowPhotoPrompt(false);
            refreshSummary();
          }}
          onUseDefaultAvatar={() => {
            try {
              localStorage.setItem(`slt_avatar_prompt_skipped_${student.id}`, "1");
            } catch {
              // ignore
            }
            setShowPhotoPrompt(false);
          }}
        />
      )}

      {/* Exact Reference UI Floating 4 + 1 Pill Bottom Navigation Bar */}
      <nav
        aria-label="Portal Navigation"
        className="fixed bottom-4 left-0 right-0 z-40 px-4 pointer-events-none"
      >
        <div className="max-w-md mx-auto flex items-center justify-between gap-3 pointer-events-auto">
          <div className="flex-1 frosted-pill rounded-full px-2.5 py-1.5 border border-purple-200/60 flex items-center justify-between">
            {(
              [
                { id: "home", label: "Home", Icon: Home },
                { id: "timetable", label: "Lecture Updates", Icon: CalendarDays },
                { id: "dues", label: "Class Dues", Icon: CreditCard },
                { id: "profile", label: "Profile", Icon: UserCircle2 },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  title={label}
                  aria-label={label}
                  className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                    active
                      ? "brand-gradient text-white shadow-md scale-105"
                      : "text-slate-700 hover:text-purple-700"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </button>
              );
            })}
          </div>

          {/* Detached Right Circular Floating Button (Exact Mockup Sparkle FAB -> ID Card / Quick Action) */}
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            title="Profile & Digital ID Card"
            aria-label="Digital ID Card"
            className="w-13 h-13 rounded-full brand-gradient text-white flex items-center justify-center shadow-[0_10px_25px_rgba(147,51,234,0.38)] hover:scale-105 transition cursor-pointer shrink-0"
          >
            <Sparkles className="w-5 h-5" />
          </button>
        </div>
      </nav>
    </div>
  );
}
