import React from "react";
import type { Metadata } from "next";
import { getApprovedJobs } from "@/lib/db/public-queries";
import { JobsClient } from "@/components/modules/JobsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chaliyam Job Portal — Local Full-Time, Part-Time, Online & WFH Jobs",
  description:
    "Find verified local job opportunities in and around Chaliyam, Kozhikode including cashier, pharmacy, tutoring, retail, and remote work.",
};

export default async function JobsPage() {
  const items = await getApprovedJobs();
  return <JobsClient initialItems={items} />;
}
