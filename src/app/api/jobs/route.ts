import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { getGlobalSettings, logAudit } from "@/lib/db/helpers";
import { getApprovedJobs } from "@/lib/db/public-queries";
import { getSession, randomId, sanitizeText, slugify } from "@/lib/security";

const JobSchema = z.object({
  companyName: z.string().min(2).max(160),
  title: z.string().min(3).max(160),
  description: z.string().min(10).max(2000),
  workMode: z.enum(["full_time", "part_time", "online", "offline", "wfh"]),
  location: z.string().min(2).max(160),
  salaryText: z.string().min(2).max(100),
  requirements: z.string().max(1000).optional(),
  contactEmail: z.string().email().max(180).optional().or(z.literal("")),
  contactPhone: z.string().min(8).max(25),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = (searchParams.get("mode") || "").trim();
  const q = (searchParams.get("q") || "").trim().toLowerCase();

  const rows = await getApprovedJobs();
  const items = rows.filter((j) => {
    if (mode && mode !== "all" && j.workMode !== mode) return false;
    if (q) return `${j.title} ${j.companyName} ${j.description} ${j.location}`.toLowerCase().includes(q);
    return true;
  });

  return NextResponse.json({ items, total: items.length });
}

export async function POST(req: Request) {
  const parsed = JobSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check all required job posting fields." }, { status: 400 });
  }
  const [session, settings] = await Promise.all([getSession(), getGlobalSettings()]);
  const now = new Date();
  const id = randomId("job");
  const slug = `${slugify(parsed.data.title)}-${id.slice(-4)}`;
  const autoDeleteAtDate = new Date(
    now.getTime() + settings.autoDeleteUnapprovedDays * 86_400_000
  );

  const companyName = sanitizeText(parsed.data.companyName, 160);
  const title = sanitizeText(parsed.data.title, 160);
  const description = sanitizeText(parsed.data.description, 2000);
  const location = sanitizeText(parsed.data.location, 160);
  const salaryText = sanitizeText(parsed.data.salaryText, 100);
  const requirements = parsed.data.requirements ? sanitizeText(parsed.data.requirements, 1000) : null;
  const contactEmail = parsed.data.contactEmail || null;
  const contactPhone = sanitizeText(parsed.data.contactPhone, 25);

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.jobListing.create({
      data: {
        id,
        slug,
        posterId: session?.userId || null,
        companyName,
        title,
        description,
        workMode: parsed.data.workMode,
        location,
        salaryText,
        requirements,
        contactEmail,
        contactPhone,
        status: "pending_review",
        autoDeleteAt: autoDeleteAtDate,
      },
    });
  } else {
    const db = getSqliteDb();
    db.prepare(`
      INSERT INTO job_listings (
        id, slug, poster_id, company_name, title, description, work_mode,
        location, salary_text, requirements, contact_email, contact_phone,
        status, auto_delete_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', ?, ?, ?)
    `).run(
      id,
      slug,
      session?.userId || null,
      companyName,
      title,
      description,
      parsed.data.workMode,
      location,
      salaryText,
      requirements,
      contactEmail,
      contactPhone,
      autoDeleteAtDate.toISOString(),
      now.toISOString(),
      now.toISOString()
    );
  }

  await logAudit({ actorId: session?.userId || null, action: "JOB_SUBMITTED", targetType: "job", targetId: id });
  return NextResponse.json(
    { ok: true, id, status: "pending_review", message: "Job post submitted for Admin approval." },
    { status: 201 }
  );
}
