"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  ImageOff,
  Plus,
  RotateCcw,
  Save,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { MediaAssetDTO } from "@/lib/db/media-helpers";
import { MediaPickerModal } from "./MediaPickerModal";

export type ManagedEntityType =
  | "directory"
  | "marketplace"
  | "rental"
  | "tourism"
  | "community"
  | "person"
  | "freelance";

export interface ManagedMediaRecord {
  entityType: ManagedEntityType;
  id: string;
  title: string;
  subtitle: string;
  categoryLabel: string;
  status: string;
  primaryImage: string | null;
  galleryImages: string[];
  supportsMultiple: boolean;
}

interface MediaItemModalProps {
  item: ManagedMediaRecord | null;
  mediaLibrary: MediaAssetDTO[];
  onClose: () => void;
  onSave: (
    item: ManagedMediaRecord,
    nextPrimary: string | null,
    nextGallery: string[]
  ) => Promise<void>;
  onRestoreDefault: (item: ManagedMediaRecord) => Promise<void>;
  onStartSwap: (item: ManagedMediaRecord) => void;
  onUploadedAsset: (asset: MediaAssetDTO) => void;
}

export function MediaItemModal({
  item,
  mediaLibrary,
  onClose,
  onSave,
  onRestoreDefault,
  onStartSwap,
  onUploadedAsset,
}: MediaItemModalProps) {
  const [primary, setPrimary] = useState<string | null>(null);
  const [gallery, setGallery] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [pickerState, setPickerState] = useState<{
    open: boolean;
    target: "primary" | "add" | number;
  }>({ open: false, target: "primary" });

  useEffect(() => {
    if (!item) return;
    setPrimary(item.primaryImage);
    setGallery(item.galleryImages);
  }, [item]);

  if (!item) return null;

  const handleSelectImage = (url: string) => {
    if (pickerState.target === "primary") {
      setPrimary(url);
      if (item.supportsMultiple) {
        setGallery((prev) => (prev.includes(url) ? prev : [url, ...prev]));
      } else {
        setGallery([url]);
      }
      return;
    }
    if (pickerState.target === "add") {
      setGallery((prev) => (prev.includes(url) ? prev : [...prev, url]));
      if (!primary) setPrimary(url);
      return;
    }
    const idx = pickerState.target;
    setGallery((prev) => {
      const next = [...prev];
      const oldUrl = next[idx];
      next[idx] = url;
      if (primary === oldUrl || idx === 0) {
        setPrimary(url);
      }
      return Array.from(new Set(next));
    });
  };

  const removeGalleryIndex = (idx: number) => {
    const removed = gallery[idx];
    const next = gallery.filter((_, i) => i !== idx);
    setGallery(next);
    if (primary === removed) {
      setPrimary(next[0] || null);
    }
  };

  const moveGalleryIndex = (idx: number, dir: -1 | 1) => {
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= gallery.length) return;
    const next = [...gallery];
    const tmp = next[idx];
    next[idx] = next[swapIdx];
    next[swapIdx] = tmp;
    setGallery(next);
    if (!item.entityType || item.entityType === "marketplace" || item.entityType === "rental") {
      setPrimary(next[0] || null);
    }
  };

  const deleteAll = () => {
    setPrimary(null);
    setGallery([]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(item, primary, gallery);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
        <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DFDBD2] bg-white shadow-2xl">
          <div className="flex items-start justify-between gap-4 border-b border-[#EAE6DC] px-6 py-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#C95B2B]">
                {item.entityType} • {item.categoryLabel}
              </span>
              <h2 className="font-display text-2xl font-bold text-[#112329]">{item.title}</h2>
              {item.subtitle && <p className="text-xs text-[#4E626A]">{item.subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1.5 text-[#4E626A] hover:bg-[#F7F5F0]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            {/* Primary Image */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#0E5A68]">
                  {item.entityType === "person" ? "Profile Avatar" : "Main / Cover Image"}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPickerState({ open: true, target: "primary" })}
                    className="rounded-lg bg-[#0E5A68] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#083A44]"
                  >
                    {primary ? "Edit / Replace" : "Add Image"}
                  </button>
                  {primary && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!item.supportsMultiple) {
                          deleteAll();
                        } else {
                          const next = gallery.filter((g) => g !== primary);
                          setGallery(next);
                          setPrimary(next[0] || null);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#DFDBD2] bg-[#F7F5F0]">
                {primary ? (
                  <img src={primary} alt={item.title} className="h-52 w-full object-cover" />
                ) : (
                  <div className="flex h-40 flex-col items-center justify-center gap-2 text-[#4E626A]">
                    <ImageOff className="h-6 w-6" />
                    <span className="text-xs font-medium">No main image set (deleted)</span>
                  </div>
                )}
              </div>
            </div>

            {/* Multi-image Gallery */}
            {item.supportsMultiple && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#0E5A68]">
                    Gallery Images ({gallery.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setPickerState({ open: true, target: "add" })}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#EBF2F3] px-2.5 py-1 text-[11px] font-semibold text-[#0E5A68] hover:bg-[#DCE9EB]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Photo
                  </button>
                </div>

                {gallery.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#DFDBD2] bg-[#FAF9F6] p-4 text-center text-xs text-[#4E626A]">
                    Gallery is empty. Click &ldquo;Add Photo&rdquo; or &ldquo;Re-add Default&rdquo; below.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {gallery.map((url, idx) => {
                      const isMain = url === primary;
                      return (
                        <div
                          key={`${url}-${idx}`}
                          className="overflow-hidden rounded-xl border border-[#DFDBD2] bg-[#FAF9F6]"
                        >
                          <div className="relative aspect-[16/10] bg-[#EAE6DC]">
                            <img src={url} alt="" className="h-full w-full object-cover" />
                            {isMain && (
                              <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-[#C95B2B] px-2 py-0.5 text-[10px] font-bold text-white">
                                <Star className="h-2.5 w-2.5 fill-current" />
                                Main
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-1 p-1.5">
                            <div className="flex gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveGalleryIndex(idx, -1)}
                                title="Swap left"
                                className="rounded bg-white p-1 text-[#112329] ring-1 ring-[#DFDBD2] disabled:opacity-35"
                              >
                                <ArrowLeft className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === gallery.length - 1}
                                onClick={() => moveGalleryIndex(idx, 1)}
                                title="Swap right"
                                className="rounded bg-white p-1 text-[#112329] ring-1 ring-[#DFDBD2] disabled:opacity-35"
                              >
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            </div>
                            <div className="flex gap-1">
                              {!isMain && (
                                <button
                                  type="button"
                                  onClick={() => setPrimary(url)}
                                  className="rounded bg-[#EBF2F3] px-1.5 py-0.5 text-[10px] font-semibold text-[#0E5A68]"
                                >
                                  Make Main
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setPickerState({ open: true, target: idx })}
                                className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#112329] ring-1 ring-[#DFDBD2]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => removeGalleryIndex(idx)}
                                title="Delete photo"
                                className="rounded bg-rose-50 p-1 text-rose-700"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Quick Bulk Actions */}
            <div className="flex flex-wrap gap-2 rounded-xl bg-[#F7F5F0] p-3">
              <button
                type="button"
                onClick={deleteAll}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete All Images
              </button>
              <button
                type="button"
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onRestoreDefault(item);
                    onClose();
                  } finally {
                    setSaving(false);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#0E5A68] ring-1 ring-[#DFDBD2] hover:bg-[#EBF2F3]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Re-add / Restore Default
              </button>
              <button
                type="button"
                onClick={() => {
                  onStartSwap(item);
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#FDF2EC] px-3 py-1.5 text-xs font-semibold text-[#C95B2B] ring-1 ring-[#C95B2B]/25"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                Swap With Another Item
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#EAE6DC] bg-[#FAF9F6] px-6 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#DFDBD2] bg-white px-4 py-2 text-xs font-semibold text-[#4E626A]"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-5 py-2 text-xs font-semibold text-white hover:bg-[#083A44] disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Image Changes"}
            </button>
          </div>
        </div>
      </div>

      <MediaPickerModal
        open={pickerState.open}
        title={pickerState.target === "add" ? `Add Photo to ${item.title}` : `Choose Image for ${item.title}`}
        mode="image"
        mediaLibrary={mediaLibrary}
        currentUrl={primary}
        onClose={() => setPickerState((p) => ({ ...p, open: false }))}
        onSelectImage={handleSelectImage}
        onUploadedAsset={onUploadedAsset}
      />
    </>
  );
}
