"use client";

import { useRef, useState } from "react";
import { AlertCircle, Camera, Sparkles, UserCheck, X } from "lucide-react";
import type { StudentRecord } from "@/lib/types";
import { StudentAvatar } from "./StudentAvatar";

interface PhotoOnboardingModalProps {
  student: StudentRecord;
  onUploaded: (updated: StudentRecord) => void;
  onUseDefaultAvatar: () => void;
}

export function PhotoOnboardingModal({
  student,
  onUploaded,
  onUseDefaultAvatar,
}: PhotoOnboardingModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("photo", file);
      const res = await fetch("/api/student/profile", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to upload photo.");
        return;
      }
      onUploaded(data.student);
    } catch {
      setError("Network error while uploading photo.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#0a192f]/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="max-w-sm w-full rounded-3xl bg-white shadow-2xl border border-purple-200 overflow-hidden">
        <div className="brand-gradient text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-white" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-white">
              Profile &amp; ID Card Setup
            </span>
          </div>
          <button
            type="button"
            onClick={onUseDefaultAvatar}
            title="Use Default Avatar"
            className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 text-center space-y-4">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-col items-center">
            <StudentAvatar student={student} size={92} className="shadow-md" />
            <h2 className="text-base font-extrabold text-[#0a192f] mt-3">
              Welcome, {student.full_name.split(" ")[0]}!
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Upload your photo so it appears on your{" "}
              <span className="font-bold text-[#0a192f]">
                Profile &amp; Official Digital ID Card
              </span>
              . If you don&apos;t upload one now, your personalized class avatar above will be used automatically.
            </p>
          </div>

          {error && (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 flex items-start gap-2 text-left">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="w-full rounded-2xl brand-gradient text-white font-extrabold text-sm py-3 shadow-md hover:opacity-95 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Camera className="w-4 h-4" />
              {uploading ? "Uploading Photo..." : "Upload My Photo"}
            </button>

            <button
              type="button"
              disabled={uploading}
              onClick={onUseDefaultAvatar}
              className="w-full rounded-2xl bg-[#f7f6fa] hover:bg-purple-50 text-slate-900 font-bold text-xs py-3 transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserCheck className="w-4 h-4 text-purple-600" />
              Continue with Default Avatar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
