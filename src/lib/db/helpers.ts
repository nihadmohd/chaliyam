import { getPrisma, isPostgresEnabled } from "./prisma";
import { getSqliteDb, safeJsonParse } from "./sqlite-engine";
import { randomId } from "@/lib/security";

export interface GlobalSettingsDTO {
  id: string;
  platformName: string;
  platformTagline: string;
  freePlatformOverride: boolean;
  announcementEnabled: boolean;
  announcementText: string;
  announcementTone: string;
  photoFallbackEmail: string;
  autoDeleteUnapprovedDays: number;
  defaultTrialDays: number;
  platformFeePercent: number;
  seoTitle: string;
  seoDescription: string;
  napAddress: string;
  napPhone: string;
  napEmail: string;
  adInquiryEmail: string;
  adRateCardText: string;
  showEmptyAdSlots: boolean;
  updatedAt: string;
}

type AnyRecord = Record<string, unknown>;

export function toIso(val: unknown, fallback = ""): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "string") return val;
  return fallback;
}

export function toOptIso(val: unknown): string | null {
  if (val === null || val === undefined || val === "") return null;
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

const DEFAULT_SETTINGS: GlobalSettingsDTO = {
  id: "singleton",
  platformName: "Chaliyam",
  platformTagline: "Hyper-Local Digital Ecosystem",
  freePlatformOverride: false,
  announcementEnabled: false,
  announcementText: "",
  announcementTone: "info",
  photoFallbackEmail: "intobusyness@gmail.com",
  autoDeleteUnapprovedDays: 14,
  defaultTrialDays: 7,
  platformFeePercent: 0,
  seoTitle: "Chaliyam",
  seoDescription: "Hyper-local platform",
  napAddress: "Chaliyam, Kozhikode, Kerala 673301",
  napPhone: "+91 495 247 0100",
  napEmail: "intobusyness@gmail.com",
  adInquiryEmail: "intobusyness@gmail.com",
  adRateCardText: "Sponsored Shop Banner & Featured Placement — Email Admin for rates & slots",
  showEmptyAdSlots: true,
  updatedAt: new Date().toISOString(),
};

function mapGlobalSettingsRow(r: AnyRecord): GlobalSettingsDTO {
  const napEmail = r.napEmail ?? r.nap_email ?? DEFAULT_SETTINGS.napEmail;
  const photoEmail = r.photoFallbackEmail ?? r.photo_fallback_email ?? DEFAULT_SETTINGS.photoFallbackEmail;
  const adEmail = r.adInquiryEmail ?? r.ad_inquiry_email ?? napEmail ?? photoEmail;
  const showEmpty = r.showEmptyAdSlots ?? r.show_empty_ad_slots;
  return {
    id: String(r.id || "singleton"),
    platformName: String(r.platformName ?? r.platform_name ?? "Chaliyam"),
    platformTagline: String(r.platformTagline ?? r.platform_tagline ?? "Hyper-Local Digital Ecosystem"),
    freePlatformOverride: Boolean(r.freePlatformOverride ?? r.free_platform_override),
    announcementEnabled: Boolean(r.announcementEnabled ?? r.announcement_enabled),
    announcementText: String(r.announcementText ?? r.announcement_text ?? ""),
    announcementTone: String(r.announcementTone ?? r.announcement_tone ?? "info"),
    photoFallbackEmail: String(photoEmail),
    autoDeleteUnapprovedDays: Number(r.autoDeleteUnapprovedDays ?? r.auto_delete_unapproved_days ?? 14),
    defaultTrialDays: Number(r.defaultTrialDays ?? r.default_trial_days ?? 7),
    platformFeePercent: Number(r.platformFeePercent ?? r.platform_fee_percent ?? 0),
    seoTitle: String(r.seoTitle ?? r.seo_title ?? "Chaliyam"),
    seoDescription: String(r.seoDescription ?? r.seo_description ?? "Hyper-local platform"),
    napAddress: String(r.napAddress ?? r.nap_address ?? DEFAULT_SETTINGS.napAddress),
    napPhone: String(r.napPhone ?? r.nap_phone ?? DEFAULT_SETTINGS.napPhone),
    napEmail: String(napEmail),
    adInquiryEmail: String(adEmail),
    adRateCardText: String(r.adRateCardText ?? r.ad_rate_card_text ?? DEFAULT_SETTINGS.adRateCardText),
    showEmptyAdSlots: showEmpty === undefined || showEmpty === null ? true : Boolean(showEmpty),
    updatedAt: toIso(r.updatedAt ?? r.updated_at, new Date().toISOString()),
  };
}

export async function getGlobalSettings(): Promise<GlobalSettingsDTO> {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const row = await prisma.globalSetting.findUnique({ where: { id: "singleton" } });
    if (!row) return { ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() };
    return mapGlobalSettingsRow(row as unknown as AnyRecord);
  }

  const db = getSqliteDb();
  const r = db.prepare("SELECT * FROM global_settings WHERE id = 'singleton'").get();
  if (!r) return { ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() };
  return mapGlobalSettingsRow(r);
}

export function mapDirectoryRow(raw: unknown) {
  const r = raw as AnyRecord;
  const subCat = r.subCategory ?? r.sub_category;
  const mainImg = r.mainImage ?? r.main_image;
  const rejReason = r.rejectionReason ?? r.rejection_reason;
  const fallbackRef = r.photoFallbackRef ?? r.photo_fallback_ref;
  return {
    id: String(r.id),
    slug: String(r.slug),
    tenantId: (r.tenantId ?? r.tenant_id) ? String(r.tenantId ?? r.tenant_id) : null,
    ownerId: (r.ownerId ?? r.owner_id) ? String(r.ownerId ?? r.owner_id) : null,
    name: String(r.name),
    category: String(r.category),
    subCategory: subCat ? String(subCat) : null,
    description: String(r.description),
    address: String(r.address),
    landmark: r.landmark ? String(r.landmark) : null,
    googleMapsUrl: String(r.googleMapsUrl ?? r.google_maps_url),
    lat: r.lat !== null && r.lat !== undefined ? Number(r.lat) : null,
    lng: r.lng !== null && r.lng !== undefined ? Number(r.lng) : null,
    phone: r.phone ? String(r.phone) : null,
    whatsapp: r.whatsapp ? String(r.whatsapp) : null,
    email: r.email ? String(r.email) : null,
    website: r.website ? String(r.website) : null,
    mainImage: mainImg ? String(mainImg) : "",
    galleryImages: safeJsonParse<string[]>(r.galleryImages ?? r.gallery_images, []),
    operatingHours: safeJsonParse<Record<string, string>>(r.operatingHours ?? r.operating_hours, {}),
    services: safeJsonParse<string[]>(r.services, []),
    products: safeJsonParse<string[]>(r.products, []),
    isFeatured: Boolean(r.isFeatured ?? r.is_featured),
    isVerified: Boolean(r.isVerified ?? r.is_verified),
    status: String(r.status),
    rejectionReason: rejReason ? String(rejReason) : null,
    photoFallbackRef: fallbackRef ? String(fallbackRef) : null,
    autoDeleteAt: toOptIso(r.autoDeleteAt ?? r.auto_delete_at),
    createdAt: toIso(r.createdAt ?? r.created_at),
    updatedAt: toIso(r.updatedAt ?? r.updated_at),
  };
}

export function mapUserRow(raw: unknown) {
  const r = raw as AnyRecord;
  return {
    id: String(r.id),
    email: String(r.email),
    fullName: String(r.fullName ?? r.full_name),
    phone: r.phone ? String(r.phone) : null,
    ward: r.ward ? String(r.ward) : null,
    bio: r.bio ? String(r.bio) : null,
    avatarUrl: (r.avatarUrl ?? r.avatar_url) ? String(r.avatarUrl ?? r.avatar_url) : null,
    role: String(r.role),
    status: String(r.status),
    businessRequestStatus: String(r.businessRequestStatus ?? r.business_request_status ?? "none"),
    businessRequestNote: (r.businessRequestNote ?? r.business_request_note)
      ? String(r.businessRequestNote ?? r.business_request_note)
      : null,
    isProminent: Boolean(r.isProminent ?? r.is_prominent),
    prominentTitle: (r.prominentTitle ?? r.prominent_title)
      ? String(r.prominentTitle ?? r.prominent_title)
      : null,
    prominentCategory: (r.prominentCategory ?? r.prominent_category)
      ? String(r.prominentCategory ?? r.prominent_category)
      : null,
    tenantId: (r.tenantId ?? r.tenant_id) ? String(r.tenantId ?? r.tenant_id) : null,
    subscriptionPlanId: (r.subscriptionPlanId ?? r.subscription_plan_id)
      ? String(r.subscriptionPlanId ?? r.subscription_plan_id)
      : null,
    trialEndsAt: toOptIso(r.trialEndsAt ?? r.trial_ends_at),
    autoDeleteAt: toOptIso(r.autoDeleteAt ?? r.auto_delete_at),
    approvedAt: toOptIso(r.approvedAt ?? r.approved_at),
    createdAt: toIso(r.createdAt ?? r.created_at),
  };
}

export function mapPlanRow(raw: unknown) {
  const r = raw as AnyRecord;
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    description: String(r.description),
    priceInr: Number(r.priceInr ?? r.price_inr),
    billingCycle: String(r.billingCycle ?? r.billing_cycle),
    features: safeJsonParse<string[]>(r.features, []),
    isActive: Boolean(r.isActive ?? r.is_active),
    isDefaultTrial: Boolean(r.isDefaultTrial ?? r.is_default_trial),
    trialDays: Number(r.trialDays ?? r.trial_days),
    sortOrder: Number(r.sortOrder ?? r.sort_order),
  };
}

export async function logAudit(params: {
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}): Promise<void> {
  try {
    if (isPostgresEnabled()) {
      const prisma = await getPrisma();
      await prisma.auditLog.create({
        data: {
          id: randomId("aud"),
          actorId: params.actorId || null,
          actorEmail: params.actorEmail || null,
          action: params.action,
          targetType: params.targetType,
          targetId: params.targetId || null,
          details: JSON.parse(JSON.stringify(params.details || {})),
          ipAddress: params.ipAddress || null,
        },
      });
      return;
    }

    const db = getSqliteDb();
    db.prepare(`
      INSERT INTO audit_logs (id, actor_id, actor_email, action, target_type, target_id, details, ip_address, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      randomId("aud"),
      params.actorId || null,
      params.actorEmail || null,
      params.action,
      params.targetType,
      params.targetId || null,
      JSON.stringify(params.details || {}),
      params.ipAddress || null,
      new Date().toISOString()
    );
  } catch {
    // Audit failure should not crash user flow
  }
}

export function mapPosProductRow(raw: unknown) {
  const r = raw as AnyRecord;
  return {
    id: String(r.id),
    tenantId: String(r.tenantId ?? r.tenant_id),
    sku: String(r.sku),
    barcode: String(r.barcode),
    name: String(r.name),
    category: String(r.category),
    hsnCode: String(r.hsnCode ?? r.hsn_code),
    unit: String(r.unit),
    isLooseItem: Boolean(r.isLooseItem ?? r.is_loose_item),
    gstRate: Number(r.gstRate ?? r.gst_rate),
    mrp: Number(r.mrp),
    sellingPrice: Number(r.sellingPrice ?? r.selling_price),
    purchasePrice: Number(r.purchasePrice ?? r.purchase_price),
    reorderLevel: Number(r.reorderLevel ?? r.reorder_level),
    stockQty: Number(r.stockQty ?? r.stock_qty),
    trackBatches: Boolean(r.trackBatches ?? r.track_batches),
    isActive: Boolean(r.isActive ?? r.is_active),
  };
}

export function mapPosSaleRow(raw: unknown) {
  const r = raw as AnyRecord;
  const custPhone = r.customerPhone ?? r.customer_phone;
  const custName = r.customerName ?? r.customer_name;
  const cashierId = r.cashierId ?? r.cashier_id;
  return {
    id: String(r.id),
    tenantId: String(r.tenantId ?? r.tenant_id),
    clientSaleId: String(r.clientSaleId ?? r.client_sale_id),
    invoiceNumber: String(r.invoiceNumber ?? r.invoice_number),
    counterId: String(r.counterId ?? r.counter_id),
    cashierId: cashierId ? String(cashierId) : null,
    customerPhone: custPhone ? String(custPhone) : null,
    customerName: custName ? String(custName) : null,
    items: safeJsonParse<
      Array<{
        productId: string;
        name: string;
        hsnCode: string;
        qty: number;
        unit: string;
        rate: number;
        cost?: number;
        gstRate: number;
        lineTotal: number;
        gstAmount: number;
      }>
    >(r.items, []),
    subtotal: Number(r.subtotal),
    discountTotal: Number(r.discountTotal ?? r.discount_total),
    taxableTotal: Number(r.taxableTotal ?? r.taxable_total),
    cgstTotal: Number(r.cgstTotal ?? r.cgst_total),
    sgstTotal: Number(r.sgstTotal ?? r.sgst_total),
    roundOff: Number(r.roundOff ?? r.round_off),
    grandTotal: Number(r.grandTotal ?? r.grand_total),
    payments: safeJsonParse<Array<{ method: string; amount: number; reference?: string }>>(
      r.payments,
      []
    ),
    loyaltyEarned: Number(r.loyaltyEarned ?? r.loyalty_earned),
    loyaltyRedeemed: Number(r.loyaltyRedeemed ?? r.loyalty_redeemed),
    status: String(r.status),
    syncedFromOffline: Boolean(r.syncedFromOffline ?? r.synced_from_offline),
    createdAt: toIso(r.createdAt ?? r.created_at),
  };
}
