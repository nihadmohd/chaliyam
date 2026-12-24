import React from "react";
import { cn } from "@/lib/utils";

const TONE_MAP: Record<string, string> = {
  approved: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  pending_review: "bg-amber-50 text-amber-800 ring-amber-200",
  pending: "bg-amber-50 text-amber-800 ring-amber-200",
  rejected: "bg-rose-50 text-rose-800 ring-rose-200",
  suspended: "bg-slate-100 text-slate-700 ring-slate-300",
  verified: "bg-[#EBF2F3] text-[#0E5A68] ring-[#0E5A68]/20",
  featured: "bg-[#FDF2EC] text-[#C95B2B] ring-[#C95B2B]/25",
  info: "bg-sky-50 text-sky-800 ring-sky-200",
};

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  const tone = TONE_MAP[status] || "bg-slate-100 text-slate-700 ring-slate-200";
  const text =
    label ||
    status
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
        tone,
        className
      )}
    >
      {text}
    </span>
  );
}
