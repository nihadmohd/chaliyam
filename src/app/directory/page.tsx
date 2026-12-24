import React from "react";
import type { Metadata } from "next";
import { getApprovedDirectoryListings } from "@/lib/db/public-queries";
import { getGlobalSettings } from "@/lib/db/helpers";
import { getCategoryConfigMap } from "@/lib/db/media-helpers";
import { getActiveFeaturedAds } from "@/lib/db/ads-helpers";
import { DirectoryClient } from "@/components/directory/DirectoryClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chaliyam Directory — 76+ Shops, Pharmacies, Schools, Banks & Landmarks",
  description:
    "Browse verified supermarkets, bakeries, medical stores, clinics, schools, masjids, banks, bunk shops, and businesses in Chaliyam, Kozhikode with Google Maps links and hours.",
};

export default async function DirectoryPage() {
  const [items, categoryMap, featuredAds, settings] = await Promise.all([
    getApprovedDirectoryListings(),
    getCategoryConfigMap("directory"),
    getActiveFeaturedAds("directory"),
    getGlobalSettings(),
  ]);

  return (
    <DirectoryClient
      initialItems={items}
      categoryMap={categoryMap}
      featuredAds={featuredAds}
      adInquiryEmail={settings.adInquiryEmail}
      adRateCardText={settings.adRateCardText}
    />
  );
}
