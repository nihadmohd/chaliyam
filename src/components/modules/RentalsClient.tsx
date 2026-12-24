"use client";

import React, { useMemo, useState } from "react";
import { Phone, MessageCircle, Plus, MapPin, ShieldAlert, X, CheckCircle2 } from "lucide-react";
import { RENTAL_CATEGORIES } from "@/lib/constants";
import type { CategoryConfigDTO } from "@/lib/db/media-helpers";
import { CategoryIcon } from "@/lib/icons";
import { MediaCardGallery } from "@/components/shared/MediaCardGallery";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface RentalItem {
  id: string;
  ownerName: string;
  title: string;
  category: string;
  bookingMode: string;
  description: string;
  dailyRateText: string;
  transmission: string | null;
  fuelType: string | null;
  seats: number | null;
  location: string;
  contactPhone: string;
  contactWhatsapp: string | null;
  images: string[];
}

export function RentalsClient({
  initialItems,
  categoryMap = {},
}: {
  initialItems: RentalItem[];
  categoryMap?: Record<string, CategoryConfigDTO>;
}) {
  const [cat, setCat] = useState("all");
  const [mode, setMode] = useState("all");
  const [showPost, setShowPost] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    ownerName: "",
    title: "",
    category: "car",
    bookingMode: "both",
    dailyRateText: "Direct Quote / Cash on Delivery",
    transmission: "Manual",
    fuelType: "Petrol",
    seats: 5,
    location: "Chaliyam",
    description: "",
    contactPhone: "",
  });

  const filtered = useMemo(
    () =>
      initialItems.filter((r) => {
        if (cat !== "all" && r.category !== cat) return false;
        if (mode !== "all" && r.bookingMode !== mode) return false;
        return true;
      }),
    [initialItems, cat, mode]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/rentals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, seats: Number(form.seats) }),
    });
    const data = await res.json();
    if (res.ok) setMsg(data.message);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-[#DFDBD2] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C95B2B]">
            Direct Deal / Cash on Delivery • No Payment Gateway
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#112329] sm:text-4xl">
            Vehicle &amp; Driver Rentals
          </h1>
          <p className="mt-1.5 text-sm text-[#4E626A]">
            Cars, bikes, scooters, vans, EVs, and male/female acting drivers. Choose vehicle only, driver only, or both.
          </p>
        </div>
        <button
          onClick={() => {
            setMsg(null);
            setShowPost(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#083A44]"
        >
          <Plus className="h-4 w-4" />
          List Vehicle / Driver
        </button>
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          <strong>Direct Deal Policy:</strong> Chaliyam charges zero gateway fee or online deposit on rentals. Negotiate rates, license verification, and handover directly via Call/WhatsApp (Cash or UPI on Delivery).
        </span>
      </div>

      <div className="mt-5 space-y-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setCat("all")}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold",
              cat === "all" ? "bg-[#0E5A68] text-white" : "border border-[#DFDBD2] bg-white text-[#4E626A]"
            )}
          >
            All Categories
          </button>
          {RENTAL_CATEGORIES.map((c) => {
            const cfg = categoryMap[c.id];
            return (
              <button
                key={c.id}
                onClick={() => setCat(c.id)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold",
                  cat === c.id ? "bg-[#0E5A68] text-white" : "border border-[#DFDBD2] bg-white text-[#4E626A]"
                )}
              >
                {cfg && (
                  <CategoryIcon
                    iconName={cfg.iconName}
                    iconImageUrl={cfg.iconImageUrl}
                    className="h-3.5 w-3.5"
                  />
                )}
                {cfg?.label || c.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: "Any Combination" },
            { id: "vehicle_only", label: "Vehicle Only" },
            { id: "driver_only", label: "Driver Only" },
            { id: "both", label: "Vehicle + Driver" },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={cn(
                "rounded-xl px-3 py-1.5 text-xs font-semibold transition",
                mode === m.id ? "bg-[#C95B2B] text-white" : "bg-[#EAE6DC] text-[#112329]"
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="fold-dual-grid mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const cfg = categoryMap[item.category];
          return (
            <article key={item.id} className="group flex flex-col overflow-hidden rounded-2xl border border-[#DFDBD2] bg-white shadow-2xs">
              <MediaCardGallery
                images={item.images}
                alt={item.title}
                heightClass="h-44"
                fallbackIconName={cfg?.iconName}
                fallbackIconImageUrl={cfg?.iconImageUrl}
                fallbackLabel={cfg?.label || item.category.replace(/_/g, " ")}
              >
                <div className="absolute left-3 top-3 flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#0E5A68]">
                    <CategoryIcon
                      iconName={cfg?.iconName}
                      iconImageUrl={cfg?.iconImageUrl}
                      className="h-3 w-3"
                    />
                    {cfg?.label || item.category.replace(/_/g, " ")}
                  </span>
                  <StatusBadge status="featured" label={item.bookingMode.replace(/_/g, " ")} />
                </div>
              </MediaCardGallery>
            <div className="flex flex-1 flex-col p-4">
              <h2 className="text-base font-bold text-[#112329]">{item.title}</h2>
              <p className="text-xs font-medium text-[#0E5A68]">{item.ownerName}</p>
              <p className="mt-2 line-clamp-2 text-xs text-[#4E626A]">{item.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-[#4E626A]">
                {item.transmission && <span className="rounded-md bg-[#F7F5F0] px-2 py-0.5">{item.transmission}</span>}
                {item.fuelType && item.fuelType !== "N/A" && <span className="rounded-md bg-[#F7F5F0] px-2 py-0.5">{item.fuelType}</span>}
                {item.seats && item.seats > 0 ? <span className="rounded-md bg-[#F7F5F0] px-2 py-0.5">{item.seats} Seats</span> : null}
              </div>
              <p className="mt-2.5 inline-flex items-center gap-1 text-xs text-[#4E626A]">
                <MapPin className="h-3.5 w-3.5 text-[#C95B2B]" />
                {item.location}
              </p>
              <p className="mt-2 rounded-xl bg-[#EBF2F3] px-3 py-1.5 text-xs font-semibold text-[#0E5A68]">
                {item.dailyRateText}
              </p>
              <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
                <a href={`tel:${item.contactPhone}`} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#112329] py-2 text-xs font-semibold text-white">
                  <Phone className="h-3.5 w-3.5" />
                  Call Owner
                </a>
                <a
                  href={`https://wa.me/${(item.contactWhatsapp || item.contactPhone).replace(/\D/g, "")}?text=${encodeURIComponent(`Hi ${item.ownerName}, I'd like a direct COD quote for "${item.title}" via Chaliyam.`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Direct Deal
                </a>
              </div>
            </div>
          </article>
          );
        })}
      </div>

      {showPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">Add Rental / Driver Service</h2>
              <button onClick={() => setShowPost(false)} className="rounded-full p-1 hover:bg-[#F7F5F0]"><X className="h-5 w-5" /></button>
            </div>
            {msg ? (
              <div className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="mb-1 h-5 w-5" />
                {msg}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                <input required placeholder="Provider / Driver Name *" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <input required placeholder="Vehicle / Driver Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <div className="grid grid-cols-2 gap-3">
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm">
                    {RENTAL_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                  <select value={form.bookingMode} onChange={(e) => setForm({ ...form, bookingMode: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm">
                    <option value="vehicle_only">Vehicle Only</option>
                    <option value="driver_only">Driver Only</option>
                    <option value="both">Vehicle + Driver</option>
                  </select>
                </div>
                <textarea required rows={3} placeholder="Details, coverage routes, COD terms *" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <div className="grid grid-cols-2 gap-3">
                  <input required placeholder="Location *" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                  <input required placeholder="Phone *" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                </div>
                <button type="submit" className="w-full rounded-xl bg-[#0E5A68] py-2.5 text-sm font-semibold text-white">
                  Submit for Admin Approval
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
