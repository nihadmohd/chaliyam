import React from "react";
import type { Metadata } from "next";
import { getApprovedTourismSpots } from "@/lib/db/public-queries";
import { getCategoryConfigMap } from "@/lib/db/media-helpers";
import { TourismClient } from "@/components/modules/TourismClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chaliyam Tourism Guide — Pulimuttu, Food Trails & Riverfront Stays",
  description:
    "Explore Chaliyam Pulimuttu Beach, Hortus Malabaricus Botanical Garden, Harbour Market, Yaaram Maqam heritage trail, best Malabar food spots, and nearby stays.",
};

export default async function TourismPage() {
  const [items, categoryMap] = await Promise.all([
    getApprovedTourismSpots(),
    getCategoryConfigMap("tourism"),
  ]);
  return <TourismClient initialItems={items} categoryMap={categoryMap} />;
}
