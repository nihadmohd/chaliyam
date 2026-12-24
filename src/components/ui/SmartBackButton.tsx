"use client";

import React from "react";
import { ArrowLeft } from "lucide-react";
import { useSmartNavigation } from "@/components/providers/HistoryProvider";
import { cn } from "@/lib/utils";

export function SmartBackButton({
  fallbackHref = "/",
  label = "Back",
  compact = false,
  className,
}: {
  fallbackHref?: string;
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  const { goBack, canGoBack } = useSmartNavigation();
  if (!canGoBack) return null;

  return (
    <button
      type="button"
      onClick={() => goBack(fallbackHref)}
      aria-label="Go back to previous page"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl border border-[#DFDBD2] bg-white font-medium text-[#112329] shadow-2xs transition hover:border-[#0E5A68]/40 hover:bg-[#EBF2F3] hover:text-[#0E5A68]",
        compact ? "px-2.5 py-1.5 text-xs" : "px-3.5 py-2 text-sm",
        className
      )}
    >
      <ArrowLeft className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
      <span>{label}</span>
    </button>
  );
}
