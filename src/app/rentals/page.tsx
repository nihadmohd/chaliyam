import React from "react";
import type { Metadata } from "next";
import { getApprovedRentals } from "@/lib/db/public-queries";
import { getCategoryConfigMap } from "@/lib/db/media-helpers";
import { RentalsClient } from "@/components/modules/RentalsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chaliyam Vehicle & Driver Rentals — Direct Deal / COD",
  description:
    "Rent cars, bikes, scooters, vans, electric vehicles, and verified male/female acting drivers in Chaliyam. Vehicle-only, driver-only, or combined — zero online gateway fees.",
};

export default async function RentalsPage() {
  const [items, categoryMap] = await Promise.all([
    getApprovedRentals(),
    getCategoryConfigMap("rentals"),
  ]);

  return <RentalsClient initialItems={items} categoryMap={categoryMap} />;
}
