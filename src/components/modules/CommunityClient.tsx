"use client";

import React, { useMemo, useState } from "react";
import { Users, Calendar, Phone, Mail, Plus, X, CheckCircle2 } from "lucide-react";
import type { CategoryConfigDTO } from "@/lib/db/media-helpers";
import { CategoryIcon } from "@/lib/icons";
import { MediaCardGallery } from "@/components/shared/MediaCardGallery";
import { PhotoFallbackModal } from "@/components/shared/PhotoFallbackModal";
import { cn } from "@/lib/utils";

interface CommunityItem {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  wardOrArea: string;
  meetingSchedule: string | null;
  contactPhone: string | null;
  members: Array<{ name: string; role: string; phone?: string }>;
  events: Array<{ title: string; date: string; location?: string }>;
  imageUrl: string;
  galleryImages?: string[];
}

export function CommunityClient({
  initialItems,
  categoryMap = {},
}: {
  initialItems: CommunityItem[];
  categoryMap?: Record<string, CategoryConfigDTO>;
}) {
  const [catFilter, setCatFilter] = useState("all");
  const [showAdd, setShowAdd] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [photoTarget, setPhotoTarget] = useState<{ open: boolean; id: string; name: string }>({
    open: false,
    id: "",
    name: "",
  });
  const [form, setForm] = useState({
    name: "",
    category: "club",
    wardOrArea: "Chaliyam",
    meetingSchedule: "",
    contactPhone: "",
    description: "",
    eventTitle: "",
    eventDate: "",
  });

  const filtered = useMemo(
    () => initialItems.filter((c) => (catFilter === "all" ? true : c.category === catFilter)),
    [initialItems, catFilter]
  );

  const communityCategories = useMemo(() => {
    const keys = Object.keys(categoryMap);
    if (keys.length > 0) return keys;
    return ["club", "kudumbashree", "political_party", "team", "trust", "education", "religious"];
  }, [categoryMap]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/communities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (res.ok) setMsg(data.message);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-[#DFDBD2] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C95B2B]">
            Civic &amp; Cultural Hub
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#112329] sm:text-4xl">
            Chaliyam Communities &amp; Clubs
          </h1>
          <p className="mt-1.5 text-sm text-[#4E626A]">
            Dedicated hubs for clubs, Kudumbashree collectives, political offices, trusts, and local teams — with member directories, event updates, and email photo fallback.
          </p>
        </div>
        <button
          onClick={() => { setMsg(null); setShowAdd(true); }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#083A44]"
        >
          <Plus className="h-4 w-4" />
          Register Community
        </button>
      </div>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setCatFilter("all")}
          className={cn(
            "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
            catFilter === "all" ? "bg-[#0E5A68] text-white" : "border border-[#DFDBD2] bg-white text-[#4E626A]"
          )}
        >
          All Groups
        </button>
        {communityCategories.map((catKey) => {
          const cfg = categoryMap[catKey];
          return (
            <button
              key={catKey}
              onClick={() => setCatFilter(catKey)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
                catFilter === catKey ? "bg-[#0E5A68] text-white" : "border border-[#DFDBD2] bg-white text-[#4E626A]"
              )}
            >
              {cfg && (
                <CategoryIcon
                  iconName={cfg.iconName}
                  iconImageUrl={cfg.iconImageUrl}
                  className="h-3.5 w-3.5"
                />
              )}
              {cfg?.label || catKey.replace(/_/g, " ")}
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {filtered.map((c) => {
          const cfg = categoryMap[c.category];
          const imgs = Array.from(
            new Set([c.imageUrl, ...(c.galleryImages || [])].filter(Boolean))
          );
          return (
            <article key={c.id} className="group overflow-hidden rounded-3xl border border-[#DFDBD2] bg-white shadow-2xs">
              <MediaCardGallery
                images={imgs}
                alt={c.name}
                heightClass="h-48"
                fallbackIconName={cfg?.iconName}
                fallbackIconImageUrl={cfg?.iconImageUrl}
                fallbackLabel={cfg?.label || c.category.replace(/_/g, " ")}
                darkGradientOverlay
              >
                <div className="absolute bottom-4 left-4 right-4 text-white">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#C95B2B] px-2.5 py-0.5 text-[11px] font-semibold">
                    <CategoryIcon
                      iconName={cfg?.iconName}
                      iconImageUrl={cfg?.iconImageUrl}
                      className="h-3 w-3"
                    />
                    {cfg?.label || c.category.replace(/_/g, " ")}
                  </span>
                  <h2 className="font-display mt-1.5 text-2xl font-bold">{c.name}</h2>
                  <p className="text-xs text-[#DCE7E9]">{c.wardOrArea}</p>
                </div>
              </MediaCardGallery>
            <div className="space-y-4 p-5">
              <p className="text-sm leading-relaxed text-[#4E626A]">{c.description}</p>
              {c.meetingSchedule && (
                <p className="text-xs font-medium text-[#0E5A68]">
                  <strong>Schedule:</strong> {c.meetingSchedule}
                </p>
              )}

              {c.members.length > 0 && (
                <div>
                  <h3 className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#112329]">
                    <Users className="h-3.5 w-3.5 text-[#0E5A68]" />
                    Key Members
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {c.members.map((m, idx) => (
                      <div key={idx} className="rounded-xl bg-[#F7F5F0] px-3 py-2 text-xs">
                        <div className="font-bold text-[#112329]">{m.name}</div>
                        <div className="text-[#C95B2B]">{m.role}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {c.events.length > 0 && (
                <div>
                  <h3 className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#112329]">
                    <Calendar className="h-3.5 w-3.5 text-[#C95B2B]" />
                    Upcoming Events
                  </h3>
                  <div className="space-y-2">
                    {c.events.map((ev, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE6DC] px-3 py-2 text-xs">
                        <div>
                          <div className="font-bold text-[#112329]">{ev.title}</div>
                          {ev.location && <div className="text-[#4E626A]">{ev.location}</div>}
                        </div>
                        <span className="shrink-0 rounded-lg bg-[#EBF2F3] px-2 py-1 font-mono-num text-[11px] font-semibold text-[#0E5A68]">
                          {ev.date}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-[#F0EDE6] pt-3">
                {c.contactPhone && (
                  <a href={`tel:${c.contactPhone}`} className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-3.5 py-2 text-xs font-semibold text-white">
                    <Phone className="h-3.5 w-3.5" />
                    Call Desk
                  </a>
                )}
                <button
                  onClick={() => setPhotoTarget({ open: true, id: c.id, name: c.name })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDBD2] bg-[#FDF2EC] px-3.5 py-2 text-xs font-semibold text-[#C95B2B]"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Submit Photos (Email Fallback)
                </button>
              </div>
            </div>
          </article>
          );
        })}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">Register Community Page</h2>
              <button onClick={() => setShowAdd(false)} className="rounded-full p-1 hover:bg-[#F7F5F0]"><X className="h-5 w-5" /></button>
            </div>
            {msg ? (
              <div className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="mb-1 h-5 w-5" />
                {msg}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                <input required placeholder="Community / Club Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <div className="grid grid-cols-2 gap-3">
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm">
                    <option value="club">Club</option>
                    <option value="kudumbashree">Kudumbashree</option>
                    <option value="political_party">Political Party Office</option>
                    <option value="team">Local Team</option>
                    <option value="trust">Trust / Foundation</option>
                    <option value="education">Education Group</option>
                  </select>
                  <input required placeholder="Ward / Area *" value={form.wardOrArea} onChange={(e) => setForm({ ...form, wardOrArea: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                </div>
                <textarea required rows={3} placeholder="Description & mission *" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <div className="grid grid-cols-2 gap-3">
                  <input placeholder="Meeting schedule" value={form.meetingSchedule} onChange={(e) => setForm({ ...form, meetingSchedule: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                  <input placeholder="Contact phone" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                </div>
                <button type="submit" className="w-full rounded-xl bg-[#0E5A68] py-2.5 text-sm font-semibold text-white">Submit for Admin Approval</button>
              </form>
            )}
          </div>
        </div>
      )}

      <PhotoFallbackModal
        open={photoTarget.open}
        onClose={() => setPhotoTarget((p) => ({ ...p, open: false }))}
        entityType="community"
        entityId={photoTarget.id}
        entityName={photoTarget.name}
      />
    </div>
  );
}
