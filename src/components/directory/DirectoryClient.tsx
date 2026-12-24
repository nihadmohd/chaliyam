"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  MapPin,
  Phone,
  Plus,
  ExternalLink,
  Mail,
  X,
  CheckCircle2,
  Star,
  Megaphone,
} from "lucide-react";
import { DIRECTORY_CATEGORIES, PHOTO_FALLBACK_EMAIL } from "@/lib/constants";
import type { CategoryConfigDTO } from "@/lib/db/media-helpers";
import type { ShopAdDTO } from "@/lib/db/ads-helpers";
import { CategoryIcon } from "@/lib/icons";
import { MediaCardGallery } from "@/components/shared/MediaCardGallery";
import { PhotoFallbackModal } from "@/components/shared/PhotoFallbackModal";
import { AdInquiryModal } from "@/components/shared/AdInquiryModal";
import { cn } from "@/lib/utils";

interface DirItem {
  id: string;
  slug: string;
  name: string;
  category: string;
  subCategory: string | null;
  description: string;
  landmark: string | null;
  address: string;
  phone: string | null;
  whatsapp: string | null;
  googleMapsUrl: string;
  mainImage: string;
  galleryImages: string[];
  services: string[];
  products: string[];
  isFeatured: boolean;
}

export function DirectoryClient({
  initialItems,
  categoryMap = {},
  featuredAds = [],
  adInquiryEmail = PHOTO_FALLBACK_EMAIL,
  adRateCardText,
}: {
  initialItems: DirItem[];
  categoryMap?: Record<string, CategoryConfigDTO>;
  featuredAds?: ShopAdDTO[];
  adInquiryEmail?: string;
  adRateCardText?: string;
}) {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [category, setCategory] = useState("All");
  const [showCreate, setShowCreate] = useState(false);
  const [adModalOpen, setAdModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    id: string;
    name: string;
    message: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [photoModal, setPhotoModal] = useState<{ open: boolean; id: string; name: string }>({
    open: false,
    id: "",
    name: "",
  });

  const [form, setForm] = useState({
    name: "",
    category: DIRECTORY_CATEGORIES[0] as string,
    subCategory: "",
    description: "",
    address: "",
    landmark: "",
    googleMapsUrl: "",
    phone: "",
    whatsapp: "",
    operatingHours: "08:00 AM - 09:00 PM",
    services: "",
    products: "",
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialItems.filter((item) => {
      if (category !== "All" && item.category !== category) return false;
      if (!q) return true;
      return [
        item.name,
        item.category,
        item.subCategory || "",
        item.description,
        item.landmark || "",
        item.services.join(" "),
        item.products.join(" "),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [initialItems, query, category]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/directory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not submit listing.");
      } else {
        setSubmitResult({ id: data.id, name: form.name, message: data.message });
      }
    } catch {
      setErrorMsg("Network error submitting business page.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#DFDBD2] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C95B2B]">
            Hyper-Local Directory • MEO Indexed
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#112329] sm:text-4xl">
            Chaliyam Shops &amp; Landmarks
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#4E626A]">
            {initialItems.length} verified pages spanning supermarkets, pharmacies, clinics, bakeries,
            schools, banks, masjids, marine gear, bunk shops, and civic landmarks.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() =>
              setPhotoModal({ open: true, id: "new-listing", name: "Existing Chaliyam Business" })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDBD2] bg-white px-4 py-2.5 text-sm font-medium text-[#112329] hover:bg-[#EBF2F3]"
          >
            <Mail className="h-4 w-4 text-[#C95B2B]" />
            Email Photos Fallback
          </button>
          <button
            onClick={() => {
              setSubmitResult(null);
              setErrorMsg(null);
              setShowCreate(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#083A44]"
          >
            <Plus className="h-4 w-4" />
            Add Business Page
          </button>
        </div>
      </div>

      {/* Search + Categories */}
      <div className="mt-6 space-y-4">
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#DFDBD2] bg-white px-4 py-2.5 shadow-2xs">
          <Search className="h-5 w-5 text-[#0E5A68]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by shop name, service, landmark (e.g. UHHSS, Jan Aushadhi, Choice Bakery, Bunk)..."
            className="w-full bg-transparent text-sm text-[#112329] placeholder:text-[#6E8087] focus:outline-none"
          />
          {query && (
            <button onClick={() => setQuery("")} className="rounded-full p-1 hover:bg-[#F7F5F0]">
              <X className="h-4 w-4 text-[#4E626A]" />
            </button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2">
          {["All", ...DIRECTORY_CATEGORIES].map((cat) => {
            const cfg = cat !== "All" ? categoryMap[cat] : undefined;
            return (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
                  category === cat
                    ? "bg-[#0E5A68] text-white"
                    : "border border-[#DFDBD2] bg-white text-[#4E626A] hover:border-[#0E5A68]/40 hover:text-[#112329]"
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

      <p className="mt-4 text-xs font-medium text-[#4E626A]">
        Showing <strong className="text-[#112329]">{filtered.length}</strong> of {initialItems.length} verified places
      </p>

      {/* Sponsored Shop Advertisements + Designated Ad Inquiry Banner */}
      <div className="mt-4 rounded-2xl border border-[#C95B2B]/25 bg-gradient-to-r from-[#FDF2EC] via-white to-[#EBF2F3]/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#8A3B18]">
            <Megaphone className="h-4 w-4 text-[#C95B2B]" />
            <span>
              {featuredAds.length > 0
                ? "Sponsored Chaliyam Shop Spotlights"
                : "Shop Advertisement Spaces Open — Promote Your Shop in Chaliyam Directory"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAdModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C95B2B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#A9491F]"
          >
            <Mail className="h-3.5 w-3.5" />
            Email Admin to Place Ad
          </button>
        </div>
        {featuredAds.length > 0 && (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {featuredAds.map((ad) => (
              <Link
                key={ad.id}
                href={`/directory/${ad.listingSlug}`}
                className="flex items-center gap-3 rounded-xl border border-[#DFDBD2] bg-white p-3 transition hover:border-[#C95B2B]/50 hover:shadow-xs"
              >
                {ad.imageUrl && (
                  <img
                    src={ad.imageUrl}
                    alt={ad.headline}
                    className="h-14 w-16 shrink-0 rounded-lg object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase text-[#C95B2B]">
                    Sponsored • {ad.listingName}
                  </span>
                  <p className="truncate text-xs font-bold text-[#112329]">{ad.headline}</p>
                  <p className="line-clamp-1 text-[11px] text-[#4E626A]">{ad.description}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[#DFDBD2] bg-white p-12 text-center">
          <p className="font-display text-xl font-semibold text-[#112329]">No matching places found</p>
          <p className="mt-1 text-sm text-[#4E626A]">
            Try clearing your filter or submit this business for Admin review.
          </p>
        </div>
      ) : (
        <div className="fold-dual-grid mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const cfg = categoryMap[item.category];
            const cardImgs = item.mainImage
              ? [item.mainImage, ...item.galleryImages.filter((g) => g && g !== item.mainImage)]
              : item.galleryImages.filter(Boolean);
            return (
              <article
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#DFDBD2] bg-white shadow-2xs transition hover:-translate-y-0.5 hover:border-[#0E5A68]/40 hover:shadow-md"
              >
                <Link href={`/directory/${item.slug}`} className="block">
                  <MediaCardGallery
                    images={cardImgs}
                    alt={item.name}
                    heightClass="h-44"
                    fallbackIconName={cfg?.iconName}
                    fallbackIconImageUrl={cfg?.iconImageUrl}
                    fallbackLabel={cfg?.label || item.category}
                  >
                    <div className="absolute left-3 top-3 flex gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#0E5A68]">
                        <CategoryIcon
                          iconName={cfg?.iconName}
                          iconImageUrl={cfg?.iconImageUrl}
                          className="h-3 w-3"
                        />
                        {cfg?.label || item.category}
                      </span>
                      {item.isFeatured && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#C95B2B] px-2 py-0.5 text-[10px] font-semibold text-white">
                          <Star className="h-2.5 w-2.5 fill-current" />
                          Featured
                        </span>
                      )}
                    </div>
                  </MediaCardGallery>
                </Link>
              <div className="flex flex-1 flex-col p-4">
                <Link href={`/directory/${item.slug}`}>
                  <h2 className="text-base font-bold text-[#112329] group-hover:text-[#0E5A68]">
                    {item.name}
                  </h2>
                </Link>
                {item.subCategory && (
                  <p className="text-[11px] font-medium text-[#C95B2B]">{item.subCategory}</p>
                )}
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#4E626A]">
                  {item.description}
                </p>
                <div className="mt-3 flex items-center gap-1.5 text-xs text-[#4E626A]">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0E5A68]" />
                  <span className="truncate">{item.landmark || item.address}</span>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#F0EDE6] pt-3 mt-4">
                  <div className="flex gap-1.5">
                    {item.phone && (
                      <a
                        href={`tel:${item.phone}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#F7F5F0] px-2.5 py-1.5 text-xs font-medium text-[#112329] hover:bg-[#EBF2F3]"
                      >
                        <Phone className="h-3 w-3 text-[#0E5A68]" />
                        Call
                      </a>
                    )}
                    <a
                      href={item.googleMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#F7F5F0] px-2.5 py-1.5 text-xs font-medium text-[#112329] hover:bg-[#EBF2F3]"
                    >
                      Map
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <Link
                    href={`/directory/${item.slug}`}
                    className="text-xs font-bold text-[#0E5A68] hover:underline"
                  >
                    Open Page →
                  </Link>
                </div>
              </div>
            </article>
            );
          })}
        </div>
      )}

      {/* Create Business Page Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#DFDBD2] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#112329]">
                  Create a Chaliyam Directory Page
                </h2>
                <p className="mt-1 text-xs text-[#4E626A]">
                  Workflow: Submitted pages enter <code className="font-mono-num">pending_review</code> until approved by an Admin.
                </p>
              </div>
              <button
                onClick={() => setShowCreate(false)}
                className="rounded-full p-1.5 hover:bg-[#F7F5F0]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {submitResult ? (
              <div className="mt-6 rounded-2xl bg-emerald-50 p-5 text-emerald-900 ring-1 ring-emerald-200">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-5 w-5" />
                  Submitted for Review!
                </div>
                <p className="mt-2 text-sm">{submitResult.message}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      setPhotoModal({ open: true, id: submitResult.id, name: submitResult.name })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#C95B2B] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Send Photos via Email Fallback
                  </button>
                  <button
                    onClick={() => setShowCreate(false)}
                    className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#112329] ring-1 ring-[#DFDBD2]"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {errorMsg && (
                  <p className="sm:col-span-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                    {errorMsg}
                  </p>
                )}
                <label className="text-xs font-semibold text-[#112329]">
                  Business / Club Name *
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm focus:border-[#0E5A68] focus:outline-none"
                  />
                </label>
                <label className="text-xs font-semibold text-[#112329]">
                  Category *
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm focus:border-[#0E5A68] focus:outline-none"
                  >
                    {DIRECTORY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-[#112329]">
                  Sub-Category
                  <input
                    value={form.subCategory}
                    onChange={(e) => setForm({ ...form, subCategory: e.target.value })}
                    placeholder="e.g. Coolbar & Bakery"
                    className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs font-semibold text-[#112329]">
                  Landmark
                  <input
                    value={form.landmark}
                    onChange={(e) => setForm({ ...form, landmark: e.target.value })}
                    placeholder="e.g. Near Yaaram Bus Stop"
                    className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  />
                </label>
                <label className="sm:col-span-2 text-xs font-semibold text-[#112329]">
                  Full Address *
                  <input
                    required
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Street, Chaliyam, Kozhikode, Kerala 673301"
                    className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  />
                </label>
                <label className="sm:col-span-2 text-xs font-semibold text-[#112329]">
                  Description *
                  <textarea
                    required
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs font-semibold text-[#112329]">
                  Google Maps Link
                  <input
                    value={form.googleMapsUrl}
                    onChange={(e) => setForm({ ...form, googleMapsUrl: e.target.value })}
                    placeholder="https://maps.google.com/..."
                    className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs font-semibold text-[#112329]">
                  Operating Hours
                  <input
                    value={form.operatingHours}
                    onChange={(e) => setForm({ ...form, operatingHours: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs font-semibold text-[#112329]">
                  Phone
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 ..."
                    className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs font-semibold text-[#112329]">
                  WhatsApp Number
                  <input
                    value={form.whatsapp}
                    onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                    placeholder="919847..."
                    className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs font-semibold text-[#112329]">
                  Services (comma-separated)
                  <input
                    value={form.services}
                    onChange={(e) => setForm({ ...form, services: e.target.value })}
                    placeholder="Home Delivery, Custom Orders"
                    className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs font-semibold text-[#112329]">
                  Products (comma-separated)
                  <input
                    value={form.products}
                    onChange={(e) => setForm({ ...form, products: e.target.value })}
                    placeholder="Groceries, Fresh Fish, Snacks"
                    className="mt-1 w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm"
                  />
                </label>

                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FDF2EC] p-3 text-xs text-[#8A3B18]">
                  <span>Direct photo upload offline or failed?</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPhotoModal({
                        open: true,
                        id: "pending-upload",
                        name: form.name || "New Chaliyam Business",
                      })
                    }
                    className="font-bold underline"
                  >
                    Open Email Fallback Instructions →
                  </button>
                </div>

                <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="rounded-xl px-4 py-2 text-sm font-medium text-[#4E626A] hover:bg-[#F7F5F0]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-[#0E5A68] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#083A44] disabled:opacity-60"
                  >
                    {submitting ? "Submitting..." : "Submit for Admin Review"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <PhotoFallbackModal
        open={photoModal.open}
        onClose={() => setPhotoModal((p) => ({ ...p, open: false }))}
        entityType="directory"
        entityId={photoModal.id}
        entityName={photoModal.name}
      />

      <AdInquiryModal
        open={adModalOpen}
        onClose={() => setAdModalOpen(false)}
        listingId="directory-spotlight"
        listingName="Chaliyam Shop Directory Spotlight"
        listingSlug=""
        inquiryEmail={adInquiryEmail}
        rateCardText={adRateCardText}
      />
    </div>
  );
}
