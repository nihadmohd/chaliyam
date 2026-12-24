"use client";

import React, { useState } from "react";
import { ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import { CategoryIcon } from "@/lib/icons";
import { cn } from "@/lib/utils";

interface MediaCardGalleryProps {
  images: string[];
  alt: string;
  heightClass?: string;
  fallbackIconName?: string | null;
  fallbackIconImageUrl?: string | null;
  fallbackLabel?: string;
  darkGradientOverlay?: boolean;
  children?: React.ReactNode;
}

export function MediaCardGallery({
  images,
  alt,
  heightClass = "h-48",
  fallbackIconName,
  fallbackIconImageUrl,
  fallbackLabel = "No photo attached",
  darkGradientOverlay = false,
  children,
}: MediaCardGalleryProps) {
  const validImages = images.filter(Boolean);
  const [index, setIndex] = useState(0);
  const safeIndex = validImages.length > 0 ? index % validImages.length : 0;
  const activeSrc = validImages[safeIndex];

  return (
    <div className={cn("relative overflow-hidden bg-[#E7E2D8]", heightClass)}>
      {activeSrc ? (
        <img
          src={activeSrc}
          alt={alt}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0E5A68]/15 via-[#EAE6DC] to-[#C95B2B]/15 text-[#4E626A]">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/85 text-[#0E5A68] shadow-xs">
            {fallbackIconName || fallbackIconImageUrl ? (
              <CategoryIcon
                iconName={fallbackIconName}
                iconImageUrl={fallbackIconImageUrl}
                className="h-6 w-6"
              />
            ) : (
              <ImageOff className="h-5 w-5" />
            )}
          </div>
          <span className="text-[11px] font-medium text-[#4E626A]">{fallbackLabel}</span>
        </div>
      )}

      {darkGradientOverlay && activeSrc && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#082A33]/85 via-[#082A33]/20 to-transparent" />
      )}
      {darkGradientOverlay && !activeSrc && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#082A33]/85 via-[#082A33]/40 to-[#0E5A68]/20" />
      )}

      {validImages.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIndex((prev) => (prev - 1 + validImages.length) % validImages.length);
            }}
            aria-label="Previous image"
            className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/50 p-1 text-white backdrop-blur-xs transition hover:bg-black/75"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIndex((prev) => (prev + 1) % validImages.length);
            }}
            aria-label="Next image"
            className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-black/50 p-1 text-white backdrop-blur-xs transition hover:bg-black/75"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="absolute bottom-2.5 right-3 z-10 flex items-center gap-1 rounded-full bg-black/50 px-2 py-1 backdrop-blur-xs">
            {validImages.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIndex(i);
                }}
                aria-label={`View image ${i + 1}`}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  i === safeIndex ? "w-3.5 bg-white" : "w-1.5 bg-white/50"
                )}
              />
            ))}
          </div>
        </>
      )}

      {children}
    </div>
  );
}
