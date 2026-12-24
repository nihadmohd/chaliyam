"use client";

import React from "react";
import { CategoryIcon } from "@/lib/icons";
import { ChaliyamMark } from "@/components/shared/ChaliyamLogo";
import { useAppStore } from "@/store/useAppStore";
import { cn } from "@/lib/utils";

export function BrandLogoBadge({
  size = "sm",
}: {
  size?: "sm" | "md";
}) {
  const { siteSlots, authLoaded } = useAppStore();
  const logoSlot = siteSlots?.brand_logo;

  const boxClass = size === "md" ? "h-11 w-11" : "h-9 w-9";
  const iconClass = size === "md" ? "h-5 w-5" : "h-4.5 w-4.5";

  if (logoSlot?.imageUrl) {
    return (
      <div
        className={cn(
          "flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DFDBD2]/60 bg-white shadow-sm",
          boxClass
        )}
      >
        <img
          src={logoSlot.imageUrl}
          alt={logoSlot.altText || "Chaliyam"}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const iconName = authLoaded ? logoSlot?.iconName : "ChaliyamMark";

  if (iconName === "ChaliyamMark") {
    return <ChaliyamMark className={cn(boxClass, "drop-shadow-xs")} />;
  }

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0E5A68] to-[#083A44] text-white shadow-sm",
        boxClass
      )}
    >
      {iconName ? (
        <CategoryIcon iconName={iconName} className={iconClass} />
      ) : (
        <span className="font-display text-base font-bold">C</span>
      )}
    </div>
  );
}
