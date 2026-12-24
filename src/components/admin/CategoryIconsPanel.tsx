"use client";

import React, { useMemo, useState } from "react";
import { ArrowLeftRight, ImageOff, Pencil, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import type { CategoryConfigDTO, MediaAssetDTO } from "@/lib/db/media-helpers";
import type { CategoryScope } from "@/lib/media-defaults";
import { CategoryIcon } from "@/lib/icons";
import { MediaPickerModal } from "./MediaPickerModal";
import { cn } from "@/lib/utils";

const SCOPE_LABELS: Array<{ id: "all" | CategoryScope; label: string }> = [
  { id: "all", label: "All Scopes" },
  { id: "directory", label: "Directory Categories" },
  { id: "marketplace", label: "Marketplace Categories" },
  { id: "rentals", label: "Rentals Categories" },
  { id: "tourism", label: "Tourism Types" },
  { id: "community", label: "Community Types" },
  { id: "people", label: "People & Freelance" },
  { id: "transport", label: "Transport Modes" },
  { id: "hub", label: "Homepage Hub Tiles" },
];

interface CategoryIconsPanelProps {
  categories: CategoryConfigDTO[];
  mediaLibrary: MediaAssetDTO[];
  onApiAction: (payload: Record<string, unknown>, toastMsg: string) => Promise<void>;
  onUploadedAsset: (asset: MediaAssetDTO) => void;
}

export function CategoryIconsPanel({
  categories,
  mediaLibrary,
  onApiAction,
  onUploadedAsset,
}: CategoryIconsPanelProps) {
  const [scope, setScope] = useState<"all" | CategoryScope>("all");
  const [swapSource, setSwapSource] = useState<CategoryConfigDTO | null>(null);
  const [swapMode, setSwapMode] = useState<"icons" | "images" | "both">("icons");
  const [picker, setPicker] = useState<{
    open: boolean;
    cat: CategoryConfigDTO | null;
    kind: "icon" | "cover";
  }>({ open: false, cat: null, kind: "icon" });

  const filtered = useMemo(
    () => (scope === "all" ? categories : categories.filter((c) => c.scope === scope)),
    [categories, scope]
  );

  const handleCategoryClickForSwap = async (target: CategoryConfigDTO) => {
    if (!swapSource) return;
    if (swapSource.id === target.id) {
      setSwapSource(null);
      return;
    }
    const src = swapSource;
    setSwapSource(null);
    await onApiAction(
      {
        action: "swap_categories",
        sourceId: src.id,
        targetId: target.id,
        swapMode,
      },
      `Swapped ${swapMode} between "${src.label}" and "${target.label}"`
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFDBD2] bg-white p-4">
        <div className="flex flex-wrap gap-1.5">
          {SCOPE_LABELS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setScope(s.id)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition",
                scope === s.id
                  ? "bg-[#0E5A68] text-white"
                  : "bg-[#F7F5F0] text-[#4E626A] hover:bg-[#EBF2F3]"
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-[#4E626A]">Swap mode:</span>
          {(["icons", "images", "both"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setSwapMode(m)}
              className={cn(
                "rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize",
                swapMode === m
                  ? "bg-[#C95B2B] text-white"
                  : "border border-[#DFDBD2] bg-white text-[#4E626A]"
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {swapSource && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C95B2B]/40 bg-[#FDF2EC] px-4 py-3 text-xs text-[#8A3B18]">
          <span>
            Swapping <strong>{swapMode}</strong> from <strong>{swapSource.label}</strong> ({swapSource.scope}). Click <strong>Swap Here</strong> on any target category.
          </span>
          <button
            type="button"
            onClick={() => setSwapSource(null)}
            className="rounded-lg bg-white px-3 py-1 font-semibold text-[#112329] ring-1 ring-[#DFDBD2]"
          >
            Cancel Swap
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((cat) => {
          const isSwapSource = swapSource?.id === cat.id;
          const hasIcon = Boolean(cat.iconImageUrl || cat.iconName);
          return (
            <div
              key={cat.id}
              className={cn(
                "flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-2xs transition",
                isSwapSource ? "border-[#C95B2B] ring-2 ring-[#C95B2B]/30" : "border-[#DFDBD2]"
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#DFDBD2] bg-[#EBF2F3] text-[#0E5A68]">
                      {hasIcon ? (
                        <CategoryIcon
                          iconName={cat.iconName}
                          iconImageUrl={cat.iconImageUrl}
                          className="h-6 w-6"
                        />
                      ) : (
                        <span className="text-[10px] font-bold text-[#4E626A]">NONE</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#C95B2B]">
                        {cat.scope}
                      </span>
                      <h3 className="truncate text-sm font-bold text-[#112329]">{cat.label}</h3>
                      <p className="truncate font-mono-num text-[10px] text-[#4E626A]">
                        {cat.iconImageUrl
                          ? "Custom image icon"
                          : cat.iconName
                            ? `Icon: ${cat.iconName}`
                            : "Icon deleted"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Default Cover Image Preview */}
                <div className="mt-3 overflow-hidden rounded-xl border border-[#EAE6DC] bg-[#F7F5F0]">
                  {cat.defaultImageUrl ? (
                    <img
                      src={cat.defaultImageUrl}
                      alt={cat.label}
                      className="h-24 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-16 items-center justify-center gap-1.5 text-[11px] text-[#4E626A]">
                      <ImageOff className="h-3.5 w-3.5" />
                      No default cover image
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-3 space-y-2 border-t border-[#F0EDE6] pt-3">
                {/* Icon Actions */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPicker({ open: true, cat, kind: "icon" })}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0E5A68] px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    <Pencil className="h-3 w-3" />
                    {hasIcon ? "Edit Icon" : "Re-add Icon"}
                  </button>
                  {hasIcon && (
                    <button
                      type="button"
                      onClick={() =>
                        onApiAction(
                          { action: "update_category", id: cat.id, iconName: null, iconImageUrl: null },
                          `Deleted icon for ${cat.label}`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700"
                    >
                      <Trash2 className="h-3 w-3" />
                      Del Icon
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      swapSource ? handleCategoryClickForSwap(cat) : setSwapSource(cat)
                    }
                    className={cn(
                      "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold",
                      swapSource && !isSwapSource
                        ? "bg-[#C95B2B] text-white"
                        : "bg-[#FDF2EC] text-[#C95B2B]"
                    )}
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    {isSwapSource ? "Selected" : swapSource ? "Swap Here" : "Swap"}
                  </button>
                </div>

                {/* Cover Image & Restore Actions */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPicker({ open: true, cat, kind: "cover" })}
                    className="rounded-lg bg-[#EBF2F3] px-2.5 py-1 text-[11px] font-semibold text-[#0E5A68]"
                  >
                    {cat.defaultImageUrl ? "Edit Cover" : "Add Cover"}
                  </button>
                  {cat.defaultImageUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onApiAction(
                            { action: "update_category", id: cat.id, defaultImageUrl: null },
                            `Removed cover image for ${cat.label}`
                          )
                        }
                        className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700"
                      >
                        Del Cover
                      </button>
                      {["directory", "marketplace", "rentals", "tourism", "community"].includes(
                        cat.scope
                      ) && (
                        <button
                          type="button"
                          onClick={() =>
                            onApiAction(
                              {
                                action: "update_category",
                                id: cat.id,
                                defaultImageUrl: cat.defaultImageUrl,
                                applyCoverToItems: true,
                              },
                              `Applied cover to all ${cat.label} items`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900"
                        >
                          <Sparkles className="h-3 w-3" />
                          Apply All
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onApiAction(
                        { action: "restore_category_default", id: cat.id },
                        `Restored default icon & cover for ${cat.label}`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F7F5F0] px-2.5 py-1 text-[11px] font-semibold text-[#112329]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <MediaPickerModal
        open={picker.open}
        title={
          picker.kind === "icon"
            ? `Choose Icon for "${picker.cat?.label || ""}"`
            : `Choose Cover Image for "${picker.cat?.label || ""}"`
        }
        mode={picker.kind === "icon" ? "icon" : "image"}
        mediaLibrary={mediaLibrary}
        currentUrl={
          picker.kind === "icon" ? picker.cat?.iconImageUrl : picker.cat?.defaultImageUrl
        }
        currentIconName={picker.cat?.iconName}
        onClose={() => setPicker({ open: false, cat: null, kind: "icon" })}
        onSelectIcon={(iconName) => {
          if (!picker.cat) return;
          onApiAction(
            {
              action: "update_category",
              id: picker.cat.id,
              iconName: iconName || null,
              iconImageUrl: null,
            },
            iconName ? `Updated icon for ${picker.cat.label}` : `Removed icon for ${picker.cat.label}`
          );
        }}
        onSelectImage={(url) => {
          if (!picker.cat) return;
          if (picker.kind === "icon") {
            onApiAction(
              { action: "update_category", id: picker.cat.id, iconImageUrl: url },
              `Set custom image icon for ${picker.cat.label}`
            );
          } else {
            onApiAction(
              { action: "update_category", id: picker.cat.id, defaultImageUrl: url },
              `Updated default cover image for ${picker.cat.label}`
            );
          }
        }}
        onUploadedAsset={onUploadedAsset}
      />
    </div>
  );
}
