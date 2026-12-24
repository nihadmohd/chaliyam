import fs from "fs";
import path from "path";
import {
  getDirectorySeedWithMaps,
  SEED_COMMUNITIES,
  SEED_FREELANCE,
  SEED_JOBS,
  SEED_MARKETPLACE,
  SEED_POS_BATCHES,
  SEED_POS_CUSTOMERS,
  SEED_POS_OFFERS,
  SEED_POS_PRODUCTS,
  SEED_POS_SUPPLIERS,
  SEED_PROMINENT_PEOPLE,
  SEED_RENTALS,
  SEED_SUBSCRIPTION_PLANS,
  SEED_TENANTS,
  SEED_TOURISM,
  SEED_TRANSPORT,
} from "@/data/chaliyam-seed";
import { PHOTO_FALLBACK_EMAIL } from "@/lib/constants";
import {
  BUILTIN_IMAGES,
  DEFAULT_CATEGORY_CONFIGS,
  DEFAULT_SITE_MEDIA_SLOTS,
} from "@/lib/media-defaults";
import { hashPassword } from "@/lib/security";

export interface SqliteStatement {
  run: (...params: unknown[]) => { changes: number; lastInsertRowid: number | bigint };
  get: (...params: unknown[]) => Record<string, unknown> | undefined;
  all: (...params: unknown[]) => Array<Record<string, unknown>>;
}

export interface SqliteDatabase {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
  close: () => void;
}

declare global {
  var __chaliyamSqliteDb: SqliteDatabase | undefined;
  var __chaliyamSqliteInit: boolean | undefined;
}

function loadNodeSqlite(): { DatabaseSync: new (filePath: string) => SqliteDatabase } {
  // Dynamic runtime require prevents webpack from trying to bundle Node 24 built-in node:sqlite
  const runtimeRequire = eval("require") as NodeRequire;
  return runtimeRequire("node:sqlite") as {
    DatabaseSync: new (filePath: string) => SqliteDatabase;
  };
}

export function getSqliteDb(): SqliteDatabase {
  if (globalThis.__chaliyamSqliteDb && globalThis.__chaliyamSqliteInit) {
    return globalThis.__chaliyamSqliteDb;
  }
  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = process.env.SQLITE_DB_PATH || path.join(dataDir, "chaliyam.db");
  const { DatabaseSync } = loadNodeSqlite();
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  createSchema(db);
  seedIfEmpty(db);
  ensureMigrationsAndMediaSeeds(db);
  globalThis.__chaliyamSqliteDb = db;
  globalThis.__chaliyamSqliteInit = true;
  return db;
}

function createSchema(db: SqliteDatabase): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS tenants (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      gstin TEXT,
      phone TEXT,
      address TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subscription_plans (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price_inr INTEGER NOT NULL DEFAULT 0,
      billing_cycle TEXT NOT NULL DEFAULT 'monthly',
      features TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_default_trial INTEGER NOT NULL DEFAULT 0,
      trial_days INTEGER NOT NULL DEFAULT 7,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT,
      ward TEXT,
      bio TEXT,
      avatar_url TEXT,
      role TEXT NOT NULL DEFAULT 'STANDARD_USER',
      status TEXT NOT NULL DEFAULT 'pending_review',
      business_request_status TEXT NOT NULL DEFAULT 'none',
      business_request_note TEXT,
      is_prominent INTEGER NOT NULL DEFAULT 0,
      prominent_title TEXT,
      prominent_category TEXT,
      tenant_id TEXT,
      subscription_plan_id TEXT,
      trial_ends_at TEXT,
      auto_delete_at TEXT,
      approved_at TEXT,
      approved_by_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS global_settings (
      id TEXT PRIMARY KEY,
      platform_name TEXT NOT NULL,
      platform_tagline TEXT NOT NULL,
      free_platform_override INTEGER NOT NULL DEFAULT 0,
      announcement_enabled INTEGER NOT NULL DEFAULT 1,
      announcement_text TEXT NOT NULL,
      announcement_tone TEXT NOT NULL DEFAULT 'info',
      photo_fallback_email TEXT NOT NULL,
      auto_delete_unapproved_days INTEGER NOT NULL DEFAULT 14,
      default_trial_days INTEGER NOT NULL DEFAULT 7,
      platform_fee_percent REAL NOT NULL DEFAULT 0,
      seo_title TEXT NOT NULL,
      seo_description TEXT NOT NULL,
      nap_address TEXT NOT NULL,
      nap_phone TEXT NOT NULL,
      nap_email TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS directory_listings (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      tenant_id TEXT,
      owner_id TEXT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      sub_category TEXT,
      description TEXT NOT NULL,
      address TEXT NOT NULL,
      landmark TEXT,
      google_maps_url TEXT NOT NULL,
      lat REAL,
      lng REAL,
      phone TEXT,
      whatsapp TEXT,
      email TEXT,
      website TEXT,
      main_image TEXT,
      gallery_images TEXT NOT NULL DEFAULT '[]',
      operating_hours TEXT NOT NULL DEFAULT '{}',
      services TEXT NOT NULL DEFAULT '[]',
      products TEXT NOT NULL DEFAULT '[]',
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_verified INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending_review',
      rejection_reason TEXT,
      photo_fallback_ref TEXT,
      auto_delete_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS marketplace_items (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      seller_id TEXT,
      seller_name TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      price_inr INTEGER NOT NULL,
      is_negotiable INTEGER NOT NULL DEFAULT 1,
      condition TEXT NOT NULL DEFAULT 'used',
      location TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      contact_whatsapp TEXT,
      images TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'pending_review',
      auto_delete_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS job_listings (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      poster_id TEXT,
      company_name TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      work_mode TEXT NOT NULL,
      location TEXT NOT NULL,
      salary_text TEXT NOT NULL,
      requirements TEXT,
      contact_email TEXT,
      contact_phone TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_review',
      auto_delete_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rental_listings (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      owner_id TEXT,
      owner_name TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      booking_mode TEXT NOT NULL,
      description TEXT NOT NULL,
      daily_rate_text TEXT NOT NULL,
      transmission TEXT,
      fuel_type TEXT,
      seats INTEGER,
      location TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      contact_whatsapp TEXT,
      images TEXT NOT NULL DEFAULT '[]',
      is_available INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'pending_review',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transport_schedules (
      id TEXT PRIMARY KEY,
      route_name TEXT NOT NULL,
      service_type TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      via_stops TEXT,
      departures TEXT NOT NULL DEFAULT '[]',
      frequency_note TEXT,
      contact_info TEXT,
      proposed_by_id TEXT,
      status TEXT NOT NULL DEFAULT 'pending_review',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tourism_spots (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      spot_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      description TEXT NOT NULL,
      highlights TEXT NOT NULL DEFAULT '[]',
      best_time TEXT,
      maps_url TEXT NOT NULL,
      address TEXT NOT NULL,
      image_url TEXT,
      submitted_by_id TEXT,
      status TEXT NOT NULL DEFAULT 'pending_review',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS communities (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      ward_or_area TEXT NOT NULL,
      meeting_schedule TEXT,
      contact_phone TEXT,
      members TEXT NOT NULL DEFAULT '[]',
      events TEXT NOT NULL DEFAULT '[]',
      image_url TEXT,
      photo_fallback_ref TEXT,
      status TEXT NOT NULL DEFAULT 'pending_review',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS freelance_services (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      rate_text TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_review',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS photo_submission_requests (
      id TEXT PRIMARY KEY,
      ref_code TEXT UNIQUE NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      entity_name TEXT NOT NULL,
      subject_line TEXT NOT NULL,
      target_email TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'awaiting_email',
      created_by_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT,
      actor_email TEXT,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      details TEXT NOT NULL DEFAULT '{}',
      ip_address TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pos_products (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      sku TEXT NOT NULL,
      barcode TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      hsn_code TEXT NOT NULL DEFAULT '2106',
      unit TEXT NOT NULL DEFAULT 'pcs',
      is_loose_item INTEGER NOT NULL DEFAULT 0,
      gst_rate REAL NOT NULL DEFAULT 5,
      mrp REAL NOT NULL,
      selling_price REAL NOT NULL,
      purchase_price REAL NOT NULL,
      reorder_level REAL NOT NULL DEFAULT 10,
      stock_qty REAL NOT NULL DEFAULT 0,
      track_batches INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(tenant_id, sku),
      UNIQUE(tenant_id, barcode)
    );

    CREATE TABLE IF NOT EXISTS pos_batches (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      batch_number TEXT NOT NULL,
      expiry_date TEXT,
      qty REAL NOT NULL DEFAULT 0,
      purchase_rate REAL NOT NULL,
      selling_rate REAL NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pos_suppliers (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      name TEXT NOT NULL,
      gstin TEXT,
      phone TEXT NOT NULL,
      email TEXT,
      address TEXT,
      balance_due REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pos_purchases (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      supplier_id TEXT NOT NULL,
      invoice_number TEXT NOT NULL,
      invoice_date TEXT NOT NULL,
      taxable_amount REAL NOT NULL,
      cgst_amount REAL NOT NULL,
      sgst_amount REAL NOT NULL,
      igst_amount REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL,
      paid_amount REAL NOT NULL DEFAULT 0,
      items TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'unpaid',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pos_ledger_entries (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      supplier_id TEXT NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      reference TEXT,
      note TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pos_customers (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      phone TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT,
      loyalty_points INTEGER NOT NULL DEFAULT 0,
      total_spent REAL NOT NULL DEFAULT 0,
      visit_count INTEGER NOT NULL DEFAULT 0,
      last_visit_at TEXT,
      created_at TEXT NOT NULL,
      UNIQUE(tenant_id, phone)
    );

    CREATE TABLE IF NOT EXISTS pos_offers (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      value REAL NOT NULL,
      min_cart_value REAL NOT NULL DEFAULT 0,
      target_category TEXT,
      target_product_id TEXT,
      starts_at TEXT,
      ends_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pos_sales (
      id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      client_sale_id TEXT NOT NULL,
      invoice_number TEXT NOT NULL,
      counter_id TEXT NOT NULL DEFAULT 'COUNTER-1',
      cashier_id TEXT,
      customer_phone TEXT,
      customer_name TEXT,
      items TEXT NOT NULL DEFAULT '[]',
      subtotal REAL NOT NULL,
      discount_total REAL NOT NULL DEFAULT 0,
      taxable_total REAL NOT NULL,
      cgst_total REAL NOT NULL,
      sgst_total REAL NOT NULL,
      round_off REAL NOT NULL DEFAULT 0,
      grand_total REAL NOT NULL,
      payments TEXT NOT NULL DEFAULT '[]',
      loyalty_earned INTEGER NOT NULL DEFAULT 0,
      loyalty_redeemed INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'completed',
      synced_from_offline INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      UNIQUE(client_sale_id, tenant_id)
    );

    CREATE TABLE IF NOT EXISTS category_configs (
      id TEXT PRIMARY KEY,
      scope TEXT NOT NULL,
      key TEXT NOT NULL,
      label TEXT NOT NULL,
      icon_name TEXT,
      icon_image_url TEXT,
      default_image_url TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      UNIQUE(scope, key)
    );

    CREATE TABLE IF NOT EXISTS site_media_slots (
      id TEXT PRIMARY KEY,
      slot_key TEXT UNIQUE NOT NULL,
      label TEXT NOT NULL,
      page_name TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT,
      icon_name TEXT,
      alt_text TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_assets (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      url TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'upload',
      content_base64 TEXT,
      created_by_id TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS shop_ads (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL,
      listing_slug TEXT NOT NULL,
      listing_name TEXT NOT NULL,
      headline TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT,
      cta_label TEXT NOT NULL DEFAULT 'View Offer',
      cta_url TEXT,
      placement TEXT NOT NULL DEFAULT 'shop_and_directory',
      amount_inr INTEGER NOT NULL DEFAULT 0,
      starts_at TEXT,
      ends_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ad_inquiries (
      id TEXT PRIMARY KEY,
      ref_code TEXT UNIQUE NOT NULL,
      listing_id TEXT,
      listing_name TEXT NOT NULL,
      contact_name TEXT,
      contact_email TEXT,
      subject_line TEXT NOT NULL,
      target_email TEXT NOT NULL,
      message_note TEXT,
      status TEXT NOT NULL DEFAULT 'awaiting_email',
      created_by_id TEXT,
      created_at TEXT NOT NULL
    );
  `);
}

function hasColumn(db: SqliteDatabase, table: string, column: string): boolean {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  return cols.some((c) => String(c.name) === column);
}

function ensureMigrationsAndMediaSeeds(db: SqliteDatabase): void {
  const now = new Date().toISOString();

  if (!hasColumn(db, "global_settings", "ad_inquiry_email")) {
    db.exec("ALTER TABLE global_settings ADD COLUMN ad_inquiry_email TEXT");
    db.prepare(
      "UPDATE global_settings SET ad_inquiry_email = COALESCE(nap_email, photo_fallback_email) WHERE id = 'singleton'"
    ).run();
  }
  if (!hasColumn(db, "global_settings", "ad_rate_card_text")) {
    db.exec("ALTER TABLE global_settings ADD COLUMN ad_rate_card_text TEXT");
    db.prepare(
      "UPDATE global_settings SET ad_rate_card_text = 'Sponsored Shop Banner & Featured Placement — Email Admin for rates & slots' WHERE id = 'singleton'"
    ).run();
  }
  if (!hasColumn(db, "global_settings", "show_empty_ad_slots")) {
    db.exec("ALTER TABLE global_settings ADD COLUMN show_empty_ad_slots INTEGER NOT NULL DEFAULT 1");
  }

  if (!hasColumn(db, "freelance_services", "image_url")) {
    db.exec("ALTER TABLE freelance_services ADD COLUMN image_url TEXT");
  }

  if (!hasColumn(db, "media_assets", "content_base64")) {
    db.exec("ALTER TABLE media_assets ADD COLUMN content_base64 TEXT");
  }

  if (!hasColumn(db, "tourism_spots", "gallery_images")) {
    db.exec("ALTER TABLE tourism_spots ADD COLUMN gallery_images TEXT NOT NULL DEFAULT '[]'");
    const spots = db.prepare("SELECT id, image_url FROM tourism_spots").all();
    const upd = db.prepare("UPDATE tourism_spots SET gallery_images = ? WHERE id = ?");
    for (const s of spots) {
      if (s.image_url) {
        upd.run(JSON.stringify([String(s.image_url)]), String(s.id));
      }
    }
  }

  if (!hasColumn(db, "communities", "gallery_images")) {
    db.exec("ALTER TABLE communities ADD COLUMN gallery_images TEXT NOT NULL DEFAULT '[]'");
    const comms = db.prepare("SELECT id, image_url FROM communities").all();
    const upd = db.prepare("UPDATE communities SET gallery_images = ? WHERE id = ?");
    for (const c of comms) {
      if (c.image_url) {
        upd.run(JSON.stringify([String(c.image_url)]), String(c.id));
      }
    }
  }

  const insCat = db.prepare(`
    INSERT OR IGNORE INTO category_configs (
      id, scope, key, label, icon_name, icon_image_url, default_image_url, sort_order, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const cat of DEFAULT_CATEGORY_CONFIGS) {
    insCat.run(
      cat.id,
      cat.scope,
      cat.key,
      cat.label,
      cat.iconName,
      cat.iconImageUrl,
      cat.defaultImageUrl,
      cat.sortOrder,
      now
    );
  }

  const insSlot = db.prepare(`
    INSERT OR IGNORE INTO site_media_slots (
      id, slot_key, label, page_name, description, image_url, icon_name, alt_text, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const slot of DEFAULT_SITE_MEDIA_SLOTS) {
    insSlot.run(
      slot.id,
      slot.slotKey,
      slot.label,
      slot.pageName,
      slot.description,
      slot.imageUrl,
      slot.iconName,
      slot.altText,
      now
    );
  }

  const hasRedesignedLogo = db
    .prepare("SELECT id FROM media_assets WHERE id = 'media_builtin_logo'")
    .get();
  if (!hasRedesignedLogo) {
    db.prepare(
      "UPDATE site_media_slots SET icon_name = 'ChaliyamMark', description = ? WHERE id = 'slot_brand_logo' AND icon_name = 'Anchor' AND image_url IS NULL"
    ).run(
      "Bespoke Chaliyam estuary emblem in the header and footer. Keep default mark, pick any icon, or upload a custom logo."
    );
  }

  const insMedia = db.prepare(`
    INSERT OR IGNORE INTO media_assets (
      id, filename, original_name, url, mime_type, size_bytes, source, created_by_id, created_at
    ) VALUES (?, ?, ?, ?, ?, 0, ?, 'user_super_admin', ?)
  `);
  for (const img of BUILTIN_IMAGES) {
    insMedia.run(img.id, img.filename, img.originalName, img.url, img.mimeType, img.source, now);
  }
}

function seedIfEmpty(db: SqliteDatabase): void {
  const existing = db.prepare("SELECT COUNT(*) as c FROM global_settings").get();
  if (existing && Number(existing.c) > 0) return;

  const now = new Date().toISOString();
  const futureDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();
  const pastDays = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

  // Global Settings
  db.prepare(`
    INSERT INTO global_settings (
      id, platform_name, platform_tagline, free_platform_override,
      announcement_enabled, announcement_text, announcement_tone,
      photo_fallback_email, auto_delete_unapproved_days, default_trial_days,
      platform_fee_percent, seo_title, seo_description,
      nap_address, nap_phone, nap_email, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    "singleton",
    "Chaliyam",
    "Hyper-Local Digital Ecosystem",
    0,
    1,
    "Welcome to Chaliyam Digital Hub — 7-day free trial active for all new businesses & offline-first POS billing accounts.",
    "info",
    PHOTO_FALLBACK_EMAIL,
    14,
    7,
    0,
    "Chaliyam — Hyper-Local Directory, Offline POS, Marketplace, Jobs & Tourism",
    "Discover 76+ Chaliyam shops, pharmacies, schools, KSRTC & Jankar boat timings, rentals, jobs, marketplace listings, communities, and offline-first POS billing in Kozhikode, Kerala.",
    "Chaliyam Harbour Road, Near Yaaram Bus Stop, Kozhikode, Kerala 673301, India",
    "+91 495 247 0100",
    PHOTO_FALLBACK_EMAIL,
    now
  );

  // Subscription plans
  const insPlan = db.prepare(`
    INSERT INTO subscription_plans (
      id, slug, name, description, price_inr, billing_cycle, features,
      is_active, is_default_trial, trial_days, sort_order, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of SEED_SUBSCRIPTION_PLANS) {
    insPlan.run(
      p.id,
      p.slug,
      p.name,
      p.description,
      p.priceInr,
      p.billingCycle,
      JSON.stringify(p.features),
      p.isActive ? 1 : 0,
      p.isDefaultTrial ? 1 : 0,
      p.trialDays,
      p.sortOrder,
      now,
      now
    );
  }

  // Tenants
  const insTenant = db.prepare(`
    INSERT INTO tenants (id, slug, name, gstin, phone, address, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);
  for (const t of SEED_TENANTS) {
    insTenant.run(t.id, t.slug, t.name, t.gstin, t.phone, t.address, now, now);
  }

  // Users (Super Admin + Seeded People + POS Staff + Pending Applicant)
  const insUser = db.prepare(`
    INSERT INTO users (
      id, email, password_hash, full_name, phone, ward, bio, role, status,
      business_request_status, business_request_note, is_prominent,
      prominent_title, prominent_category, tenant_id, subscription_plan_id,
      trial_ends_at, auto_delete_at, approved_at, approved_by_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || PHOTO_FALLBACK_EMAIL).toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "ChangeMe@Chaliyam2026";
  insUser.run(
    "user_super_admin",
    adminEmail,
    hashPassword(adminPassword),
    "Chaliyam Super Admin",
    "+91 495 247 0100",
    "Chaliyam Central",
    "Platform owner and Super Administrator governing Chaliyam's directory, POS tenants, moderation, and backups.",
    "SUPER_ADMIN",
    "approved",
    "none",
    null,
    0,
    null,
    null,
    "tenant_beevis",
    "plan_enterprise",
    null,
    null,
    now,
    "user_super_admin",
    now,
    now
  );

  for (const u of SEED_PROMINENT_PEOPLE) {
    const isPos = u.role === "MANAGER" || u.role === "CASHIER";
    const pass = isPos ? "Chaliyam@POS2026" : "Chaliyam@Demo2026";
    insUser.run(
      u.id,
      u.email.toLowerCase(),
      hashPassword(pass),
      u.fullName,
      u.phone,
      u.ward,
      u.bio,
      u.role,
      u.status,
      ("businessRequestStatus" in u && u.businessRequestStatus) || "none",
      ("businessRequestNote" in u && u.businessRequestNote) || null,
      u.isProminent ? 1 : 0,
      u.prominentTitle,
      u.prominentCategory,
      ("tenantId" in u && u.tenantId) || null,
      "plan_trial_7day",
      futureDays(7),
      u.status === "pending_review" ? futureDays(14) : null,
      u.status === "approved" ? now : null,
      u.status === "approved" ? "user_super_admin" : null,
      now,
      now
    );
  }

  // Directory (all 76 Chaliyam locations!)
  const insDir = db.prepare(`
    INSERT INTO directory_listings (
      id, slug, tenant_id, owner_id, name, category, sub_category, description,
      address, landmark, google_maps_url, lat, lng, phone, whatsapp, email, website,
      main_image, gallery_images, operating_hours, services, products,
      is_featured, is_verified, status, rejection_reason, photo_fallback_ref,
      auto_delete_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'approved', NULL, ?, NULL, ?, ?)
  `);
  const tenantBySlug = new Map(SEED_TENANTS.map((t) => [t.slug, t.id]));
  for (const d of getDirectorySeedWithMaps()) {
    const id = `dir_${String(d.num).padStart(3, "0")}`;
    insDir.run(
      id,
      d.slug,
      d.tenantSlug ? tenantBySlug.get(d.tenantSlug) || null : null,
      d.tenantSlug === "beevis-supermarket" ? "user_beevis_mgr" : null,
      d.name,
      d.category,
      d.subCategory,
      d.description,
      d.address,
      d.landmark,
      d.googleMapsUrl,
      d.lat,
      d.lng,
      d.phone,
      d.whatsapp,
      PHOTO_FALLBACK_EMAIL,
      `https://chaliyam.vercel.app/directory/${d.slug}`,
      d.mainImage,
      JSON.stringify([d.mainImage]),
      JSON.stringify(d.hours),
      JSON.stringify(d.services),
      JSON.stringify(d.products),
      d.isFeatured ? 1 : 0,
      `DIR-${id}`,
      now,
      now
    );
  }

  // Marketplace
  const insMkt = db.prepare(`
    INSERT INTO marketplace_items (
      id, slug, seller_id, seller_name, title, description, category,
      price_inr, is_negotiable, condition, location, contact_phone,
      contact_whatsapp, images, status, auto_delete_at, created_at, updated_at
    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const m of SEED_MARKETPLACE) {
    insMkt.run(
      m.id,
      m.slug,
      m.sellerName,
      m.title,
      m.description,
      m.category,
      m.priceInr,
      m.isNegotiable ? 1 : 0,
      m.condition,
      m.location,
      m.contactPhone,
      m.contactWhatsapp,
      JSON.stringify(m.images),
      m.status,
      m.status === "pending_review" ? futureDays(14) : null,
      now,
      now
    );
  }

  // Jobs
  const insJob = db.prepare(`
    INSERT INTO job_listings (
      id, slug, poster_id, company_name, title, description, work_mode,
      location, salary_text, requirements, contact_email, contact_phone,
      status, auto_delete_at, created_at, updated_at
    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
  `);
  for (const j of SEED_JOBS) {
    insJob.run(
      j.id,
      j.slug,
      j.companyName,
      j.title,
      j.description,
      j.workMode,
      j.location,
      j.salaryText,
      j.requirements,
      j.contactEmail,
      j.contactPhone,
      j.status,
      now,
      now
    );
  }

  // Rentals
  const insRen = db.prepare(`
    INSERT INTO rental_listings (
      id, slug, owner_id, owner_name, title, category, booking_mode,
      description, daily_rate_text, transmission, fuel_type, seats,
      location, contact_phone, contact_whatsapp, images, is_available,
      status, created_at, updated_at
    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const r of SEED_RENTALS) {
    insRen.run(
      r.id,
      r.slug,
      r.ownerName,
      r.title,
      r.category,
      r.bookingMode,
      r.description,
      r.dailyRateText,
      r.transmission,
      r.fuelType,
      r.seats,
      r.location,
      r.contactPhone,
      r.contactWhatsapp,
      JSON.stringify(r.images),
      r.isAvailable ? 1 : 0,
      r.status,
      now,
      now
    );
  }

  // Transport
  const insTr = db.prepare(`
    INSERT INTO transport_schedules (
      id, route_name, service_type, origin, destination, via_stops,
      departures, frequency_note, contact_info, proposed_by_id, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)
  `);
  for (const tr of SEED_TRANSPORT) {
    insTr.run(
      tr.id,
      tr.routeName,
      tr.serviceType,
      tr.origin,
      tr.destination,
      tr.viaStops,
      JSON.stringify(tr.departures),
      tr.frequencyNote,
      tr.contactInfo,
      tr.status,
      now,
      now
    );
  }

  // Tourism
  const insTour = db.prepare(`
    INSERT INTO tourism_spots (
      id, slug, name, spot_type, summary, description, highlights,
      best_time, maps_url, address, image_url, submitted_by_id, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)
  `);
  for (const ts of SEED_TOURISM) {
    insTour.run(
      ts.id,
      ts.slug,
      ts.name,
      ts.spotType,
      ts.summary,
      ts.description,
      JSON.stringify(ts.highlights),
      ts.bestTime,
      ts.mapsUrl,
      ts.address,
      ts.imageUrl,
      ts.status,
      now,
      now
    );
  }

  // Communities
  const insComm = db.prepare(`
    INSERT INTO communities (
      id, slug, name, category, description, ward_or_area, meeting_schedule,
      contact_phone, members, events, image_url, photo_fallback_ref, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of SEED_COMMUNITIES) {
    insComm.run(
      c.id,
      c.slug,
      c.name,
      c.category,
      c.description,
      c.wardOrArea,
      c.meetingSchedule,
      c.contactPhone,
      JSON.stringify(c.members),
      JSON.stringify(c.events),
      c.imageUrl,
      `COMM-${c.id}`,
      c.status,
      now,
      now
    );
  }

  // Freelance Services
  const insFree = db.prepare(`
    INSERT INTO freelance_services (
      id, user_id, title, category, description, rate_text, contact_phone, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const f of SEED_FREELANCE) {
    insFree.run(f.id, f.userId, f.title, f.category, f.description, f.rateText, f.contactPhone, f.status, now, now);
  }

  // POS Products
  const insProd = db.prepare(`
    INSERT INTO pos_products (
      id, tenant_id, sku, barcode, name, category, hsn_code, unit,
      is_loose_item, gst_rate, mrp, selling_price, purchase_price,
      reorder_level, stock_qty, track_batches, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
  `);
  for (const p of SEED_POS_PRODUCTS) {
    insProd.run(
      p.id, p.tenantId, p.sku, p.barcode, p.name, p.category, p.hsnCode,
      p.unit, p.isLooseItem ? 1 : 0, p.gstRate, p.mrp, p.sellingPrice,
      p.purchasePrice, p.reorderLevel, p.stockQty, now, now
    );
  }

  // POS Batches
  const insBat = db.prepare(`
    INSERT INTO pos_batches (id, tenant_id, product_id, batch_number, expiry_date, qty, purchase_rate, selling_rate, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const b of SEED_POS_BATCHES) {
    insBat.run(
      b.id, b.tenantId, b.productId, b.batchNumber, futureDays(b.expiryOffsetDays),
      b.qty, b.purchaseRate, b.sellingRate, now
    );
  }

  // POS Suppliers + Purchases + Ledger
  const insSup = db.prepare(`
    INSERT INTO pos_suppliers (id, tenant_id, name, gstin, phone, email, address, balance_due, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of SEED_POS_SUPPLIERS) {
    insSup.run(s.id, s.tenantId, s.name, s.gstin, s.phone, s.email, s.address, s.balanceDue, now, now);
  }

  db.prepare(`
    INSERT INTO pos_purchases (id, tenant_id, supplier_id, invoice_number, invoice_date, taxable_amount, cgst_amount, sgst_amount, igst_amount, total_amount, paid_amount, items, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
  `).run(
    "pur_1", "tenant_beevis", "sup_1", "KZD/26-27/1042", pastDays(4),
    24000, 600, 600, 25200, 11000,
    JSON.stringify([{ name: "Matta Rice (Palakkadan)", qty: 200, rate: 46, gstRate: 0 }, { name: "Pure Coconut Oil 1L", qty: 50, rate: 232, gstRate: 5 }]),
    "partial", pastDays(4)
  );
  db.prepare(`
    INSERT INTO pos_purchases (id, tenant_id, supplier_id, invoice_number, invoice_date, taxable_amount, cgst_amount, sgst_amount, igst_amount, total_amount, paid_amount, items, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
  `).run(
    "pur_2", "tenant_beevis", "sup_2", "MLD/26-27/0881", pastDays(2),
    8000, 425, 425, 8850, 4000,
    JSON.stringify([{ name: "Milma Fresh Milk 500ml", qty: 120, rate: 25, gstRate: 0 }, { name: "Butter Cookies Box", qty: 40, rate: 80, gstRate: 12 }]),
    "partial", pastDays(2)
  );

  const insLed = db.prepare(`
    INSERT INTO pos_ledger_entries (id, tenant_id, supplier_id, type, amount, reference, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insLed.run("led_1", "tenant_beevis", "sup_1", "purchase", 25200, "KZD/26-27/1042", "Rice & Coconut Oil ITC Invoice", pastDays(4));
  insLed.run("led_2", "tenant_beevis", "sup_1", "payment", -11000, "UPI-990122", "Part NEFT/UPI settlement", pastDays(3));
  insLed.run("led_3", "tenant_beevis", "sup_2", "purchase", 8850, "MLD/26-27/0881", "Dairy & Bakery restock", pastDays(2));
  insLed.run("led_4", "tenant_beevis", "sup_2", "payment", -4000, "CHQ-44110", "Partial payment", pastDays(1));

  // POS Customers
  const insCust = db.prepare(`
    INSERT INTO pos_customers (id, tenant_id, phone, name, email, loyalty_points, total_spent, visit_count, last_visit_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of SEED_POS_CUSTOMERS) {
    insCust.run(c.id, c.tenantId, c.phone, c.name, c.email, c.loyaltyPoints, c.totalSpent, c.visitCount, pastDays(1), now);
  }

  // POS Offers
  const insOff = db.prepare(`
    INSERT INTO pos_offers (id, tenant_id, name, type, value, min_cart_value, target_category, target_product_id, starts_at, ends_at, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const o of SEED_POS_OFFERS) {
    insOff.run(o.id, o.tenantId, o.name, o.type, o.value, o.minCartValue, o.targetCategory, o.targetProductId, pastDays(5), futureDays(45), o.isActive ? 1 : 0, now);
  }

  // Sample completed POS sales across 6 days & 2 counters for rich GST / P&L / Analytics
  const insSale = db.prepare(`
    INSERT INTO pos_sales (
      id, tenant_id, client_sale_id, invoice_number, counter_id, cashier_id,
      customer_phone, customer_name, items, subtotal, discount_total,
      taxable_total, cgst_total, sgst_total, round_off, grand_total,
      payments, loyalty_earned, loyalty_redeemed, status, synced_from_offline, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const sampleSales = [
    { idx: 1, daysAgo: 5, counter: "COUNTER-1", phone: "9847011223", cname: "Ameen Rasheed", method: "upi", items: [{ productId: "prod_1", name: "Matta Rice (Palakkadan)", hsnCode: "1006", qty: 5, unit: "kg", rate: 56, cost: 46, gstRate: 0 }, { productId: "prod_2", name: "Pure Coconut Oil 1L", hsnCode: "1513", qty: 2, unit: "l", rate: 270, cost: 232, gstRate: 5 }] },
    { idx: 2, daysAgo: 4, counter: "COUNTER-2", phone: "9847022334", cname: "Suhara Begum", method: "card", items: [{ productId: "prod_4", name: "Malabar Gold Tea 500g", hsnCode: "0902", qty: 2, unit: "pcs", rate: 199, cost: 168, gstRate: 5 }, { productId: "prod_10", name: "Liquid Detergent 1L", hsnCode: "3402", qty: 2, unit: "l", rate: 189, cost: 145, gstRate: 18 }] },
    { idx: 3, daysAgo: 3, counter: "COUNTER-1", phone: "9847033445", cname: "Prakash Menon", method: "cash", items: [{ productId: "prod_7", name: "Fresh Broiler Chicken", hsnCode: "0207", qty: 2.5, unit: "kg", rate: 172, cost: 140, gstRate: 0 }, { productId: "prod_5", name: "Fresh Tomato (Loose)", hsnCode: "0702", qty: 1.5, unit: "kg", rate: 42, cost: 30, gstRate: 0 }, { productId: "prod_11", name: "Butter Cookies Box", hsnCode: "1905", qty: 2, unit: "box", rate: 105, cost: 80, gstRate: 12 }] },
    { idx: 4, daysAgo: 2, counter: "COUNTER-2", phone: "9847011223", cname: "Ameen Rasheed", method: "split", items: [{ productId: "prod_12", name: "Wayanad Black Pepper", hsnCode: "0904", qty: 0.5, unit: "kg", rate: 690, cost: 580, gstRate: 5 }, { productId: "prod_14", name: "Choice Plum Cake 400g", hsnCode: "1905", qty: 2, unit: "pcs", rate: 215, cost: 165, gstRate: 18 }] },
    { idx: 5, daysAgo: 1, counter: "COUNTER-1", phone: "9847022334", cname: "Suhara Begum", method: "upi", items: [{ productId: "prod_1", name: "Matta Rice (Palakkadan)", hsnCode: "1006", qty: 10, unit: "kg", rate: 56, cost: 46, gstRate: 0 }, { productId: "prod_9", name: "Herbal Bath Soap 125g", hsnCode: "3401", qty: 4, unit: "pcs", rate: 42, cost: 31, gstRate: 18 }, { productId: "prod_13", name: "Chaliyam Honey Jar 250g", hsnCode: "0409", qty: 2, unit: "pcs", rate: 165, cost: 125, gstRate: 5 }] },
    { idx: 6, daysAgo: 0, counter: "COUNTER-1", phone: "9847033445", cname: "Prakash Menon", method: "split", items: [{ productId: "prod_2", name: "Pure Coconut Oil 1L", hsnCode: "1513", qty: 3, unit: "l", rate: 270, cost: 232, gstRate: 5 }, { productId: "prod_6", name: "Small Onion (Sambar Ulli)", hsnCode: "0703", qty: 2, unit: "kg", rate: 76, cost: 58, gstRate: 0 }, { productId: "prod_10", name: "Liquid Detergent 1L", hsnCode: "3402", qty: 1, unit: "l", rate: 189, cost: 145, gstRate: 18 }] },
  ];

  for (const s of sampleSales) {
    let subtotal = 0;
    let cgst = 0;
    let sgst = 0;
    const enriched = s.items.map((it) => {
      const lineTotal = Number((it.qty * it.rate).toFixed(2));
      const base = lineTotal / (1 + it.gstRate / 100);
      const gst = lineTotal - base;
      subtotal += lineTotal;
      cgst += gst / 2;
      sgst += gst / 2;
      return { ...it, lineTotal, gstAmount: Number(gst.toFixed(2)) };
    });
    const grand = Math.round(subtotal);
    const roundOff = Number((grand - subtotal).toFixed(2));
    const taxable = Number((subtotal - cgst - sgst).toFixed(2));
    const payments =
      s.method === "split"
        ? [
            { method: "cash", amount: Math.floor(grand / 2) },
            { method: "upi", amount: grand - Math.floor(grand / 2), reference: `UPI-CHL-${100 + s.idx}` },
          ]
        : [{ method: s.method, amount: grand, reference: s.method === "upi" ? `UPI-CHL-${200 + s.idx}` : undefined }];
    insSale.run(
      `sale_seed_${s.idx}`,
      "tenant_beevis",
      `client-seed-${s.idx}`,
      `CHL-BV-2627-${String(1000 + s.idx)}`,
      s.counter,
      s.counter === "COUNTER-1" ? "user_cashier_1" : "user_beevis_mgr",
      s.phone,
      s.cname,
      JSON.stringify(enriched),
      Number(subtotal.toFixed(2)),
      0,
      taxable,
      Number(cgst.toFixed(2)),
      Number(sgst.toFixed(2)),
      roundOff,
      grand,
      JSON.stringify(payments),
      Math.floor(grand / 100),
      0,
      "completed",
      s.idx === 4 ? 1 : 0,
      pastDays(s.daysAgo)
    );
  }

  db.prepare(`
    INSERT INTO audit_logs (id, actor_id, actor_email, action, target_type, target_id, details, ip_address, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    "audit_seed_1",
    "user_super_admin",
    adminEmail,
    "PLATFORM_BOOTSTRAP",
    "system",
    "chaliyam",
    JSON.stringify({ directoryCount: 76, tenants: 3, posProducts: SEED_POS_PRODUCTS.length }),
    "127.0.0.1",
    now
  );
}

export const ALL_BACKUP_TABLES = [
  "tenants",
  "subscription_plans",
  "users",
  "global_settings",
  "directory_listings",
  "marketplace_items",
  "job_listings",
  "rental_listings",
  "transport_schedules",
  "tourism_spots",
  "communities",
  "freelance_services",
  "photo_submission_requests",
  "audit_logs",
  "pos_products",
  "pos_batches",
  "pos_suppliers",
  "pos_purchases",
  "pos_ledger_entries",
  "pos_customers",
  "pos_offers",
  "pos_sales",
  "category_configs",
  "site_media_slots",
  "media_assets",
  "shop_ads",
  "ad_inquiries",
] as const;

export function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw !== "string") return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
