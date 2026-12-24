"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  ImageOff,
  Images,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type {
  CategoryConfigDTO,
  MediaAssetDTO,
  SiteMediaSlotDTO,
} from "@/lib/db/media-helpers";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAppStore } from "@/store/useAppStore";
import { cn } from "@/lib/utils";
import { CategoryIconsPanel } from "./CategoryIconsPanel";
import { MediaItemModal, type ManagedMediaRecord } from "./MediaItemModal";
import { SiteMediaSlotsPanel } from "./SiteMediaSlotsPanel";

type MediaSubTab =
  | "directory"
  | "marketplace"
  | "rentals"
  | "tourism"
  | "community"
  | "people"
  | "categories"
  | "site_slots"
  | "library";

interface MediaManagerPayload {
  directory: Array<{
    id: string;
    slug: string;
    name: string;
    category: string;
    status: string;
    mainImage: string | null;
    galleryImages: string[];
  }>;
  marketplace: Array<{
    id: string;
    slug: string;
    title: string;
    category: string;
    subtitle: string;
    status: string;
    images: string[];
  }>;
  rentals: Array<{
    id: string;
    slug: string;
    title: string;
    category: string;
    subtitle: string;
    status: string;
    images: string[];
  }>;
  tourism: Array<{
    id: string;
    slug: string;
    name: string;
    spotType: string;
    status: string;
    imageUrl: string | null;
    galleryImages: string[];
  }>;
  community: Array<{
    id: string;
    slug: string;
    name: string;
    category: string;
    subtitle: string;
    status: string;
    imageUrl: string | null;
    galleryImages: string[];
  }>;
  people: Array<{
    id: string;
    fullName: string;
    email: string;
    role: string;
    isProminent: boolean;
    prominentTitle: string | null;
    prominentCategory: string | null;
    status: string;
    avatarUrl: string | null;
  }>;
  freelance: Array<{
    id: string;
    title: string;
    category: string;
    userName: string;
    status: string;
    imageUrl: string | null;
  }>;
  categories: CategoryConfigDTO[];
  siteSlots: SiteMediaSlotDTO[];
  mediaLibrary: MediaAssetDTO[];
}

const SUB_TABS: Array<{ id: MediaSubTab; label: string }> = [
  { id: "directory", label: "Directory" },
  { id: "marketplace", label: "Marketplace" },
  { id: "rentals", label: "Rentals" },
  { id: "tourism", label: "Tourism" },
  { id: "community", label: "Community" },
  { id: "people", label: "People & Freelance" },
  { id: "categories", label: "Category Icons" },
  { id: "site_slots", label: "Banners & Logo" },
  { id: "library", label: "Media Library" },
];

export function AdminMediaManager({
  onNotify,
  initialSubTab = "directory",
}: {
  onNotify: (msg: string) => void;
  initialSubTab?: MediaSubTab;
}) {
  const { refreshAuth } = useAppStore();
  const [subTab, setSubTab] = useState<MediaSubTab>(initialSubTab);
  const [payload, setPayload] = useState<MediaManagerPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("ALL");
  const [editing, setEditing] = useState<ManagedMediaRecord | null>(null);
  const [swapSource, setSwapSource] = useState<ManagedMediaRecord | null>(null);

  const loadMediaData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/media-manager", { cache: "no-store" });
      if (res.ok) {
        setPayload((await res.json()) as MediaManagerPayload);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMediaData();
  }, [loadMediaData]);

  const runApiAction = async (body: Record<string, unknown>, successMsg: string) => {
    const res = await fetch("/api/admin/media-manager", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || "Update failed.");
      return;
    }
    onNotify(successMsg);
    await loadMediaData();
    refreshAuth();
  };

  const handleSaveItem = async (
    item: ManagedMediaRecord,
    nextPrimary: string | null,
    nextGallery: string[]
  ) => {
    if (item.entityType === "directory") {
      await runApiAction(
        {
          action: "update_item_images",
          entityType: "directory",
          id: item.id,
          mainImage: nextPrimary,
          galleryImages: nextGallery,
        },
        `Saved images for ${item.title}`
      );
    } else if (item.entityType === "marketplace" || item.entityType === "rental") {
      const merged = nextPrimary
        ? [nextPrimary, ...nextGallery.filter((u) => u !== nextPrimary)]
        : nextGallery;
      await runApiAction(
        {
          action: "update_item_images",
          entityType: item.entityType,
          id: item.id,
          images: merged,
        },
        `Saved images for ${item.title}`
      );
    } else if (item.entityType === "tourism" || item.entityType === "community") {
      await runApiAction(
        {
          action: "update_item_images",
          entityType: item.entityType,
          id: item.id,
          imageUrl: nextPrimary,
          galleryImages: nextGallery,
        },
        `Saved images for ${item.title}`
      );
    } else if (item.entityType === "person") {
      await runApiAction(
        {
          action: "update_item_images",
          entityType: "person",
          id: item.id,
          avatarUrl: nextPrimary,
        },
        `Saved photo for ${item.title}`
      );
    } else if (item.entityType === "freelance") {
      await runApiAction(
        {
          action: "update_item_images",
          entityType: "freelance",
          id: item.id,
          imageUrl: nextPrimary,
        },
        `Saved image for ${item.title}`
      );
    }
  };

  const handleDeleteAllImages = async (item: ManagedMediaRecord) => {
    await handleSaveItem(item, null, []);
  };

  const handleRestoreDefault = async (item: ManagedMediaRecord) => {
    await runApiAction(
      { action: "restore_item_default", entityType: item.entityType, id: item.id },
      `Restored default image for ${item.title}`
    );
  };

  const handleSwapWith = async (target: ManagedMediaRecord) => {
    if (!swapSource) {
      setSwapSource(target);
      return;
    }
    if (swapSource.entityType === target.entityType && swapSource.id === target.id) {
      setSwapSource(null);
      return;
    }
    const src = swapSource;
    setSwapSource(null);
    await runApiAction(
      {
        action: "swap_between_items",
        source: { entityType: src.entityType, id: src.id },
        target: { entityType: target.entityType, id: target.id },
      },
      `Swapped images between "${src.title}" and "${target.title}"`
    );
  };

  const handleUploadedAsset = (asset: MediaAssetDTO) => {
    setPayload((prev) =>
      prev ? { ...prev, mediaLibrary: [asset, ...prev.mediaLibrary] } : prev
    );
  };

  const handleDeleteAsset = async (id: string) => {
    const res = await fetch(`/api/admin/upload?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || "Could not delete asset.");
      return;
    }
    onNotify("Media file removed from library.");
    loadMediaData();
  };

  const activeRecords = useMemo<ManagedMediaRecord[]>(() => {
    if (!payload) return [];
    switch (subTab) {
      case "directory":
        return payload.directory.map((d) => ({
          entityType: "directory",
          id: d.id,
          title: d.name,
          subtitle: d.slug,
          categoryLabel: d.category,
          status: d.status,
          primaryImage: d.mainImage,
          galleryImages: d.galleryImages,
          supportsMultiple: true,
        }));
      case "marketplace":
        return payload.marketplace.map((m) => ({
          entityType: "marketplace",
          id: m.id,
          title: m.title,
          subtitle: m.subtitle,
          categoryLabel: m.category,
          status: m.status,
          primaryImage: m.images[0] || null,
          galleryImages: m.images,
          supportsMultiple: true,
        }));
      case "rentals":
        return payload.rentals.map((r) => ({
          entityType: "rental",
          id: r.id,
          title: r.title,
          subtitle: r.subtitle,
          categoryLabel: r.category.replace(/_/g, " "),
          status: r.status,
          primaryImage: r.images[0] || null,
          galleryImages: r.images,
          supportsMultiple: true,
        }));
      case "tourism":
        return payload.tourism.map((t) => ({
          entityType: "tourism",
          id: t.id,
          title: t.name,
          subtitle: t.slug,
          categoryLabel: t.spotType.replace(/_/g, " "),
          status: t.status,
          primaryImage: t.imageUrl,
          galleryImages: t.galleryImages,
          supportsMultiple: true,
        }));
      case "community":
        return payload.community.map((c) => ({
          entityType: "community",
          id: c.id,
          title: c.name,
          subtitle: c.subtitle,
          categoryLabel: c.category.replace(/_/g, " "),
          status: c.status,
          primaryImage: c.imageUrl,
          galleryImages: c.galleryImages,
          supportsMultiple: true,
        }));
      case "people":
        return [
          ...payload.people.map((p) => ({
            entityType: "person" as const,
            id: p.id,
            title: p.fullName,
            subtitle: p.prominentTitle || p.email,
            categoryLabel: p.isProminent ? "Prominent Figure" : p.role.replace(/_/g, " "),
            status: p.status,
            primaryImage: p.avatarUrl,
            galleryImages: p.avatarUrl ? [p.avatarUrl] : [],
            supportsMultiple: false,
          })),
          ...payload.freelance.map((f) => ({
            entityType: "freelance" as const,
            id: f.id,
            title: f.title,
            subtitle: f.userName,
            categoryLabel: `Freelance: ${f.category}`,
            status: f.status,
            primaryImage: f.imageUrl,
            galleryImages: f.imageUrl ? [f.imageUrl] : [],
            supportsMultiple: false,
          })),
        ];
      default:
        return [];
    }
  }, [payload, subTab]);

  const categoryChoices = useMemo(() => {
    const set = new Set(activeRecords.map((r) => r.categoryLabel));
    return ["ALL", ...Array.from(set)];
  }, [activeRecords]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeRecords.filter((r) => {
      if (catFilter !== "ALL" && r.categoryLabel !== catFilter) return false;
      if (!q) return true;
      return `${r.title} ${r.subtitle} ${r.categoryLabel}`.toLowerCase().includes(q);
    });
  }, [activeRecords, catFilter, search]);

  if (loading || !payload) {
    return (
      <div className="mt-6 rounded-2xl border border-[#DFDBD2] bg-white p-10 text-center text-sm text-[#4E626A]">
        Loading Chaliyam Media, Images &amp; Category Icons Studio...
      </div>
    );
  }

  const isEntityTab = ![
    "categories",
    "site_slots",
    "library",
  ].includes(subTab);

  return (
    <div className="mt-6 space-y-5">
      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-[#DFDBD2] bg-white p-3">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setSubTab(t.id);
              setCatFilter("ALL");
              setSearch("");
            }}
            className={cn(
              "rounded-xl px-3.5 py-2 text-xs font-semibold transition",
              subTab === t.id
                ? "bg-[#0E5A68] text-white"
                : "bg-[#F7F5F0] text-[#4E626A] hover:bg-[#EBF2F3]"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Cross-Item Swap Banner */}
      {swapSource && isEntityTab && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C95B2B]/40 bg-[#FDF2EC] px-4 py-3 text-xs text-[#8A3B18]">
          <span>
            <strong>Swap Active:</strong> Selected <strong>{swapSource.title}</strong> ({swapSource.entityType}).
            Navigate to any module tab and click <strong>Swap Here</strong> on the target item.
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

      {subTab === "categories" && (
        <CategoryIconsPanel
          categories={payload.categories}
          mediaLibrary={payload.mediaLibrary}
          onApiAction={runApiAction}
          onUploadedAsset={handleUploadedAsset}
        />
      )}

      {(subTab === "site_slots" || subTab === "library") && (
        <SiteMediaSlotsPanel
          mode={subTab === "site_slots" ? "slots" : "library"}
          siteSlots={payload.siteSlots}
          mediaLibrary={payload.mediaLibrary}
          onApiAction={runApiAction}
          onUploadedAsset={handleUploadedAsset}
          onDeleteAsset={handleDeleteAsset}
        />
      )}

      {isEntityTab && (
        <>
          <div className="flex flex-col gap-3 rounded-2xl border border-[#DFDBD2] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 items-center gap-2 rounded-xl border border-[#DFDBD2] bg-[#FAF9F6] px-3 py-2">
              <Search className="h-4 w-4 text-[#0E5A68]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Filter ${subTab} by name, owner, or category...`}
                className="w-full bg-transparent text-xs focus:outline-none"
              />
              {search && (
                <button type="button" onClick={() => setSearch("")}>
                  <X className="h-3.5 w-3.5 text-[#4E626A]" />
                </button>
              )}
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="rounded-xl border border-[#DFDBD2] bg-white px-3 py-2 text-xs font-semibold text-[#112329]"
            >
              {categoryChoices.map((c) => (
                <option key={c} value={c}>
                  {c === "ALL" ? `All (${activeRecords.length})` : c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRecords.map((rec) => {
              const isSwapSrc =
                swapSource?.id === rec.id && swapSource?.entityType === rec.entityType;
              const thumb = rec.primaryImage || rec.galleryImages[0] || null;
              return (
                <div
                  key={`${rec.entityType}-${rec.id}`}
                  className={cn(
                    "flex flex-col overflow-hidden rounded-2xl border bg-white shadow-2xs transition",
                    isSwapSrc ? "border-[#C95B2B] ring-2 ring-[#C95B2B]/35" : "border-[#DFDBD2]"
                  )}
                >
                  <div className="relative h-40 bg-[#F7F5F0]">
                    {thumb ? (
                      <img src={thumb} alt={rec.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-1.5 text-[#4E626A]">
                        <ImageOff className="h-6 w-6" />
                        <span className="text-[11px] font-medium">No Image (Deleted)</span>
                      </div>
                    )}
                    <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1">
                      <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#0E5A68]">
                        {rec.categoryLabel}
                      </span>
                      <StatusBadge status={rec.status} />
                    </div>
                    {rec.galleryImages.length > 1 && (
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-bold text-white">
                        <Images className="h-3 w-3" />
                        {rec.galleryImages.length}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3 className="line-clamp-1 text-sm font-bold text-[#112329]">{rec.title}</h3>
                      <p className="line-clamp-1 text-[11px] text-[#4E626A]">{rec.subtitle}</p>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#F0EDE6] pt-3">
                      <button
                        type="button"
                        onClick={() => setEditing(rec)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0E5A68] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#083A44]"
                      >
                        <Pencil className="h-3 w-3" />
                        {thumb ? "Edit / Gallery" : "Re-add Image"}
                      </button>
                      {(thumb || rec.galleryImages.length > 0) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteAllImages(rec)}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRestoreDefault(rec)}
                        title="Restore default image"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#F7F5F0] px-2.5 py-1.5 text-[11px] font-semibold text-[#112329] hover:bg-[#EAE6DC]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwapWith(rec)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold",
                          swapSource && !isSwapSrc
                            ? "bg-[#C95B2B] text-white"
                            : "bg-[#FDF2EC] text-[#C95B2B]"
                        )}
                      >
                        <ArrowLeftRight className="h-3 w-3" />
                        {isSwapSrc ? "Selected" : swapSource ? "Swap Here" : "Swap"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <MediaItemModal
        item={editing}
        mediaLibrary={payload.mediaLibrary}
        onClose={() => setEditing(null)}
        onSave={handleSaveItem}
        onRestoreDefault={handleRestoreDefault}
        onStartSwap={(item) => setSwapSource(item)}
        onUploadedAsset={handleUploadedAsset}
      />
    </div>
  );
}
