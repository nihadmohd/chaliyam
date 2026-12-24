"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Search,
  Store,
  Calculator,
  ShoppingBag,
  Briefcase,
  Car,
  Bus,
  Compass,
  Users,
  MapPin,
  ArrowRight,
  ChevronDown,
  ShieldCheck,
  WifiOff,
  Check,
  Clock,
  Sparkles,
  UserCheck,
  Megaphone,
  Mail,
} from "lucide-react";
import { CHALIYAM_FAQS, PHOTO_FALLBACK_EMAIL } from "@/lib/constants";
import type { CategoryConfigDTO, SiteMediaSlotDTO } from "@/lib/db/media-helpers";
import type { ShopAdDTO } from "@/lib/db/ads-helpers";
import { CategoryIcon } from "@/lib/icons";
import { MediaCardGallery } from "@/components/shared/MediaCardGallery";
import { AdInquiryModal } from "@/components/shared/AdInquiryModal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn, formatInr } from "@/lib/utils";

interface HomeProps {
  featuredListings: Array<{
    id: string;
    slug: string;
    name: string;
    category: string;
    subCategory: string | null;
    landmark: string | null;
    description: string;
    mainImage: string;
    galleryImages: string[];
    googleMapsUrl: string;
  }>;
  transportPreview: Array<{
    id: string;
    routeName: string;
    serviceType: string;
    origin: string;
    destination: string;
    departures: string[];
  }>;
  tourismPreview: Array<{
    id: string;
    slug: string;
    name: string;
    spotType: string;
    summary: string;
    imageUrl: string;
  }>;
  prominentPeople: Array<{
    id: string;
    fullName: string;
    prominentTitle: string | null;
    ward: string | null;
    bio: string | null;
    avatarUrl: string | null;
  }>;
  plans: Array<{
    id: string;
    name: string;
    description: string;
    priceInr: number;
    billingCycle: string;
    features: string[];
    isDefaultTrial: boolean;
    trialDays: number;
  }>;
  counts: {
    directory: number;
    marketplace: number;
    jobs: number;
    rentals: number;
    communities: number;
    posSkus: number;
  };
  freePlatformOverride: boolean;
  siteSlots: Record<string, SiteMediaSlotDTO>;
  hubCategories: Record<string, CategoryConfigDTO>;
  dirCategories: Record<string, CategoryConfigDTO>;
  tourismCategories: Record<string, CategoryConfigDTO>;
  featuredAds?: ShopAdDTO[];
  adInquiryEmail?: string;
  adRateCardText?: string;
}

const HUB_TILES = [
  { href: "/directory", label: "Shop Directory", sub: "Verified local pages & maps", icon: Store, color: "bg-[#EBF2F3] text-[#0E5A68]" },
  { href: "/pos", label: "Offline POS", sub: "Barcode, GST & outbox sync", icon: Calculator, color: "bg-[#FDF2EC] text-[#C95B2B]" },
  { href: "/marketplace", label: "Marketplace", sub: "Direct P2P & B2C deals", icon: ShoppingBag, color: "bg-emerald-50 text-emerald-700" },
  { href: "/jobs", label: "Job Portal", sub: "Part-time, full-time & WFH", icon: Briefcase, color: "bg-sky-50 text-sky-700" },
  { href: "/rentals", label: "Rentals", sub: "Vehicles & drivers (COD)", icon: Car, color: "bg-amber-50 text-amber-800" },
  { href: "/transport", label: "Time Charts", sub: "KSRTC, buses & Jankar", icon: Bus, color: "bg-indigo-50 text-indigo-700" },
  { href: "/tourism", label: "Tourism", sub: "Pulimuttu, food & stays", icon: Compass, color: "bg-teal-50 text-teal-800" },
  { href: "/community", label: "Communities", sub: "Clubs, Kudumbashree & hub", icon: Users, color: "bg-rose-50 text-rose-700" },
];

export function HomeClient({
  featuredListings,
  transportPreview,
  tourismPreview,
  prominentPeople,
  plans,
  counts,
  freePlatformOverride,
  siteSlots,
  hubCategories,
  dirCategories,
  tourismCategories,
  featuredAds = [],
  adInquiryEmail = PHOTO_FALLBACK_EMAIL,
  adRateCardText,
}: HomeProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [adModalOpen, setAdModalOpen] = useState(false);
  const heroSlot = siteSlots.home_hero;
  const posSpotlightSlot = siteSlots.home_pos_spotlight;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(query.trim() ? `/directory?q=${encodeURIComponent(query.trim())}` : "/directory");
  };

  return (
    <div className="w-full">
      {/* FULL-BLEED EDITORIAL HERO */}
      <section className="relative overflow-hidden border-b border-[#DFDBD2] bg-[#082A33] text-white">
        <div className="absolute inset-0">
          {heroSlot?.imageUrl && (
            <img
              src={heroSlot.imageUrl}
              alt={heroSlot.altText || "Chaliyam Pulimuttu breakwater where the Chaliyar river meets the Arabian Sea"}
              className="h-full w-full object-cover object-center opacity-55"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#082A33] via-[#082A33]/70 to-[#082A33]/40" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:pb-24 lg:pt-20">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="max-w-3xl"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-[#E6F4F5] backdrop-blur-sm">
              <MapPin className="h-3.5 w-3.5 text-[#F2A679]" />
              <span>Chaliyam • Kadalundi • Kozhikode, Kerala 673301</span>
            </div>

            <h1 className="font-display mt-5 text-3xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Every shop, boat, job &amp; community in Chaliyam — in one living hub.
            </h1>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#DCE7E9] sm:text-lg">
              A self-sustaining hyper-local platform uniting {counts.directory}+ verified local businesses,
              an offline-first GST POS billing engine, P2P marketplace, KSRTC &amp; Jankar ferry
              timetables, vehicle rentals, tourism guides, and civic governance.
            </p>

            {/* Instant Search Bar */}
            <form
              onSubmit={handleSearch}
              className="mt-7 flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-2xl sm:flex-row sm:items-center"
            >
              <div className="flex flex-1 items-center gap-2.5 px-3 py-1.5">
                <Search className="h-5 w-5 shrink-0 text-[#0E5A68]" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Beevis, Choice Bakery, pharmacy, UHHSS, harbour..."
                  className="w-full bg-transparent text-sm text-[#112329] placeholder:text-[#6E8087] focus:outline-none sm:text-base"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0E5A68] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#083A44]"
              >
                Explore Directory
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Quick CTA Actions */}
            <div className="mt-6 flex flex-wrap items-center gap-3 text-xs font-semibold sm:text-sm">
              <Link
                href="/pos"
                className="inline-flex items-center gap-2 rounded-xl bg-[#C95B2B] px-4 py-2.5 text-white shadow-sm transition hover:bg-[#B04B20]"
              >
                <WifiOff className="h-4 w-4" />
                Launch Offline POS Terminal
              </Link>
              <Link
                href="/transport"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                <Clock className="h-4 w-4" />
                Bus &amp; Jankar Timings
              </Link>
              <Link
                href="/auth"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-transparent px-4 py-2.5 text-white transition hover:bg-white/10"
              >
                <ShieldCheck className="h-4 w-4 text-[#7FD1C8]" />
                Register (7-Day Free Trial)
              </Link>
            </div>
          </motion.div>

          {/* Compact Live Ecosystem Metrics Strip */}
          <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "Verified Places", value: `${counts.directory}` },
              { label: "Marketplace", value: `${counts.marketplace}` },
              { label: "Active Jobs", value: `${counts.jobs}` },
              { label: "Rentals & Drivers", value: `${counts.rentals}` },
              { label: "Communities", value: `${counts.communities}` },
              { label: "POS Demo SKUs", value: `${counts.posSkus}` },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-md"
              >
                <div className="font-mono-num text-2xl font-bold text-white">{s.value}</div>
                <div className="text-xs text-[#C7D8DC]">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* QUICK ECOSYSTEM HUBS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeading
          eyebrow="Digital Ecosystem"
          title="Eight integrated workspaces built for Chaliyam"
          description="Zero reliance on scattered apps — browse local services, bill customers offline, trade directly, check river ferries, and coordinate community groups."
        />
        <div className="fold-dual-grid mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HUB_TILES.map((tile, idx) => (
            <motion.div
              key={tile.href}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.35, delay: idx * 0.04 }}
            >
              <Link
                href={tile.href}
                className="group flex h-full flex-col justify-between rounded-2xl border border-[#DFDBD2] bg-white p-5 shadow-2xs transition hover:-translate-y-0.5 hover:border-[#0E5A68]/40 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl", tile.color)}>
                    {hubCategories[tile.href] ? (
                      <CategoryIcon
                        iconName={hubCategories[tile.href].iconName}
                        iconImageUrl={hubCategories[tile.href].iconImageUrl}
                        className="h-5 w-5"
                      />
                    ) : (
                      <tile.icon className="h-5 w-5" />
                    )}
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#8FA0A6] transition group-hover:translate-x-1 group-hover:text-[#0E5A68]" />
                </div>
                <div className="mt-4">
                  <h3 className="text-base font-bold text-[#112329]">
                    {hubCategories[tile.href]?.label || tile.label}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#4E626A]">{tile.sub}</p>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* FEATURED DIRECTORY */}
      <section className="border-y border-[#DFDBD2] bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading
            eyebrow="Featured Locations"
            title="Verified shops, clinics, schools & landmarks"
            description="Every entry ships with its own unique URL, Google Maps pin, operating hours, contact details, and local schema markup."
            action={
              <Link
                href="/directory"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#083A44]"
              >
                Browse all {counts.directory} places
                <ArrowRight className="h-4 w-4" />
              </Link>
            }
          />
          <div className="fold-dual-grid mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featuredListings.slice(0, 6).map((item) => {
              const catCfg = dirCategories[item.category];
              const cardImgs = item.mainImage
                ? [item.mainImage, ...item.galleryImages.filter((g) => g && g !== item.mainImage)]
                : item.galleryImages.filter(Boolean);
              return (
                <Link
                  key={item.id}
                  href={`/directory/${item.slug}`}
                  className="group overflow-hidden rounded-2xl border border-[#DFDBD2] bg-[#F7F5F0] transition hover:-translate-y-0.5 hover:border-[#0E5A68]/40 hover:shadow-lg"
                >
                  <MediaCardGallery
                    images={cardImgs}
                    alt={item.name}
                    heightClass="h-44"
                    fallbackIconName={catCfg?.iconName}
                    fallbackIconImageUrl={catCfg?.iconImageUrl}
                    fallbackLabel={item.category}
                  >
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#0E5A68] shadow-xs">
                      <CategoryIcon
                        iconName={catCfg?.iconName}
                        iconImageUrl={catCfg?.iconImageUrl}
                        className="h-3 w-3"
                      />
                      {item.category}
                    </span>
                  </MediaCardGallery>
                  <div className="p-4">
                    <h3 className="text-base font-bold text-[#112329] group-hover:text-[#0E5A68]">
                      {item.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#4E626A]">
                      {item.description}
                    </p>
                    <div className="mt-3 flex items-center justify-between text-xs text-[#4E626A]">
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C95B2B]" />
                        {item.landmark || "Chaliyam"}
                      </span>
                      <span className="font-semibold text-[#0E5A68]">View page →</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* SPONSORED SHOP ADVERTISEMENTS + DESIGNATED AD INQUIRY */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        <div className="rounded-3xl border border-[#C95B2B]/25 bg-gradient-to-r from-[#FDF2EC] via-white to-[#EBF2F3]/60 p-5 shadow-2xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C95B2B] text-white">
                <Megaphone className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#C95B2B]">
                  Shop Advertisements
                </span>
                <h2 className="font-display text-xl font-bold text-[#112329]">
                  {featuredAds.length > 0
                    ? "Featured Promotions from Chaliyam Shops"
                    : "Designated Ad Space for Chaliyam Shop Owners"}
                </h2>
                <p className="text-xs text-[#4E626A]">
                  {adRateCardText || "Promote your shop offers on your directory page and across Chaliyam. Email the Super Admin to inquire."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAdModalOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#C95B2B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#A9491F]"
            >
              <Mail className="h-3.5 w-3.5" />
              Email Admin to Place Ad
            </button>
          </div>
          {featuredAds.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featuredAds.slice(0, 6).map((ad) => (
                <Link
                  key={ad.id}
                  href={`/directory/${ad.listingSlug}`}
                  className="flex items-center gap-3 rounded-2xl border border-[#DFDBD2] bg-white p-3.5 transition hover:border-[#C95B2B]/50 hover:shadow-sm"
                >
                  {ad.imageUrl && (
                    <img
                      src={ad.imageUrl}
                      alt={ad.headline}
                      className="h-16 w-20 shrink-0 rounded-xl object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-bold uppercase text-[#C95B2B]">
                      Sponsored • {ad.listingName}
                    </span>
                    <h3 className="truncate text-sm font-bold text-[#112329]">{ad.headline}</h3>
                    <p className="line-clamp-2 text-xs text-[#4E626A]">{ad.description}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* OFFLINE-FIRST POS SPOTLIGHT */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid grid-cols-1 items-center gap-8 overflow-hidden rounded-3xl border border-[#0E5A68]/20 bg-gradient-to-br from-[#0A3B45] to-[#0E5A68] p-6 text-white shadow-xl sm:p-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-[#C8EAEF]">
              <Sparkles className="h-3.5 w-3.5" />
              RetailEasy / Gofrugal-Grade Architecture
            </span>
            <h2 className="font-display mt-4 text-3xl font-bold leading-tight sm:text-4xl">
              Offline-First GST POS built for coastal shops &amp; supermarkets.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#D8E9EC] sm:text-base">
              Keep billing even when mobile data drops. Sales commit instantly to IndexedDB with
              unique idempotency keys (<code className="rounded bg-white/15 px-1.5 py-0.5 font-mono-num text-xs">client_sale_id + tenant_id</code>)
              and sync cleanly through the Outbox queue on reconnect.
            </p>
            <div className="mt-6 grid grid-cols-1 gap-2.5 text-sm sm:grid-cols-2">
              {[
                "Keyboard-first counter (zero mouse)",
                "Barcode scan burst & SVG printer",
                "Weighing scale integration (loose kg/g)",
                "Split Cash / UPI / Card / Loyalty",
                "Hold Bill park & resume queue",
                "GSTR-1, GSTR-3B & ITC Purchase Ledger",
                "Batch expiry & low-stock alerts",
                "WhatsApp, SMS & PDF invoice export",
              ].map((feat) => (
                <div key={feat} className="flex items-center gap-2 text-[#EBF6F7]">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C95B2B] text-white">
                    <Check className="h-3 w-3" />
                  </span>
                  <span className="text-xs sm:text-sm">{feat}</span>
                </div>
              ))}
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/pos"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#083A44] shadow-sm transition hover:bg-[#F7F5F0]"
              >
                Open Live POS Terminal
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Multi-Tenant Admin Controls
              </Link>
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-white/20 bg-white/10 p-2 backdrop-blur-sm">
              {posSpotlightSlot?.imageUrl && (
                <img
                  src={posSpotlightSlot.imageUrl}
                  alt={posSpotlightSlot.altText || "Modern Kerala supermarket checkout powered by Chaliyam Offline POS"}
                  className="aspect-[16/10] w-full rounded-xl object-cover"
                />
              )}
              <div className={cn("grid grid-cols-3 gap-2 text-center text-xs", posSpotlightSlot?.imageUrl && "mt-3")}>
                <div className="rounded-xl bg-black/25 p-2.5">
                  <div className="font-mono-num text-sm font-bold">IndexedDB</div>
                  <div className="text-[10px] text-[#C8EAEF]">Instant Save</div>
                </div>
                <div className="rounded-xl bg-black/25 p-2.5">
                  <div className="font-mono-num text-sm font-bold">Outbox</div>
                  <div className="text-[10px] text-[#C8EAEF]">Idempotent Sync</div>
                </div>
                <div className="rounded-xl bg-black/25 p-2.5">
                  <div className="font-mono-num text-sm font-bold">GST Ready</div>
                  <div className="text-[10px] text-[#C8EAEF]">GSTR-1 &amp; 3B</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TRANSPORT PULSE + TOURISM SPLIT */}
      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="rounded-3xl border border-[#DFDBD2] bg-white p-6 shadow-2xs lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C95B2B]">
                  Transit Pulse
                </p>
                <h2 className="font-display mt-1 text-2xl font-bold text-[#112329]">
                  Buses &amp; Jankar Ferry
                </h2>
              </div>
              <Link href="/transport" className="text-xs font-semibold text-[#0E5A68] hover:underline">
                Full Chart →
              </Link>
            </div>
            <div className="mt-5 space-y-3">
              {transportPreview.map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl border border-[#EAE6DC] bg-[#F7F5F0] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#112329]">{t.routeName}</span>
                    <StatusBadge status="verified" label={t.serviceType.replace(/_/g, " ")} />
                  </div>
                  <p className="mt-1 text-xs text-[#4E626A]">
                    {t.origin} → {t.destination}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {t.departures.slice(0, 4).map((d, i) => (
                      <span
                        key={i}
                        className="rounded-md bg-white px-2 py-0.5 font-mono-num text-[11px] font-medium text-[#0E5A68] ring-1 ring-[#DFDBD2]"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[11px] text-[#4E626A]">
              No hardcoded ticket fares — confirm current rates directly at KSRTC, bus, or jetty counters.
            </p>
          </div>

          <div className="lg:col-span-7">
            <SectionHeading
              eyebrow="Coastal Guide"
              title="Discover Chaliyam & nearby escapes"
              description="From Pulimuttu sunsets and Hortus Malabaricus flora to evening Malabar tea trails."
              action={
                <Link href="/tourism" className="text-sm font-semibold text-[#0E5A68] hover:underline">
                  All Guides →
                </Link>
              }
            />
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {tourismPreview.map((spot) => {
                const tCfg = tourismCategories[spot.spotType];
                return (
                  <Link
                    key={spot.id}
                    href={`/tourism#${spot.slug}`}
                    className="group overflow-hidden rounded-2xl border border-[#DFDBD2] bg-white shadow-2xs transition hover:shadow-md"
                  >
                    <MediaCardGallery
                      images={spot.imageUrl ? [spot.imageUrl] : []}
                      alt={spot.name}
                      heightClass="h-36"
                      fallbackIconName={tCfg?.iconName}
                      fallbackIconImageUrl={tCfg?.iconImageUrl}
                      fallbackLabel={tCfg?.label || spot.spotType.replace(/_/g, " ")}
                    />
                    <div className="p-4">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#C95B2B]">
                        <CategoryIcon
                          iconName={tCfg?.iconName}
                          iconImageUrl={tCfg?.iconImageUrl}
                          className="h-3 w-3"
                        />
                        {tCfg?.label || spot.spotType.replace(/_/g, " ")}
                      </span>
                      <h3 className="mt-0.5 text-sm font-bold text-[#112329] group-hover:text-[#0E5A68]">
                        {spot.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-[#4E626A]">{spot.summary}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* PROMINENT FIGURES */}
      <section className="border-y border-[#DFDBD2] bg-[#EBF2F3]/60 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading
            eyebrow="People & Governance"
            title="Prominent figures serving Chaliyam"
            description="Highlighted grid featuring ward members, coastal policing, Kudumbashree leaders, educators, and healthcare professionals."
            action={
              <Link href="/people" className="text-sm font-semibold text-[#0E5A68] hover:underline">
                View People &amp; Freelancers →
              </Link>
            }
          />
          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {prominentPeople.map((p) => (
              <div
                key={p.id}
                className="flex flex-col rounded-2xl border border-[#0E5A68]/15 bg-white p-4 shadow-2xs"
              >
                {p.avatarUrl ? (
                  <img
                    src={p.avatarUrl}
                    alt={p.fullName}
                    className="h-11 w-11 rounded-xl object-cover ring-1 ring-[#0E5A68]/20"
                  />
                ) : (
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0E5A68] text-sm font-bold text-white">
                    {p.fullName
                      .split(" ")
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join("")}
                  </div>
                )}
                <h3 className="mt-3 text-sm font-bold text-[#112329]">{p.fullName}</h3>
                <p className="text-xs font-semibold text-[#C95B2B]">
                  {p.prominentTitle || "Community Leader"}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#4E626A]">
                  <UserCheck className="h-3 w-3 text-[#0E5A68]" />
                  {p.ward || "Chaliyam"}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SUBSCRIPTION PLANS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeading
          eyebrow="Transparent Ecosystem Plans"
          title={
            freePlatformOverride
              ? "Everything is currently 100% FREE"
              : "Start with a 7-day free trial — zero lock-in"
          }
          description="Plans are dynamically managed from the Super Admin Control Panel with a one-click Free Platform toggle."
        />
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={cn(
                "flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-2xs",
                plan.isDefaultTrial
                  ? "border-[#0E5A68] ring-2 ring-[#0E5A68]/15"
                  : "border-[#DFDBD2]"
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[#112329]">{plan.name}</h3>
                  {plan.isDefaultTrial && <StatusBadge status="featured" label="Default Trial" />}
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="font-mono-num text-3xl font-bold text-[#112329]">
                    {freePlatformOverride || plan.priceInr === 0 ? "₹0" : formatInr(plan.priceInr)}
                  </span>
                  <span className="text-xs text-[#4E626A]">
                    / {freePlatformOverride ? "free override" : plan.billingCycle}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#4E626A]">{plan.description}</p>
                <ul className="mt-4 space-y-2 text-xs text-[#112329]">
                  {plan.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0E5A68]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/auth"
                className={cn(
                  "mt-6 inline-flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-xs font-semibold transition",
                  plan.isDefaultTrial
                    ? "bg-[#0E5A68] text-white hover:bg-[#083A44]"
                    : "bg-[#F7F5F0] text-[#112329] hover:bg-[#EBF2F3]"
                )}
              >
                {plan.trialDays > 0 ? `Start ${plan.trialDays}-Day Free Trial` : "Register Account"}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* AEO / GEO / VSEO FAQ SECTION */}
      <section className="mx-auto max-w-4xl px-4 pb-8 sm:px-6">
        <SectionHeading
          eyebrow="Answers & Voice Search Guide (AEO / VSEO)"
          title="Frequently asked questions about Chaliyam"
          description="Direct, factual guidance structured for locals, travelers, search engines, and AI assistants."
        />
        <div className="mt-6 space-y-3">
          {CHALIYAM_FAQS.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-[#DFDBD2] bg-white"
              >
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-[#112329] sm:text-base"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={cn("h-4.5 w-4.5 shrink-0 text-[#0E5A68] transition", isOpen && "rotate-180")}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-[#EAE6DC] bg-[#FAF9F6] px-5 py-4 text-sm leading-relaxed text-[#4E626A]">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <AdInquiryModal
        open={adModalOpen}
        onClose={() => setAdModalOpen(false)}
        listingId="homepage-spotlight"
        listingName="Chaliyam Homepage Shop Ad Spot"
        listingSlug=""
        inquiryEmail={adInquiryEmail}
        rateCardText={adRateCardText}
      />
    </div>
  );
}
