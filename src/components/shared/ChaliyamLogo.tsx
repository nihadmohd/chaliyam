import React, { useId } from "react";
import { cn } from "@/lib/utils";

export function ChaliyamMark({ className = "h-9 w-9" }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const bgId = `chlBg-${uid}`;
  const sunId = `chlSun-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0E5A68" />
          <stop offset="55%" stopColor="#083A44" />
          <stop offset="100%" stopColor="#052229" />
        </linearGradient>
        <linearGradient id={sunId} x1="30" y1="22" x2="41" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F2A679" />
          <stop offset="100%" stopColor="#C95B2B" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="15"
        stroke="#FFFFFF"
        strokeOpacity="0.16"
        strokeWidth="1.2"
      />
      <path
        d="M41.5 19A14.5 14.5 0 1 0 41.5 39"
        stroke="#FFFFFF"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <circle cx="35.5" cy="28.5" r="6.8" fill={`url(#${sunId})`} />
      <circle cx="35.5" cy="28.5" r="2.2" fill="#FFF7F0" fillOpacity="0.95" />
      <path
        d="M12 45.5Q22 41.5 32 45.5T52 45.5"
        stroke="#7FD1C8"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M16 51.5Q24 48.2 32 51.5T48 51.5"
        stroke="#F7F5F0"
        strokeOpacity="0.9"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
