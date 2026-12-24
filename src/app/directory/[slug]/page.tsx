import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin, Phone, MessageCircle, Clock, ExternalLink, CheckCircle2, Mail } from "lucide-react";
import {
  getApprovedDirectoryBySlug,
  getRelatedDirectoryListings,
} from "@/lib/db/public-queries";
import { getGlobalSettings } from "@/lib/db/helpers";
import { getCategoryConfigMap, getSiteMediaSlotMap } from "@/lib/db/media-helpers";
import { getActiveAdForListing } from "@/lib/db/ads-helpers";
import { evaluatePosAccess } from "@/lib/pos/access";
import { getSession } from "@/lib/security";
import { SITE_URL, buildPhotoFallbackMailto } from "@/lib/constants";
import { CategoryIcon } from "@/lib/icons";
import { ShopAdSpot } from "@/components/shared/ShopAdSpot";
import { JsonLd } from "@/components/seo/JsonLd";
import { SmartBackButton } from "@/components/ui/SmartBackButton";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = await getApprovedDirectoryBySlug(slug);
  if (!item) return { title: "Listing Not Found" };
  const slots = await getSiteMediaSlotMap();
  const ogFallback = slots.og_default?.imageUrl || "/images/chaliyam-hero.jpg";
  const ogImg = item.mainImage || item.galleryImages[0] || ogFallback;
  return {
    title: `${item.name} — ${item.category} in Chaliyam`,
    description: `${item.description} Address: ${item.address}.`,
    openGraph: {
      title: `${item.name} | Chaliyam Directory`,
      description: item.description,
      url: `${SITE_URL}/directory/${item.slug}`,
      images: [{ url: ogImg, alt: item.name }],
    },
  };
}

export default async function DirectoryDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = await getApprovedDirectoryBySlug(slug);
  if (!item) notFound();

  const [settings, activeAd, session, catMap, siteSlots, related] = await Promise.all([
    getGlobalSettings(),
    getActiveAdForListing(item.id),
    getSession(),
    getCategoryConfigMap("directory"),
    getSiteMediaSlotMap(),
    getRelatedDirectoryListings(item.category, item.slug, 3),
  ]);
  const posAccess = await evaluatePosAccess(session);
  const canLaunchStorePos =
    posAccess.allowed &&
    (posAccess.isAdmin ||
      (item.tenantId !== null && posAccess.tenantId === item.tenantId) ||
      posAccess.listings.some((l) => l.id === item.id));
  const posHref = posAccess.isAdmin ? `/pos?directoryId=${encodeURIComponent(item.id)}` : "/pos";
  const catConfig = catMap[item.category];
  const heroImg = item.mainImage || item.galleryImages[0] || "";
  const allGallery = Array.from(
    new Set([item.mainImage, ...item.galleryImages].filter((u): u is string => Boolean(u)))
  );
  const ogFallback = siteSlots.og_default?.imageUrl || "/images/chaliyam-hero.jpg";
  const schemaImage = (heroImg || ogFallback).startsWith("http")
    ? heroImg || ogFallback
    : `${SITE_URL}${heroImg || ogFallback}`;

  const fallback = buildPhotoFallbackMailto("directory", item.id, item.name);

  const schema = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: item.name,
    description: item.description,
    url: `${SITE_URL}/directory/${item.slug}`,
    image: schemaImage,
    telephone: item.phone || undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: item.address,
      addressLocality: "Chaliyam, Kozhikode",
      addressRegion: "Kerala",
      postalCode: "673301",
      addressCountry: "IN",
    },
    geo:
      item.lat && item.lng
        ? {
            "@type": "GeoCoordinates",
            latitude: item.lat,
            longitude: item.lng,
          }
        : undefined,
    hasMap: item.googleMapsUrl,
  };

  const dayLabels: Record<string, string> = {
    mon: "Monday",
    tue: "Tuesday",
    wed: "Wednesday",
    thu: "Thursday",
    fri: "Friday",
    sat: "Saturday",
    sun: "Sunday",
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <JsonLd data={schema} />

      <div className="mb-5 flex items-center justify-between gap-2">
        <SmartBackButton fallbackHref="/directory" label="Back to Directory" />
        <Link href="/directory" className="text-xs font-semibold text-[#0E5A68] hover:underline">
          All Chaliyam Locations
        </Link>
      </div>

      {/* Hero Photo & Core Card */}
      <div className="overflow-hidden rounded-3xl border border-[#DFDBD2] bg-white shadow-sm">
        <div className="relative h-64 w-full bg-gradient-to-br from-[#082A33] via-[#0E5A68] to-[#112329] sm:h-80">
          {heroImg && (
            <img
              src={heroImg}
              alt={item.name}
              className="h-full w-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#082A33]/85 via-[#082A33]/20 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 text-white">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C95B2B] px-3 py-1 text-xs font-semibold">
                <CategoryIcon
                  iconName={catConfig?.iconName}
                  iconImageUrl={catConfig?.iconImageUrl}
                  className="h-3.5 w-3.5"
                />
                {catConfig?.label || item.category}
              </span>
              {item.isVerified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold backdrop-blur-sm">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#7FD1C8]" />
                  Verified Chaliyam Entity
                </span>
              )}
            </div>
            <h1 className="font-display mt-2.5 text-3xl font-bold sm:text-4xl">{item.name}</h1>
            {item.subCategory && (
              <p className="text-sm text-[#DCE7E9]">{item.subCategory}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 p-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <section>
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C95B2B]">
                About
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#112329] sm:text-base">
                {item.description}
              </p>
            </section>

            {allGallery.length > 1 && (
              <section>
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0E5A68]">
                  Photo Gallery ({allGallery.length})
                </h2>
                <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {allGallery.map((imgUrl, idx) => (
                    <div
                      key={`${imgUrl}-${idx}`}
                      className="overflow-hidden rounded-2xl border border-[#DFDBD2] bg-[#F7F5F0]"
                    >
                      <img
                        src={imgUrl}
                        alt={`${item.name} photo ${idx + 1}`}
                        className="aspect-[4/3] h-full w-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </section>
            )}

            {item.services.length > 0 && (
              <section>
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0E5A68]">
                  Services Offered
                </h2>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {item.services.map((s) => (
                    <span
                      key={s}
                      className="rounded-xl bg-[#EBF2F3] px-3 py-1.5 text-xs font-semibold text-[#0E5A68]"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {item.products.length > 0 && (
              <section>
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0E5A68]">
                  Categorized Products / Highlights
                </h2>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {item.products.map((p) => (
                    <span
                      key={p}
                      className="rounded-xl border border-[#DFDBD2] bg-[#F7F5F0] px-3 py-1.5 text-xs font-medium text-[#112329]"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </section>
            )}

            <section>
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0E5A68]">
                Operating Hours
              </h2>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {Object.entries(item.operatingHours).map(([day, hrs]) => (
                  <div
                    key={day}
                    className="flex items-center justify-between rounded-xl bg-[#F7F5F0] px-3 py-2 text-xs"
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#112329]">
                      <Clock className="h-3.5 w-3.5 text-[#0E5A68]" />
                      {dayLabels[day] || day}
                    </span>
                    <span className="text-[#4E626A]">{hrs}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Designated Shop Advertisement Space */}
            <ShopAdSpot
              listingId={item.id}
              listingName={item.name}
              listingSlug={item.slug}
              activeAd={activeAd}
              inquiryEmail={settings.adInquiryEmail}
              rateCardText={settings.adRateCardText}
              showEmptySlot={settings.showEmptyAdSlots}
            />

            {/* Photo Upload Fallback Strip */}
            <section className="rounded-2xl border border-[#C95B2B]/25 bg-[#FDF2EC] p-4">
              <h3 className="text-sm font-bold text-[#8A3B18]">
                Own {item.name}? Add Interior &amp; Updated Photos
              </h3>
              <p className="mt-1 text-xs text-[#8A3B18]/90">
                Email photos to <strong>intobusyness@gmail.com</strong> with the exact subject line{" "}
                <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono-num text-[11px]">
                  {fallback.subject}
                </code>{" "}
                for manual admin attachment.
              </p>
              <a
                href={fallback.mailtoUrl}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#C95B2B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#A9491F]"
              >
                <Mail className="h-3.5 w-3.5" />
                Email Photos to Admin
              </a>
            </section>
          </div>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-[#DFDBD2] bg-[#F7F5F0] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#4E626A]">
                NAP &amp; Direct Contact
              </h3>
              <p className="mt-3 flex items-start gap-2 text-sm text-[#112329]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C95B2B]" />
                <span>{item.address}</span>
              </p>
              {item.phone && (
                <a
                  href={`tel:${item.phone}`}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0E5A68] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#083A44]"
                >
                  <Phone className="h-4 w-4" />
                  {item.phone}
                </a>
              )}
              {item.whatsapp && (
                <a
                  href={`https://wa.me/${item.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Hello ${item.name}, I found you on Chaliyam (chaliyam.vercel.app).`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp Direct
                </a>
              )}
              <a
                href={item.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-[#DFDBD2] bg-white px-4 py-2.5 text-sm font-semibold text-[#112329] hover:bg-[#EBF2F3]"
              >
                Open Google Maps
                <ExternalLink className="h-4 w-4" />
              </a>
              {canLaunchStorePos && (
                <Link
                  href={posHref}
                  className="mt-3 block rounded-xl bg-[#112329] px-4 py-2.5 text-center text-xs font-semibold text-white hover:bg-[#0E5A68]"
                >
                  Launch Store Offline POS Terminal →
                </Link>
              )}
            </div>

            {item.lat && item.lng && (
              <div className="rounded-2xl border border-[#DFDBD2] bg-white p-3">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#4E626A]">
                  Coordinates • Chaliyam, Kozhikode
                </p>
                <p className="font-mono-num text-xs text-[#112329]">
                  Lat {item.lat} • Lng {item.lng}
                </p>
                <div className="mt-2 overflow-hidden rounded-xl border border-[#DFDBD2]">
                  <iframe
                    title={`Map for ${item.name}`}
                    src={`https://maps.google.com/maps?q=${item.lat},${item.lng}&z=16&output=embed`}
                    className="h-48 w-full"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* Related Listings */}
      {related.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-2xl font-bold text-[#112329]">
            More in {item.category}
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {related.map((r) => (
              <Link
                key={r.id}
                href={`/directory/${r.slug}`}
                className="rounded-2xl border border-[#DFDBD2] bg-white p-4 transition hover:border-[#0E5A68]/40 hover:shadow-sm"
              >
                <h3 className="text-sm font-bold text-[#112329]">{r.name}</h3>
                <p className="mt-1 text-xs text-[#4E626A]">{r.landmark || "Chaliyam"}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
