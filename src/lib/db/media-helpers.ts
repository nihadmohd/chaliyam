import { getPrisma, isPostgresEnabled } from "./prisma";
import { getSqliteDb } from "./sqlite-engine";
import { toIso } from "./helpers";
import {
  CategoryScope,
  DEFAULT_CATEGORY_CONFIGS,
  DEFAULT_SITE_MEDIA_SLOTS,
} from "@/lib/media-defaults";

export interface CategoryConfigDTO {
  id: string;
  scope: CategoryScope;
  key: string;
  label: string;
  iconName: string | null;
  iconImageUrl: string | null;
  defaultImageUrl: string | null;
  sortOrder: number;
  updatedAt: string;
}

export interface SiteMediaSlotDTO {
  id: string;
  slotKey: string;
  label: string;
  pageName: string;
  description: string;
  imageUrl: string | null;
  iconName: string | null;
  altText: string;
  updatedAt: string;
}

export interface MediaAssetDTO {
  id: string;
  filename: string;
  originalName: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  source: string;
  createdById: string | null;
  createdAt: string;
}

export function mapCategoryConfigRow(raw: unknown): CategoryConfigDTO {
  const r = raw as Record<string, unknown>;
  const iconName = r.iconName ?? r.icon_name;
  const iconImg = r.iconImageUrl ?? r.icon_image_url;
  const defImg = r.defaultImageUrl ?? r.default_image_url;
  return {
    id: String(r.id),
    scope: String(r.scope) as CategoryScope,
    key: String(r.key),
    label: String(r.label),
    iconName: iconName ? String(iconName) : null,
    iconImageUrl: iconImg ? String(iconImg) : null,
    defaultImageUrl: defImg ? String(defImg) : null,
    sortOrder: Number(r.sortOrder ?? r.sort_order ?? 0),
    updatedAt: toIso(r.updatedAt ?? r.updated_at),
  };
}

export function mapSiteMediaSlotRow(raw: unknown): SiteMediaSlotDTO {
  const r = raw as Record<string, unknown>;
  const imageUrl = r.imageUrl ?? r.image_url;
  const iconName = r.iconName ?? r.icon_name;
  const altText = r.altText ?? r.alt_text;
  return {
    id: String(r.id),
    slotKey: String(r.slotKey ?? r.slot_key),
    label: String(r.label),
    pageName: String(r.pageName ?? r.page_name),
    description: String(r.description),
    imageUrl: imageUrl ? String(imageUrl) : null,
    iconName: iconName ? String(iconName) : null,
    altText: altText ? String(altText) : "",
    updatedAt: toIso(r.updatedAt ?? r.updated_at),
  };
}

export function mapMediaAssetRow(raw: unknown): MediaAssetDTO {
  const r = raw as Record<string, unknown>;
  const createdById = r.createdById ?? r.created_by_id;
  return {
    id: String(r.id),
    filename: String(r.filename),
    originalName: String(r.originalName ?? r.original_name),
    url: String(r.url),
    mimeType: String(r.mimeType ?? r.mime_type),
    sizeBytes: Number(r.sizeBytes ?? r.size_bytes ?? 0),
    source: String(r.source || "upload"),
    createdById: createdById ? String(createdById) : null,
    createdAt: toIso(r.createdAt ?? r.created_at),
  };
}

export async function getCategoryConfigs(scope?: CategoryScope): Promise<CategoryConfigDTO[]> {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const rows = await prisma.categoryConfig.findMany({
      where: scope ? { scope } : undefined,
      orderBy: scope
        ? [{ sortOrder: "asc" }, { label: "asc" }]
        : [{ scope: "asc" }, { sortOrder: "asc" }, { label: "asc" }],
    });
    return rows.map(mapCategoryConfigRow);
  }

  const db = getSqliteDb();
  if (scope) {
    return db
      .prepare("SELECT * FROM category_configs WHERE scope = ? ORDER BY sort_order ASC, label ASC")
      .all(scope)
      .map(mapCategoryConfigRow);
  }
  return db
    .prepare("SELECT * FROM category_configs ORDER BY scope ASC, sort_order ASC, label ASC")
    .all()
    .map(mapCategoryConfigRow);
}

export async function getCategoryConfigMap(
  scope: CategoryScope
): Promise<Record<string, CategoryConfigDTO>> {
  const list = await getCategoryConfigs(scope);
  return Object.fromEntries(list.map((c) => [c.key, c]));
}

export async function getSiteMediaSlots(): Promise<SiteMediaSlotDTO[]> {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const rows = await prisma.siteMediaSlot.findMany({ orderBy: { id: "asc" } });
    return rows.map(mapSiteMediaSlotRow);
  }

  const db = getSqliteDb();
  return db
    .prepare("SELECT * FROM site_media_slots ORDER BY id ASC")
    .all()
    .map(mapSiteMediaSlotRow);
}

export async function getSiteMediaSlotMap(): Promise<Record<string, SiteMediaSlotDTO>> {
  const rows = await getSiteMediaSlots();
  return Object.fromEntries(rows.map((s) => [s.slotKey, s]));
}

export async function getMediaAssets(): Promise<MediaAssetDTO[]> {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const rows = await prisma.mediaAsset.findMany({
      select: {
        id: true,
        filename: true,
        originalName: true,
        url: true,
        mimeType: true,
        sizeBytes: true,
        source: true,
        createdById: true,
        createdAt: true,
      },
      orderBy: [{ createdAt: "desc" }],
    });
    // Sort uploaded/external assets first, built-in last (matches SQLite ORDER BY source = 'builtin' ASC)
    return rows
      .map(mapMediaAssetRow)
      .sort((a, b) => Number(a.source === "builtin") - Number(b.source === "builtin"));
  }

  const db = getSqliteDb();
  return db
    .prepare(
      "SELECT id, filename, original_name, url, mime_type, size_bytes, source, created_by_id, created_at FROM media_assets ORDER BY source = 'builtin' ASC, created_at DESC"
    )
    .all()
    .map(mapMediaAssetRow);
}

export async function getConfiguredDefaultImage(
  scope: CategoryScope,
  key: string,
  fallback = "/images/chaliyam-hero.jpg"
): Promise<string> {
  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const row = await prisma.categoryConfig.findUnique({
      where: { scope_key: { scope, key } },
      select: { defaultImageUrl: true },
    });
    if (row?.defaultImageUrl) return row.defaultImageUrl;
  } else {
    const db = getSqliteDb();
    const row = db
      .prepare("SELECT default_image_url FROM category_configs WHERE scope = ? AND key = ?")
      .get(scope, key);
    if (row && row.default_image_url) {
      return String(row.default_image_url);
    }
  }
  const seedDef = DEFAULT_CATEGORY_CONFIGS.find((c) => c.scope === scope && c.key === key);
  return seedDef?.defaultImageUrl || fallback;
}

export function getDefaultSlotFallback(slotKey: string) {
  return DEFAULT_SITE_MEDIA_SLOTS.find((s) => s.slotKey === slotKey) || null;
}
