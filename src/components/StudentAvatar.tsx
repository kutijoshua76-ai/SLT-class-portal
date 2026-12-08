"use client";

import { useState } from "react";
import type { StudentRecord } from "@/lib/types";
import { BrandCrest } from "./BrandCrest";

interface StudentAvatarProps {
  student: Pick<StudentRecord, "id" | "full_name" | "matric_number" | "avatar_path"> | null;
  size?: number;
  className?: string;
  cacheKey?: string;
}

const AVATAR_PALETTES = [
  { bg: "#F3E8FF", shirt: "#7E22CE", ring: "#A855F7" },
  { bg: "#EDE9FE", shirt: "#6D28D9", ring: "#8B5CF6" },
  { bg: "#E0E7FF", shirt: "#4338CA", ring: "#6366F1" },
  { bg: "#FAE8FF", shirt: "#9333EA", ring: "#C084FC" },
];

function hashSeed(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function StudentAvatar({
  student,
  size = 44,
  className = "",
  cacheKey,
}: StudentAvatarProps) {
  const [imgError, setImgError] = useState(false);

  if (!student) {
    return <BrandCrest size={size} />;
  }

  if (student.avatar_path && !imgError) {
    const src = `/api/student/avatar/${encodeURIComponent(student.id)}${
      cacheKey ? `?v=${encodeURIComponent(cacheKey)}` : ""
    }`;
    return (
      <img
        src={src}
        alt={student.full_name}
        width={size}
        height={size}
        onError={() => setImgError(true)}
        style={{ width: size, height: size }}
        className={`rounded-full object-cover border-2 border-[#c084fc]/60 bg-white shrink-0 ${className}`}
      />
    );
  }

  const palette =
    AVATAR_PALETTES[
      hashSeed(student.matric_number || student.full_name) % AVATAR_PALETTES.length
    ];

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative rounded-full overflow-hidden border-2 border-[#c084fc]/60 shrink-0 ${className}`}
      aria-label={`${student.full_name} Avatar`}
    >
      <svg
        viewBox="0 0 80 80"
        width={size}
        height={size}
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full block"
      >
        <rect width="80" height="80" fill={palette.bg} />
        {/* Shoulders */}
        <path
          d="M14 78C14 59 25 50 40 50C55 50 66 59 66 78Z"
          fill="#1F2937"
        />
        <path
          d="M33 51L40 59L47 51"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.65"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Neck & Head */}
        <rect x="35" y="41" width="10" height="10" rx="4" fill="#E6C29F" />
        <circle cx="40" cy="30.5" r="13.5" fill="#F2D3B3" />
        {/* Hair */}
        <path
          d="M26.5 28.5C27 19 34 15 40.5 15C47.5 15 53.5 20 53.5 28.5C51 24 46 22 40 22C34 22 29 24 26.5 28.5Z"
          fill="#1E1B4B"
        />
      </svg>
    </div>
  );
}
