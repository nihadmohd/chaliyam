"use client";

import React, { useState } from "react";
import {
  ArrowLeftRight,
  Copy,
  ImageOff,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import type { MediaAssetDTO, SiteMediaSlotDTO } from "@/lib/db/media-helpers";
import { CategoryIcon } from "@/lib/icons";
import { MediaPickerModal } from "./MediaPickerModal";
import { cn } from "@/lib/utils";

interface SiteMediaSlotsPanelProps {
  mode: "slots" | "library";
  siteSlots: SiteMediaSlotDTO[];
  mediaLibrary: MediaAssetDTO[];
  onApiAction: (payload: Record<string, unknown>, toastMsg: string) => Promise<void>;
  onUploadedAsset: (asset: MediaAssetDTO) => void;
  onDeleteAsset: (id: string) => Promise<void>;
}

export function SiteMediaSlotsPanel({
  mode,
  siteSlots,
  mediaLibrary,
  onApiAction,
  onUploadedAsset,
  onDeleteAsset,
}: SiteMediaSlotsPanelProps) {
  const [swapSlot, setSwapSlot] = useState<SiteMediaSlotDTO | null>(null);
  const [picker, setPicker] = useState<{
    open: boolean;
    slot: SiteMediaSlotDTO | null;
    pickerMode: "image" | "icon";
  }>({ open: false, slot: null, pickerMode: "image" });
  const [uploading, setUploading] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [urlName, setUrlName] = useState("");

  const handleDirectUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (res.ok && data.asset) {
          onUploadedAsset(data.asset);
        }
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleLinkUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    const res = await fetch("/api/admin/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: urlInput.trim(), name: urlName.trim() || undefined }),
    });
    const data = await res.json();
    if (res.ok && data.asset) {
      onUploadedAsset(data.asset);
      setUrlInput("");
      setUrlName("");
    }
  };

  if (mode === "library") {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#DFDBD2] bg-white p-5 lg:grid-cols-2">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#0E5A68]/35 bg-[#F7F5F0] p-6 text-center hover:bg-[#EBF2F3]/60">
            <Upload className="h-7 w-7 text-[#0E5A68]" />
            <span className="mt-2 text-sm font-bold text-[#112329]">
              {uploading ? "Uploading files..." : "Upload One or Multiple Images"}
            </span>
            <span className="mt-1 text-xs text-[#4E626A]">
              JPG, PNG, WEBP, GIF, SVG, ICO (max 6 MB each)
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={uploading}
              onChange={handleDirectUpload}
              className="hidden"
            />
          </label>

          <form onSubmit={handleLinkUrl} className="flex flex-col justify-between space-y-2.5 rounded-2xl bg-[#FAF9F6] p-4">
            <div className="text-xs font-bold text-[#112329]">Add External Image URL to Library</div>
            <input
              required
              placeholder="https://example.com/photo.jpg"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="rounded-xl border border-[#DFDBD2] bg-white px-3 py-2 text-xs"
            />
            <input
              placeholder="Title / Label (optional)"
              value={urlName}
              onChange={(e) => setUrlName(e.target.value)}
              className="rounded-xl border border-[#DFDBD2] bg-white px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0E5A68] py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Save URL to Media Library
            </button>
          </form>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {mediaLibrary.map((asset) => (
            <div
              key={asset.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#DFDBD2] bg-white shadow-2xs"
            >
              <div className="relative aspect-[16/10] bg-[#EAE6DC]">
                <img src={asset.url} alt={asset.originalName} className="h-full w-full object-cover" />
                <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold uppercase text-[#0E5A68]">
                  {asset.source}
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between p-3">
                <div>
                  <p className="truncate text-xs font-bold text-[#112329]">{asset.originalName}</p>
                  <p className="truncate font-mono-num text-[10px] text-[#4E626A]">{asset.url}</p>
                </div>
                <div className="mt-3 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(asset.url)}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#EBF2F3] py-1 text-[11px] font-semibold text-[#0E5A68]"
                  >
                    <Copy className="h-3 w-3" />
                    Copy URL
                  </button>
                  {asset.source !== "builtin" && (
                    <button
                      type="button"
                      onClick={() => onDeleteAsset(asset.id)}
                      className="inline-flex items-center justify-center rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {swapSlot && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C95B2B]/40 bg-[#FDF2EC] px-4 py-3 text-xs text-[#8A3B18]">
          <span>
            Swapping banner/logo from <strong>{swapSlot.label}</strong>. Click <strong>Swap Here</strong> on another slot.
          </span>
          <button
            type="button"
            onClick={() => setSwapSlot(null)}
            className="rounded-lg bg-white px-3 py-1 font-semibold text-[#112329] ring-1 ring-[#DFDBD2]"
          >
            Cancel Swap
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {siteSlots.map((slot) => {
          const isLogo = slot.slotKey === "brand_logo";
          const isSwapSource = swapSlot?.id === slot.id;
          return (
            <div
              key={slot.id}
              className={cn(
                "flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-2xs",
                isSwapSource ? "border-[#C95B2B] ring-2 ring-[#C95B2B]/30" : "border-[#DFDBD2]"
              )}
            >
              <div className="relative h-44 bg-[#F7F5F0]">
                {slot.imageUrl ? (
                  <img src={slot.imageUrl} alt={slot.altText} className="h-full w-full object-cover" />
                ) : slot.iconName ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 bg-[#082A33] text-white">
                    <CategoryIcon iconName={slot.iconName} className="h-10 w-10" />
                    <span className="text-xs font-medium text-[#C7D8DC]">
                      Vector Logo Icon: {slot.iconName}
                    </span>
                  </div>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-1.5 text-[#4E626A]">
                    <ImageOff className="h-6 w-6" />
                    <span className="text-xs font-medium">Banner / Logo Deleted</span>
                  </div>
                )}
                <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-[#0E5A68]">
                  {slot.pageName}
                </span>
              </div>

              <div className="p-4">
                <h3 className="text-base font-bold text-[#112329]">{slot.label}</h3>
                <p className="mt-1 text-xs text-[#4E626A]">{slot.description}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPicker({
                        open: true,
                        slot,
                        pickerMode: isLogo ? "icon" : "image",
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0E5A68] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {isLogo ? "Edit Logo / Icon" : slot.imageUrl ? "Edit Image" : "Re-add Image"}
                  </button>
                  {isLogo && (
                    <button
                      type="button"
                      onClick={() => setPicker({ open: true, slot, pickerMode: "image" })}
                      className="rounded-lg bg-[#EBF2F3] px-3 py-1.5 text-xs font-semibold text-[#0E5A68]"
                    >
                      Upload Logo Photo
                    </button>
                  )}
                  {(slot.imageUrl || slot.iconName) && (
                    <button
                      type="button"
                      onClick={() =>
                        onApiAction(
                          { action: "update_site_slot", id: slot.id, imageUrl: null, iconName: null },
                          `Cleared ${slot.label}`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onApiAction(
                        { action: "restore_site_slot_default", id: slot.id },
                        `Restored default for ${slot.label}`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F7F5F0] px-3 py-1.5 text-xs font-semibold text-[#112329]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!swapSlot) {
                        setSwapSlot(slot);
                        return;
                      }
                      if (swapSlot.id === slot.id) {
                        setSwapSlot(null);
                        return;
                      }
                      const src = swapSlot;
                      setSwapSlot(null);
                      onApiAction(
                        { action: "swap_site_slots", sourceId: src.id, targetId: slot.id },
                        `Swapped "${src.label}" with "${slot.label}"`
                      );
                    }}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold",
                      swapSlot && !isSwapSource
                        ? "bg-[#C95B2B] text-white"
                        : "bg-[#FDF2EC] text-[#C95B2B]"
                    )}
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    {isSwapSource ? "Selected" : swapSlot ? "Swap Here" : "Swap"}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <MediaPickerModal
        open={picker.open}
        title={`Edit ${picker.slot?.label || "Site Slot"}`}
        mode={picker.pickerMode}
        mediaLibrary={mediaLibrary}
        currentUrl={picker.slot?.imageUrl}
        currentIconName={picker.slot?.iconName}
        onClose={() => setPicker({ open: false, slot: null, pickerMode: "image" })}
        onSelectIcon={(iconName) => {
          if (!picker.slot) return;
          onApiAction(
            {
              action: "update_site_slot",
              id: picker.slot.id,
              iconName: iconName || null,
              imageUrl: null,
            },
            iconName ? `Updated ${picker.slot.label}` : `Removed ${picker.slot.label} icon`
          );
        }}
        onSelectImage={(url) => {
          if (!picker.slot) return;
          onApiAction(
            { action: "update_site_slot", id: picker.slot.id, imageUrl: url },
            `Updated ${picker.slot.label}`
          );
        }}
        onUploadedAsset={onUploadedAsset}
      />
    </div>
  );
}
