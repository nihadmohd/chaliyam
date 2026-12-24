"use client";

import React, { useMemo, useState } from "react";
import { Upload, Link as LinkIcon, Search, X, Check, Trash2 } from "lucide-react";
import type { MediaAssetDTO } from "@/lib/db/media-helpers";
import { ICON_OPTIONS, CategoryIcon } from "@/lib/icons";
import { cn } from "@/lib/utils";

interface MediaPickerModalProps {
  open: boolean;
  title: string;
  mode: "image" | "icon";
  mediaLibrary: MediaAssetDTO[];
  currentUrl?: string | null;
  currentIconName?: string | null;
  onClose: () => void;
  onSelectImage: (url: string) => void;
  onSelectIcon?: (iconName: string) => void;
  onUploadedAsset: (asset: MediaAssetDTO) => void;
}

export function MediaPickerModal({
  open,
  title,
  mode,
  mediaLibrary,
  currentUrl,
  currentIconName,
  onClose,
  onSelectImage,
  onSelectIcon,
  onUploadedAsset,
}: MediaPickerModalProps) {
  const [tab, setTab] = useState<"library" | "upload" | "url" | "icons">(
    mode === "icon" ? "icons" : "library"
  );
  const [iconQuery, setIconQuery] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [urlName, setUrlName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const filteredIcons = useMemo(() => {
    const q = iconQuery.trim().toLowerCase();
    if (!q) return ICON_OPTIONS;
    return ICON_OPTIONS.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.label.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q)
    );
  }, [iconQuery]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Upload failed.");
      } else if (data.asset) {
        onUploadedAsset(data.asset);
        onSelectImage(data.asset.url);
        onClose();
      }
    } catch {
      setErr("Network error during upload.");
    } finally {
      setUploading(false);
    }
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setErr(null);
    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput.trim(), name: urlName.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Invalid image URL.");
      } else if (data.asset) {
        onUploadedAsset(data.asset);
        onSelectImage(data.asset.url);
        onClose();
      }
    } catch {
      setErr("Could not save image URL.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DFDBD2] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#EAE6DC] px-5 py-4">
          <div>
            <h3 className="font-display text-xl font-bold text-[#112329]">{title}</h3>
            <p className="text-xs text-[#4E626A]">
              {mode === "icon"
                ? "Pick a built-in vector icon or upload/choose a custom image icon."
                : "Upload a new photo, paste an image URL, or pick from the Chaliyam Media Library."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#4E626A] hover:bg-[#F7F5F0]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-[#F0EDE6] bg-[#FAF9F6] px-5 py-2.5">
          {mode === "icon" && (
            <button
              type="button"
              onClick={() => setTab("icons")}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold",
                tab === "icons" ? "bg-[#0E5A68] text-white" : "bg-white text-[#4E626A] ring-1 ring-[#DFDBD2]"
              )}
            >
              Vector Icons ({ICON_OPTIONS.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab("library")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold",
              tab === "library" ? "bg-[#0E5A68] text-white" : "bg-white text-[#4E626A] ring-1 ring-[#DFDBD2]"
            )}
          >
            Media Library ({mediaLibrary.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("upload")}
            className={cn(
              "inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold",
              tab === "upload" ? "bg-[#0E5A68] text-white" : "bg-white text-[#4E626A] ring-1 ring-[#DFDBD2]"
            )}
          >
            <Upload className="h-3.5 w-3.5" />
            Upload File
          </button>
          <button
            type="button"
            onClick={() => setTab("url")}
            className={cn(
              "inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold",
              tab === "url" ? "bg-[#0E5A68] text-white" : "bg-white text-[#4E626A] ring-1 ring-[#DFDBD2]"
            )}
          >
            <LinkIcon className="h-3.5 w-3.5" />
            Image URL
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {err && (
            <div className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
              {err}
            </div>
          )}

          {tab === "icons" && mode === "icon" && (
            <div>
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-[#DFDBD2] bg-[#FAF9F6] px-3 py-2">
                <Search className="h-4 w-4 text-[#0E5A68]" />
                <input
                  value={iconQuery}
                  onChange={(e) => setIconQuery(e.target.value)}
                  placeholder="Search icons (e.g. store, car, fish, medical, ship, book)..."
                  className="w-full bg-transparent text-xs focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {filteredIcons.map((opt) => {
                  const selected = currentIconName === opt.name && !currentUrl;
                  return (
                    <button
                      key={opt.name}
                      type="button"
                      onClick={() => {
                        onSelectIcon?.(opt.name);
                        onClose();
                      }}
                      className={cn(
                        "flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition",
                        selected
                          ? "border-[#0E5A68] bg-[#EBF2F3] text-[#0E5A68] ring-1 ring-[#0E5A68]"
                          : "border-[#EAE6DC] bg-white text-[#112329] hover:border-[#0E5A68]/50 hover:bg-[#F7F5F0]"
                      )}
                    >
                      <CategoryIcon iconName={opt.name} className="h-5 w-5" />
                      <span className="line-clamp-1 text-[10px] font-medium">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === "library" && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {mediaLibrary.map((asset) => {
                const selected = currentUrl === asset.url;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => {
                      onSelectImage(asset.url);
                      onClose();
                    }}
                    className={cn(
                      "group relative overflow-hidden rounded-xl border text-left transition",
                      selected
                        ? "border-[#0E5A68] ring-2 ring-[#0E5A68]"
                        : "border-[#DFDBD2] hover:border-[#0E5A68]/60"
                    )}
                  >
                    <div className="aspect-[16/10] bg-[#F7F5F0]">
                      <img
                        src={asset.url}
                        alt={asset.originalName}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-1 px-2.5 py-2">
                      <span className="truncate text-[11px] font-semibold text-[#112329]">
                        {asset.originalName}
                      </span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#0E5A68]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === "upload" && (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#0E5A68]/35 bg-[#F7F5F0] p-10 text-center transition hover:bg-[#EBF2F3]/60">
              <Upload className="h-8 w-8 text-[#0E5A68]" />
              <span className="mt-3 text-sm font-bold text-[#112329]">
                {uploading ? "Uploading image..." : "Click to choose an image file"}
              </span>
              <span className="mt-1 text-xs text-[#4E626A]">
                JPG, PNG, WEBP, GIF, SVG, or ICO up to 6 MB
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={uploading}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          )}

          {tab === "url" && (
            <form onSubmit={handleUrlSubmit} className="space-y-3">
              <label className="block text-xs font-semibold text-[#112329]">
                Image URL *
                <input
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://... or /images/..."
                  className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-[#112329]">
                Label (optional)
                <input
                  value={urlName}
                  onChange={(e) => setUrlName(e.target.value)}
                  placeholder="e.g. Shop Front Photo"
                  className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                />
              </label>
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#083A44]"
              >
                <Check className="h-4 w-4" />
                {uploading ? "Saving..." : "Use & Save to Library"}
              </button>
            </form>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#EAE6DC] bg-[#FAF9F6] px-5 py-3">
          {mode === "icon" && (
            <button
              type="button"
              onClick={() => {
                onSelectIcon?.("");
                onClose();
              }}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove Icon
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-lg border border-[#DFDBD2] bg-white px-4 py-1.5 text-xs font-semibold text-[#112329]"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
