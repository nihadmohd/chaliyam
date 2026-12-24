"use client";

import React, { useMemo, useState } from "react";
import { MapPin, Clock, ExternalLink, Plus, X, CheckCircle2 } from "lucide-react";
import type { CategoryConfigDTO } from "@/lib/db/media-helpers";
import { CategoryIcon } from "@/lib/icons";
import { MediaCardGallery } from "@/components/shared/MediaCardGallery";
import { cn } from "@/lib/utils";

interface TourismItem {
  id: string;
  slug: string;
  name: string;
  spotType: string;
  summary: string;
  description: string;
  highlights: string[];
  bestTime: string | null;
  mapsUrl: string;
  address: string;
  imageUrl: string;
  galleryImages?: string[];
}

export function TourismClient({
  initialItems,
  categoryMap = {},
}: {
  initialItems: TourismItem[];
  categoryMap?: Record<string, CategoryConfigDTO>;
}) {
  const [type, setType] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    spotType: "trip_spot",
    summary: "",
    description: "",
    highlights: "",
    bestTime: "",
    address: "Chaliyam, Kozhikode",
    mapsUrl: "",
  });

  const filtered = useMemo(
    () => initialItems.filter((s) => (type === "all" ? true : s.spotType === type)),
    [initialItems, type]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const res = await fetch("/api/tourism", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) setErr(data.error || "Verified account required to add spots.");
    else setMsg(data.message);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-[#DFDBD2] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C95B2B]">
            GEO / Travel Guide • Coastal Kozhikode
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#112329] sm:text-4xl">
            Chaliyam Tourism, Food &amp; Stays
          </h1>
          <p className="mt-1.5 text-sm text-[#4E626A]">
            Structured visitor guides to Pulimuttu, Hortus Malabaricus, historic Maqams, Malabar tea trails, and nearby riverfront stays.
          </p>
        </div>
        <button
          onClick={() => { setMsg(null); setErr(null); setShowAdd(true); }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#083A44]"
        >
          <Plus className="h-4 w-4" />
          Add Tourism Spot
        </button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { id: "all", label: "Everything" },
          { id: "trip_spot", label: "Trip Spots" },
          { id: "food_spot", label: "Best Food Spots" },
          { id: "stay", label: "Best Stays" },
        ].map((t) => {
          const cfg = t.id !== "all" ? categoryMap[t.id] : undefined;
          return (
            <button
              key={t.id}
              onClick={() => setType(t.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition",
                type === t.id ? "bg-[#0E5A68] text-white" : "border border-[#DFDBD2] bg-white text-[#4E626A]"
              )}
            >
              {cfg && (
                <CategoryIcon
                  iconName={cfg.iconName}
                  iconImageUrl={cfg.iconImageUrl}
                  className="h-3.5 w-3.5"
                />
              )}
              {cfg?.label || t.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {filtered.map((spot) => {
          const cfg = categoryMap[spot.spotType];
          const imgs = Array.from(
            new Set([spot.imageUrl, ...(spot.galleryImages || [])].filter(Boolean))
          );
          return (
            <article
              id={spot.slug}
              key={spot.id}
              className="group overflow-hidden rounded-3xl border border-[#DFDBD2] bg-white shadow-2xs"
            >
              <MediaCardGallery
                images={imgs}
                alt={spot.name}
                heightClass="h-56"
                fallbackIconName={cfg?.iconName}
                fallbackIconImageUrl={cfg?.iconImageUrl}
                fallbackLabel={cfg?.label || spot.spotType.replace(/_/g, " ")}
              >
                <div className="absolute left-4 top-4">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-[#0E5A68] shadow-xs">
                    <CategoryIcon
                      iconName={cfg?.iconName}
                      iconImageUrl={cfg?.iconImageUrl}
                      className="h-3.5 w-3.5"
                    />
                    {cfg?.label || spot.spotType.replace(/_/g, " ")}
                  </span>
                </div>
              </MediaCardGallery>
            <div className="p-5">
              <h2 className="font-display text-2xl font-bold text-[#112329]">{spot.name}</h2>
              <p className="mt-1 text-sm font-medium text-[#0E5A68]">{spot.summary}</p>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4E626A]">{spot.description}</p>
              {spot.highlights.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {spot.highlights.map((h) => (
                    <span key={h} className="rounded-lg bg-[#F7F5F0] px-2.5 py-1 text-xs font-medium text-[#112329]">
                      {h}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0EDE6] pt-3 text-xs text-[#4E626A]">
                <div className="space-y-1">
                  {spot.bestTime && (
                    <p className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#0E5A68]" />
                      {spot.bestTime}
                    </p>
                  )}
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#C95B2B]" />
                    {spot.address}
                  </p>
                </div>
                <a
                  href={spot.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#083A44]"
                >
                  Maps Guide
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </article>
          );
        })}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold">Add Tourism Guide</h2>
                <p className="text-xs text-[#4E626A]">Verified users can submit spots (Admin approval required).</p>
              </div>
              <button onClick={() => setShowAdd(false)} className="rounded-full p-1 hover:bg-[#F7F5F0]"><X className="h-5 w-5" /></button>
            </div>
            {msg ? (
              <div className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="mb-1 h-5 w-5" />
                {msg}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                {err && <p className="rounded-xl bg-rose-50 p-2.5 text-xs text-rose-800">{err}</p>}
                <input required placeholder="Spot Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <select value={form.spotType} onChange={(e) => setForm({ ...form, spotType: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm">
                  <option value="trip_spot">Trip Spot</option>
                  <option value="food_spot">Best Food Spot</option>
                  <option value="stay">Best Stay</option>
                </select>
                <input required placeholder="Short summary *" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <textarea required rows={3} placeholder="Full guide description *" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <input placeholder="Highlights (comma-separated)" value={form.highlights} onChange={(e) => setForm({ ...form, highlights: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <input placeholder="Best time to visit" value={form.bestTime} onChange={(e) => setForm({ ...form, bestTime: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <input required placeholder="Address *" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <button type="submit" className="w-full rounded-xl bg-[#0E5A68] py-2.5 text-sm font-semibold text-white">Submit Spot for Admin Approval</button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
