import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { logAudit } from "@/lib/db/helpers";
import { getApprovedTransportSchedules } from "@/lib/db/public-queries";
import { getSession, isVerifiedRole, randomId, sanitizeText } from "@/lib/security";

const TransportSchema = z.object({
  routeName: z.string().min(3).max(160),
  serviceType: z.enum(["private_bus", "govt_bus", "ksrtc", "jankar_boat", "jetty", "taxi", "auto_stand"]),
  origin: z.string().min(2).max(140),
  destination: z.string().min(2).max(140),
  viaStops: z.string().max(300).optional(),
  departures: z.string().min(2).max(1000),
  frequencyNote: z.string().max(400).optional(),
  contactInfo: z.string().max(120).optional(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const type = (searchParams.get("type") || "").trim();

  const rows = await getApprovedTransportSchedules();
  const items = rows.filter((t) => (!type || type === "all" ? true : t.serviceType === type));

  return NextResponse.json({ items, total: items.length });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !isVerifiedRole(session.role)) {
    return NextResponse.json(
      { error: "Only Verified Users or Admins can submit transport timetable updates." },
      { status: 403 }
    );
  }
  const parsed = TransportSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid transport schedule fields." }, { status: 400 });
  }
  const now = new Date().toISOString();
  const id = randomId("tr");
  const departures = parsed.data.departures
    .split(/[\n,]+/)
    .map((s) => sanitizeText(s, 60))
    .filter(Boolean);

  const routeName = sanitizeText(parsed.data.routeName, 160);
  const origin = sanitizeText(parsed.data.origin, 140);
  const destination = sanitizeText(parsed.data.destination, 140);
  const viaStops = parsed.data.viaStops ? sanitizeText(parsed.data.viaStops, 300) : null;
  const frequencyNote = parsed.data.frequencyNote ? sanitizeText(parsed.data.frequencyNote, 400) : null;
  const contactInfo = parsed.data.contactInfo ? sanitizeText(parsed.data.contactInfo, 120) : null;

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.transportSchedule.create({
      data: {
        id,
        routeName,
        serviceType: parsed.data.serviceType,
        origin,
        destination,
        viaStops,
        departures,
        frequencyNote,
        contactInfo,
        proposedById: session.userId,
        status: "pending_review",
      },
    });
  } else {
    const db = getSqliteDb();
    db.prepare(`
      INSERT INTO transport_schedules (
        id, route_name, service_type, origin, destination, via_stops,
        departures, frequency_note, contact_info, proposed_by_id, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', ?, ?)
    `).run(
      id,
      routeName,
      parsed.data.serviceType,
      origin,
      destination,
      viaStops,
      JSON.stringify(departures),
      frequencyNote,
      contactInfo,
      session.userId,
      now,
      now
    );
  }

  await logAudit({ actorId: session.userId, action: "TRANSPORT_EDIT_PROPOSED", targetType: "transport", targetId: id });
  return NextResponse.json(
    { ok: true, id, status: "pending_review", message: "Timetable update queued for Admin approval." },
    { status: 201 }
  );
}
