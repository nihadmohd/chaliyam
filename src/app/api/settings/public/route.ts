import { NextResponse } from "next/server";
import { getPublicSettingsPayload } from "@/lib/db/public-queries";

export async function GET() {
  return NextResponse.json(await getPublicSettingsPayload());
}
