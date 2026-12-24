import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { getGlobalSettings, logAudit } from "@/lib/db/helpers";
import { getSession, isAdminRole, sanitizeText } from "@/lib/security";

const SettingsPatchSchema = z.object({
  freePlatformOverride: z.boolean().optional(),
  announcementEnabled: z.boolean().optional(),
  announcementText: z.string().max(400).optional(),
  announcementTone: z.enum(["info", "success", "warning"]).optional(),
  photoFallbackEmail: z.string().email().optional(),
  autoDeleteUnapprovedDays: z.number().int().min(1).max(365).optional(),
  defaultTrialDays: z.number().int().min(1).max(90).optional(),
  platformFeePercent: z.number().min(0).max(50).optional(),
  seoTitle: z.string().max(180).optional(),
  seoDescription: z.string().max(320).optional(),
  napAddress: z.string().max(260).optional(),
  napPhone: z.string().max(40).optional(),
  napEmail: z.string().email().optional(),
  adInquiryEmail: z.string().email().optional(),
  adRateCardText: z.string().max(240).optional(),
  showEmptyAdSlots: z.boolean().optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  return NextResponse.json({ settings: await getGlobalSettings() });
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const parsed = SettingsPatchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings update." }, { status: 400 });
  }
  const cur = await getGlobalSettings();
  const d = parsed.data;

  const next = {
    freePlatformOverride: d.freePlatformOverride ?? cur.freePlatformOverride,
    announcementEnabled: d.announcementEnabled ?? cur.announcementEnabled,
    announcementText:
      d.announcementText !== undefined ? sanitizeText(d.announcementText, 400) : cur.announcementText,
    announcementTone: d.announcementTone ?? cur.announcementTone,
    photoFallbackEmail: d.photoFallbackEmail ?? cur.photoFallbackEmail,
    autoDeleteUnapprovedDays: d.autoDeleteUnapprovedDays ?? cur.autoDeleteUnapprovedDays,
    defaultTrialDays: d.defaultTrialDays ?? cur.defaultTrialDays,
    platformFeePercent: d.platformFeePercent ?? cur.platformFeePercent,
    seoTitle: d.seoTitle !== undefined ? sanitizeText(d.seoTitle, 180) : cur.seoTitle,
    seoDescription:
      d.seoDescription !== undefined ? sanitizeText(d.seoDescription, 320) : cur.seoDescription,
    napAddress: d.napAddress !== undefined ? sanitizeText(d.napAddress, 260) : cur.napAddress,
    napPhone: d.napPhone !== undefined ? sanitizeText(d.napPhone, 40) : cur.napPhone,
    napEmail: d.napEmail ?? cur.napEmail,
    adInquiryEmail: d.adInquiryEmail ?? cur.adInquiryEmail,
    adRateCardText:
      d.adRateCardText !== undefined ? sanitizeText(d.adRateCardText, 240) : cur.adRateCardText,
    showEmptyAdSlots: d.showEmptyAdSlots ?? cur.showEmptyAdSlots,
  };

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.globalSetting.update({
      where: { id: "singleton" },
      data: next,
    });
  } else {
    const db = getSqliteDb();
    const now = new Date().toISOString();
    db.prepare(`
      UPDATE global_settings
      SET free_platform_override = ?,
          announcement_enabled = ?,
          announcement_text = ?,
          announcement_tone = ?,
          photo_fallback_email = ?,
          auto_delete_unapproved_days = ?,
          default_trial_days = ?,
          platform_fee_percent = ?,
          seo_title = ?,
          seo_description = ?,
          nap_address = ?,
          nap_phone = ?,
          nap_email = ?,
          ad_inquiry_email = ?,
          ad_rate_card_text = ?,
          show_empty_ad_slots = ?,
          updated_at = ?
      WHERE id = 'singleton'
    `).run(
      next.freePlatformOverride ? 1 : 0,
      next.announcementEnabled ? 1 : 0,
      next.announcementText,
      next.announcementTone,
      next.photoFallbackEmail,
      next.autoDeleteUnapprovedDays,
      next.defaultTrialDays,
      next.platformFeePercent,
      next.seoTitle,
      next.seoDescription,
      next.napAddress,
      next.napPhone,
      next.napEmail,
      next.adInquiryEmail,
      next.adRateCardText,
      next.showEmptyAdSlots ? 1 : 0,
      now
    );
  }

  await logAudit({
    actorId: session.userId,
    actorEmail: session.email,
    action: d.freePlatformOverride !== undefined ? "FREE_PLATFORM_TOGGLE" : "SETTINGS_UPDATED",
    targetType: "settings",
    targetId: "singleton",
    details: d as Record<string, unknown>,
  });

  return NextResponse.json({ ok: true, settings: await getGlobalSettings() });
}
