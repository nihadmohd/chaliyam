import { NextResponse } from "next/server";
import { getApprovedPeopleData } from "@/lib/db/public-queries";

export async function GET() {
  return NextResponse.json(await getApprovedPeopleData());
}
