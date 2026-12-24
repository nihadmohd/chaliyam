import React from "react";
import type { Metadata } from "next";
import { getApprovedTransportSchedules } from "@/lib/db/public-queries";
import { getCategoryConfigMap, getSiteMediaSlotMap } from "@/lib/db/media-helpers";
import { TransportClient } from "@/components/modules/TransportClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chaliyam Transport Time Charts — KSRTC, Private Buses, Jankar & Jetty",
  description:
    "Accurate Chaliyam transit timetables for KSRTC, government & private buses from Yaaram Bus Stop, Chaliyam–Beypore Jankar car ferry, boat jetty, auto stand, and taxis.",
};

export default async function TransportPage() {
  const [items, categoryMap, slots] = await Promise.all([
    getApprovedTransportSchedules(),
    getCategoryConfigMap("transport"),
    getSiteMediaSlotMap(),
  ]);
  const bannerSlot = slots.transport_banner || null;

  return <TransportClient initialItems={items} categoryMap={categoryMap} bannerSlot={bannerSlot} />;
}
