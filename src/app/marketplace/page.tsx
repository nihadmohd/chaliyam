import React from "react";
import type { Metadata } from "next";
import { getApprovedMarketplaceItems } from "@/lib/db/public-queries";
import { getCategoryConfigMap } from "@/lib/db/media-helpers";
import { MarketplaceClient } from "@/components/modules/MarketplaceClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hyper-Local Marketplace — Buy & Sell Direct in Chaliyam",
  description:
    "Peer-to-peer and business-to-consumer marketplace in Chaliyam with zero middlemen. Every listing is admin-approved before going live.",
};

export default async function MarketplacePage() {
  const [items, categoryMap] = await Promise.all([
    getApprovedMarketplaceItems(),
    getCategoryConfigMap("marketplace"),
  ]);

  return <MarketplaceClient initialItems={items} categoryMap={categoryMap} />;
}
