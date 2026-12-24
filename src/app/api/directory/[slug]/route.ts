import { NextResponse } from "next/server";
import {
  getApprovedDirectoryBySlug,
  getRelatedDirectoryListings,
} from "@/lib/db/public-queries";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const listing = await getApprovedDirectoryBySlug(slug);
  if (!listing) {
    return NextResponse.json({ error: "Directory listing not found." }, { status: 404 });
  }
  const related = await getRelatedDirectoryListings(listing.category, listing.slug, 4);

  return NextResponse.json({ item: listing, related });
}
