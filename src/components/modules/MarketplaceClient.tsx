"use client";

import React, { useMemo, useState } from "react";
import { Search, Plus, Phone, MessageCircle, MapPin, ShieldCheck, X, CheckCircle2 } from "lucide-react";
import { MARKETPLACE_CATEGORIES } from "@/lib/constants";
import type { CategoryConfigDTO } from "@/lib/db/media-helpers";
import { CategoryIcon } from "@/lib/icons";
import { MediaCardGallery } from "@/components/shared/MediaCardGallery";
import { cn, formatInr } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface MarketItem {
  id: string;
  slug: string;
  sellerName: string;
  title: string;
  description: string;
  category: string;
  priceInr: number;
  isNegotiable: boolean;
  condition: string;
  location: string;
  contactPhone: string;
  contactWhatsapp: string | null;
  images: string[];
}

export function MarketplaceClient({
  initialItems,
  categoryMap = {},
}: {
  initialItems: MarketItem[];
  categoryMap?: Record<string, CategoryConfigDTO>;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [showPost, setShowPost] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: MARKETPLACE_CATEGORIES[0] as string,
    priceInr: 1000,
    isNegotiable: true,
    condition: "used" as "new" | "like_new" | "used" | "refurbished",
    location: "Chaliyam Town",
    sellerName: "",
    contactPhone: "",
    contactWhatsapp: "",
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialItems.filter((m) => {
      if (category !== "All" && m.category !== category) return false;
      if (!q) return true;
      return `${m.title} ${m.description} ${m.location} ${m.sellerName}`.toLowerCase().includes(q);
    });
  }, [initialItems, query, category]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, priceInr: Number(form.priceInr) }),
    });
    const data = await res.json();
    if (!res.ok) setErr(data.error || "Failed to post item.");
    else setMsg(data.message);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-[#DFDBD2] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C95B2B]">
            Direct P2P &amp; B2C • Zero Middlemen
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#112329] sm:text-4xl">
            Chaliyam Marketplace
          </h1>
          <p className="mt-1.5 text-sm text-[#4E626A]">
            Contact sellers directly via Call or WhatsApp. Every listing undergoes strict Admin approval before going live.
          </p>
        </div>
        <button
          onClick={() => {
            setMsg(null);
            setErr(null);
            setShowPost(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#083A44]"
        >
          <Plus className="h-4 w-4" />
          List an Item
        </button>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <div className="flex items-center gap-2 rounded-2xl border border-[#DFDBD2] bg-white px-4 py-2.5">
          <Search className="h-4.5 w-4.5 text-[#0E5A68]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search scooters, furniture, books, fishing nets, homemade food..."
            className="w-full bg-transparent text-sm focus:outline-none"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {["All", ...MARKETPLACE_CATEGORIES].map((cat) => {
            const cfg = cat !== "All" ? categoryMap[cat] : undefined;
            return (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
                  category === cat ? "bg-[#0E5A68] text-white" : "border border-[#DFDBD2] bg-white text-[#4E626A]"
                )}
              >
                {cfg && (
                  <CategoryIcon
                    iconName={cfg.iconName}
                    iconImageUrl={cfg.iconImageUrl}
                    className="h-3.5 w-3.5"
                  />
                )}
                {cfg?.label || cat}
              </button>
            );
          })}
        </div>
      </div>

      <div className="fold-dual-grid mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => {
          const cfg = categoryMap[item.category];
          return (
            <article
              key={item.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#DFDBD2] bg-white shadow-2xs transition hover:shadow-md"
            >
              <MediaCardGallery
                images={item.images}
                alt={item.title}
                heightClass="h-48"
                fallbackIconName={cfg?.iconName}
                fallbackIconImageUrl={cfg?.iconImageUrl}
                fallbackLabel={cfg?.label || item.category}
              >
                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#0E5A68]">
                  <CategoryIcon
                    iconName={cfg?.iconName}
                    iconImageUrl={cfg?.iconImageUrl}
                    className="h-3 w-3"
                  />
                  {cfg?.label || item.category}
                </span>
                <span className="absolute right-3 top-3">
                  <StatusBadge status="info" label={item.condition.replace(/_/g, " ")} />
                </span>
              </MediaCardGallery>
            <div className="flex flex-1 flex-col p-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono-num text-xl font-bold text-[#112329]">
                  {formatInr(item.priceInr)}
                </span>
                {item.isNegotiable && (
                  <span className="text-[11px] font-medium text-emerald-700">Negotiable</span>
                )}
              </div>
              <h2 className="mt-1 text-base font-bold text-[#112329]">{item.title}</h2>
              <p className="mt-1.5 line-clamp-2 text-xs text-[#4E626A]">{item.description}</p>
              <div className="mt-3 flex items-center justify-between text-[11px] text-[#4E626A]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-[#C95B2B]" />
                  {item.location}
                </span>
                <span className="inline-flex items-center gap-1 text-[#0E5A68]">
                  <ShieldCheck className="h-3 w-3" />
                  {item.sellerName}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#F0EDE6] pt-3">
                <a
                  href={`tel:${item.contactPhone}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F7F5F0] py-2 text-xs font-semibold text-[#112329] hover:bg-[#EBF2F3]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#0E5A68]" />
                  Call Seller
                </a>
                <a
                  href={`https://wa.me/${(item.contactWhatsapp || item.contactPhone).replace(/\D/g, "")}?text=${encodeURIComponent(`Hi, is "${item.title}" listed on Chaliyam Marketplace still available?`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              </div>
            </div>
          </article>
          );
        })}
      </div>

      {showPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold">Post on Marketplace</h2>
                <p className="text-xs text-[#4E626A]">Requires Admin approval before appearing live.</p>
              </div>
              <button onClick={() => setShowPost(false)} className="rounded-full p-1 hover:bg-[#F7F5F0]">
                <X className="h-5 w-5" />
              </button>
            </div>
            {msg ? (
              <div className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="mb-1 h-5 w-5" />
                {msg}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                {err && <p className="rounded-xl bg-rose-50 p-2.5 text-xs text-rose-800">{err}</p>}
                <input
                  required
                  placeholder="Item title *"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  >
                    {MARKETPLACE_CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <input
                    required
                    type="number"
                    min={0}
                    placeholder="Price (INR) *"
                    value={form.priceInr}
                    onChange={(e) => setForm({ ...form, priceInr: Number(e.target.value) })}
                    className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={form.condition}
                    onChange={(e) =>
                      setForm({ ...form, condition: e.target.value as typeof form.condition })
                    }
                    className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  >
                    <option value="new">New</option>
                    <option value="like_new">Like New</option>
                    <option value="used">Used</option>
                    <option value="refurbished">Refurbished</option>
                  </select>
                  <input
                    required
                    placeholder="Location in Chaliyam *"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  />
                </div>
                <textarea
                  required
                  rows={3}
                  placeholder="Describe item condition, pickup point, and details *"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Your name / shop *"
                    value={form.sellerName}
                    onChange={(e) => setForm({ ...form, sellerName: e.target.value })}
                    className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  />
                  <input
                    required
                    placeholder="Phone / WhatsApp *"
                    value={form.contactPhone}
                    onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                    className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#0E5A68] py-2.5 text-sm font-semibold text-white hover:bg-[#083A44]"
                >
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
