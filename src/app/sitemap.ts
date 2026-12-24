import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";
import { SEED_DIRECTORY, SEED_TOURISM } from "@/data/chaliyam-seed";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticRoutes = [
    "",
    "/directory",
    "/pos",
    "/marketplace",
    "/jobs",
    "/rentals",
    "/transport",
    "/tourism",
    "/community",
    "/people",
    "/auth",
    "/faq",
  ].map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: now,
    changeFrequency: (route === "" || route === "/directory" ? "daily" : "weekly") as
      | "daily"
      | "weekly",
    priority: route === "" ? 1.0 : route === "/directory" || route === "/transport" ? 0.9 : 0.8,
  }));

  const directoryRoutes = SEED_DIRECTORY.map((item) => ({
    url: `${SITE_URL}/directory/${item.slug}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: item.isFeatured ? 0.85 : 0.7,
  }));

  const tourismRoutes = SEED_TOURISM.map((spot) => ({
    url: `${SITE_URL}/tourism#${spot.slug}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.65,
  }));

  return [...staticRoutes, ...directoryRoutes, ...tourismRoutes];
}
