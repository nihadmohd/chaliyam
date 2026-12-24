"use client";

import React, { useMemo, useState } from "react";
import { Bus, Ship, CarTaxiFront, Clock, Edit3, X, CheckCircle2, Info } from "lucide-react";
import { TRANSPORT_TYPES } from "@/lib/constants";
import type { CategoryConfigDTO, SiteMediaSlotDTO } from "@/lib/db/media-helpers";
import { CategoryIcon } from "@/lib/icons";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";

interface ScheduleItem {
  id: string;
  routeName: string;
  serviceType: string;
  origin: string;
  destination: string;
  viaStops: string | null;
  departures: string[];
  frequencyNote: string | null;
  contactInfo: string | null;
}

export function TransportClient({
  initialItems,
  categoryMap = {},
  bannerSlot = null,
}: {
  initialItems: ScheduleItem[];
  categoryMap?: Record<string, CategoryConfigDTO>;
  bannerSlot?: SiteMediaSlotDTO | null;
}) {
  const { user } = useAppStore();
  const [type, setType] = useState("all");
  const [showSuggest, setShowSuggest] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({
    routeName: "",
    serviceType: "ksrtc",
    origin: "Yaaram Bus Stop, Chaliyam",
    destination: "",
    viaStops: "",
    departures: "06:30 AM, 08:15 AM, 10:00 AM",
    frequencyNote: "",
    contactInfo: "",
  });

  const filtered = useMemo(
    () => initialItems.filter((t) => (type === "all" ? true : t.serviceType === type)),
    [initialItems, type]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/transport", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) setErr(data.error || "Verified account required to submit schedule edits.");
    else setMsg(data.message);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-3xl border border-[#DFDBD2] bg-white p-6 shadow-2xs lg:grid-cols-12">
        <div className={bannerSlot?.imageUrl ? "lg:col-span-7" : "lg:col-span-12"}>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C95B2B]">
            Live Regional Timetables
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#112329] sm:text-4xl">
            Chaliyam Transport &amp; Ferry Charts
          </h1>
          <p className="mt-2 text-sm text-[#4E626A]">
            Verified departure tables for KSRTC, government &amp; private buses, the Beypore Jankar car ferry, boat jetty, auto stand, and taxis.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={() => {
                setMsg(null);
                setErr(null);
                setShowSuggest(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#083A44]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Propose Time Chart Edit (Verified Users)
            </button>
          </div>
        </div>
        {bannerSlot?.imageUrl && (
          <div className="lg:col-span-5">
            <img
              src={bannerSlot.imageUrl}
              alt={bannerSlot.altText || "Chaliyam ferry jetty and coastal harbour morning"}
              className="aspect-[16/9] w-full rounded-2xl object-cover"
            />
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#EBF2F3] px-4 py-2.5 text-xs text-[#083A44]">
        <Info className="h-4 w-4 shrink-0" />
        <span>
          <strong>No Hardcoded Prices Policy:</strong> Fares change seasonally — please confirm ticket rates directly with bus conductors, the Jankar jetty desk, or taxi drivers.
        </span>
      </div>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
        <button
          onClick={() => setType("all")}
          className={cn(
            "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold",
            type === "all" ? "bg-[#0E5A68] text-white" : "border border-[#DFDBD2] bg-white text-[#4E626A]"
          )}
        >
          All Transit Modes
        </button>
        {TRANSPORT_TYPES.map((t) => {
          const cfg = categoryMap[t.id];
          return (
            <button
              key={t.id}
              onClick={() => setType(t.id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold",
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

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        {filtered.map((item) => {
          const isBoat = item.serviceType === "jankar_boat" || item.serviceType === "jetty";
          const isCab = item.serviceType === "taxi" || item.serviceType === "auto_stand";
          const Icon = isBoat ? Ship : isCab ? CarTaxiFront : Bus;
          const cfg = categoryMap[item.serviceType];
          return (
            <article key={item.id} className="rounded-2xl border border-[#DFDBD2] bg-white p-5 shadow-2xs">
              <div className="flex items-start gap-3">
                <div className={cn("rounded-xl p-2.5", isBoat ? "bg-sky-50 text-sky-700" : isCab ? "bg-amber-50 text-amber-800" : "bg-[#EBF2F3] text-[#0E5A68]")}>
                  {cfg ? (
                    <CategoryIcon
                      iconName={cfg.iconName}
                      iconImageUrl={cfg.iconImageUrl}
                      className="h-5 w-5"
                    />
                  ) : (
                    <Icon className="h-5 w-5" />
                  )}
                </div>
                <div className="flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#C95B2B]">
                    {item.serviceType.replace(/_/g, " ")}
                  </span>
                  <h2 className="text-base font-bold text-[#112329]">{item.routeName}</h2>
                  <p className="text-xs text-[#4E626A]">
                    <strong className="text-[#112329]">{item.origin}</strong> →{" "}
                    <strong className="text-[#112329]">{item.destination}</strong>
                  </p>
                  {item.viaStops && (
                    <p className="mt-0.5 text-[11px] text-[#4E626A]">Via: {item.viaStops}</p>
                  )}
                </div>
              </div>
              <div className="mt-4">
                <p className="mb-2 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#0E5A68]">
                  <Clock className="h-3.5 w-3.5" />
                  Departure Times
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {item.departures.map((d, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg bg-[#F7F5F0] px-2.5 py-1 font-mono-num text-xs font-semibold text-[#112329] ring-1 ring-[#EAE6DC]"
                    >
                      {d}
                    </span>
                  ))}
                </div>
              </div>
              {item.frequencyNote && (
                <p className="mt-3 text-xs text-[#4E626A]">{item.frequencyNote}</p>
              )}
              {item.contactInfo && (
                <p className="mt-2 text-[11px] font-semibold text-[#0E5A68]">{item.contactInfo}</p>
              )}
            </article>
          );
        })}
      </div>

      {showSuggest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold">Submit Schedule Update</h2>
                <p className="text-xs text-[#4E626A]">
                  {user ? `Signed in as ${user.role}.` : "Requires Verified User or Admin login."} Edits require Admin approval.
                </p>
              </div>
              <button onClick={() => setShowSuggest(false)} className="rounded-full p-1 hover:bg-[#F7F5F0]"><X className="h-5 w-5" /></button>
            </div>
            {msg ? (
              <div className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="mb-1 h-5 w-5" />
                {msg}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                {err && <p className="rounded-xl bg-rose-50 p-2.5 text-xs text-rose-800">{err}</p>}
                <input required placeholder="Route Name *" value={form.routeName} onChange={(e) => setForm({ ...form, routeName: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <select value={form.serviceType} onChange={(e) => setForm({ ...form, serviceType: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm">
                  {TRANSPORT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <input required placeholder="Origin *" value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                  <input required placeholder="Destination *" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                </div>
                <input placeholder="Via stops" value={form.viaStops} onChange={(e) => setForm({ ...form, viaStops: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <textarea required rows={3} placeholder="Departures (comma or newline separated) *" value={form.departures} onChange={(e) => setForm({ ...form, departures: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 font-mono-num text-xs" />
                <input placeholder="Notes (no hardcoded fares)" value={form.frequencyNote} onChange={(e) => setForm({ ...form, frequencyNote: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <button type="submit" className="w-full rounded-xl bg-[#0E5A68] py-2.5 text-sm font-semibold text-white">
                  Submit Timetable for Admin Review
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
