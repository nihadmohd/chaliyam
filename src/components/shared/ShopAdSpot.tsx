"use client";

import React, { useState } from "react";
import { ExternalLink, Mail, Megaphone, Sparkles } from "lucide-react";
import type { ShopAdDTO } from "@/lib/db/ads-helpers";
import { AdInquiryModal } from "./AdInquiryModal";

interface ShopAdSpotProps {
  listingId: string;
  listingName: string;
  listingSlug: string;
  activeAd: ShopAdDTO | null;
  inquiryEmail: string;
  rateCardText?: string;
  showEmptySlot?: boolean;
}

export function ShopAdSpot({
  listingId,
  listingName,
  listingSlug,
  activeAd,
  inquiryEmail,
  rateCardText,
  showEmptySlot = true,
}: ShopAdSpotProps) {
  const [modalOpen, setModalOpen] = useState(false);

  if (!activeAd && !showEmptySlot) return null;

  return (
    <>
      {activeAd ? (
        <section className="overflow-hidden rounded-2xl border-2 border-[#C95B2B]/30 bg-gradient-to-br from-[#FDF2EC] via-white to-[#EBF2F3]/50 shadow-xs">
          <div className="grid grid-cols-1 items-center gap-4 p-4 sm:grid-cols-12 sm:p-5">
            {activeAd.imageUrl && (
              <div className="overflow-hidden rounded-xl border border-[#DFDBD2] sm:col-span-4">
                <img
                  src={activeAd.imageUrl}
                  alt={activeAd.headline}
                  className="aspect-[16/10] h-full w-full object-cover"
                />
              </div>
            )}
            <div className={activeAd.imageUrl ? "sm:col-span-8" : "sm:col-span-12"}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#C95B2B] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  <Sparkles className="h-3 w-3" />
                  Sponsored Shop Advertisement
                </span>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="text-[11px] font-semibold text-[#0E5A68] hover:underline"
                >
                  Book / Update Ad via Email →
                </button>
              </div>
              <h3 className="font-display mt-2 text-xl font-bold text-[#112329]">
                {activeAd.headline}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E626A] sm:text-sm">
                {activeAd.description}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {activeAd.ctaUrl ? (
                  <a
                    href={activeAd.ctaUrl}
                    target={activeAd.ctaUrl.startsWith("http") ? "_blank" : undefined}
                    rel={activeAd.ctaUrl.startsWith("http") ? "noopener noreferrer" : undefined}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2 text-xs font-semibold text-white hover:bg-[#083A44]"
                  >
                    {activeAd.ctaLabel}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <span className="inline-flex items-center rounded-xl bg-[#0E5A68] px-4 py-2 text-xs font-semibold text-white">
                    {activeAd.ctaLabel}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border-2 border-dashed border-[#0E5A68]/30 bg-[#F7F5F0] p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF2F3] text-[#0E5A68]">
                <Megaphone className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#C95B2B]">
                  Designated Shop Advertisement Space
                </span>
                <h3 className="text-sm font-bold text-[#112329]">
                  Own {listingName}? Display your advertisement &amp; promotions here
                </h3>
                <p className="mt-0.5 text-xs text-[#4E626A]">
                  {rateCardText || "Reserve this dedicated ad banner for special offers, festive deals, or product launches."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#083A44]"
            >
              <Mail className="h-3.5 w-3.5" />
              Email Admin to Place Ad
            </button>
          </div>
        </section>
      )}

      <AdInquiryModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        listingId={listingId}
        listingName={listingName}
        listingSlug={listingSlug}
        inquiryEmail={inquiryEmail}
        rateCardText={rateCardText}
      />
    </>
  );
}
