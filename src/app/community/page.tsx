import React from "react";
import type { Metadata } from "next";
import { getApprovedCommunities } from "@/lib/db/public-queries";
import { getCategoryConfigMap } from "@/lib/db/media-helpers";
import { CommunityClient } from "@/components/modules/CommunityClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chaliyam Communities — Clubs, Kudumbashree, Parties & Local Teams",
  description:
    "Dedicated pages for Chaliyam clubs, Kudumbashree collectives, political offices, trusts, and local sports teams with member lists and events.",
};

export default async function CommunityPage() {
  const [items, categoryMap] = await Promise.all([
    getApprovedCommunities(),
    getCategoryConfigMap("community"),
  ]);
  return <CommunityClient initialItems={items} categoryMap={categoryMap} />;
}
