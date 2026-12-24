import { NextResponse } from "next/server";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { ALL_BACKUP_TABLES, getSqliteDb } from "@/lib/db/sqlite-engine";
import { logAudit } from "@/lib/db/helpers";
import { escapeCsvCell, escapeSqlLiteral, getSession, isAdminRole } from "@/lib/security";

function normalizeBackupRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(row)) {
    if (key === "passwordHash" || key === "password_hash") {
      out[key] = "[REDACTED_FOR_EXPORT]";
    } else if (key === "contentBase64" || key === "content_base64") {
      out[key] = val ? "[OMITTED_BINARY_FOR_EXPORT]" : null;
    } else if (val instanceof Date) {
      out[key] = val.toISOString();
    } else if (typeof val === "object" && val !== null) {
      out[key] = JSON.stringify(val);
    } else {
      out[key] = val;
    }
  }
  return out;
}

export async function GET(req: Request) {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Super Admin or Admin privileges required." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const format = (searchParams.get("format") || "json").toLowerCase();
  const dump: Record<string, Array<Record<string, unknown>>> = {};

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const tableFetchers: Record<(typeof ALL_BACKUP_TABLES)[number], () => Promise<unknown[]>> = {
      tenants: () => prisma.tenant.findMany(),
      subscription_plans: () => prisma.subscriptionPlan.findMany(),
      users: () => prisma.user.findMany(),
      global_settings: () => prisma.globalSetting.findMany(),
      directory_listings: () => prisma.directoryListing.findMany(),
      marketplace_items: () => prisma.marketplaceItem.findMany(),
      job_listings: () => prisma.jobListing.findMany(),
      rental_listings: () => prisma.rentalListing.findMany(),
      transport_schedules: () => prisma.transportSchedule.findMany(),
      tourism_spots: () => prisma.tourismSpot.findMany(),
      communities: () => prisma.community.findMany(),
      freelance_services: () => prisma.freelanceService.findMany(),
      photo_submission_requests: () => prisma.photoSubmissionRequest.findMany(),
      audit_logs: () => prisma.auditLog.findMany(),
      pos_products: () => prisma.posProduct.findMany(),
      pos_batches: () => prisma.posBatch.findMany(),
      pos_suppliers: () => prisma.posSupplier.findMany(),
      pos_purchases: () => prisma.posPurchase.findMany(),
      pos_ledger_entries: () => prisma.posLedgerEntry.findMany(),
      pos_customers: () => prisma.posCustomer.findMany(),
      pos_offers: () => prisma.posOffer.findMany(),
      pos_sales: () => prisma.posSale.findMany(),
      category_configs: () => prisma.categoryConfig.findMany(),
      site_media_slots: () => prisma.siteMediaSlot.findMany(),
      media_assets: () =>
        prisma.mediaAsset.findMany({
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
        }),
      shop_ads: () => prisma.shopAd.findMany(),
      ad_inquiries: () => prisma.adInquiry.findMany(),
    };

    const results = await Promise.all(
      ALL_BACKUP_TABLES.map(async (table) => {
        const rows = (await tableFetchers[table]()) as Array<Record<string, unknown>>;
        return [table, rows.map(normalizeBackupRow)] as const;
      })
    );
    for (const [table, rows] of results) {
      dump[table] = rows;
    }
  } else {
    const db = getSqliteDb();
    for (const table of ALL_BACKUP_TABLES) {
      const rows = db.prepare(`SELECT * FROM ${table}`).all();
      dump[table] = rows.map(normalizeBackupRow);
    }
  }

  await logAudit({
    actorId: session.userId,
    actorEmail: session.email,
    action: "DATABASE_BACKUP_EXPORT",
    targetType: "backup",
    details: { format, tables: ALL_BACKUP_TABLES.length },
  });

  const stamp = new Date().toISOString().slice(0, 10);

  if (format === "csv") {
    const sections: string[] = [];
    for (const table of ALL_BACKUP_TABLES) {
      const rows = dump[table];
      sections.push(`# TABLE: ${table} (${rows.length} rows)`);
      if (rows.length === 0) {
        sections.push("(empty)");
        sections.push("");
        continue;
      }
      const cols = Object.keys(rows[0]);
      sections.push(cols.map(escapeCsvCell).join(","));
      for (const row of rows) {
        sections.push(cols.map((c) => escapeCsvCell(row[c])).join(","));
      }
      sections.push("");
    }
    return new NextResponse(sections.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="chaliyam-backup-${stamp}.csv"`,
      },
    });
  }

  if (format === "sql") {
    const lines: string[] = [
      `-- Chaliyam Hyper-Local Platform Full SQL Backup`,
      `-- Generated: ${new Date().toISOString()}`,
      `-- Target: PostgreSQL / SQLite compatible INSERT dump`,
      `-- Password hashes redacted for export safety.`,
      ``,
    ];
    for (const table of ALL_BACKUP_TABLES) {
      const rows = dump[table];
      lines.push(`-- Table: ${table} (${rows.length} rows)`);
      for (const row of rows) {
        const cols = Object.keys(row);
        const vals = cols.map((c) => escapeSqlLiteral(row[c])).join(", ");
        lines.push(`INSERT INTO ${table} (${cols.join(", ")}) VALUES (${vals});`);
      }
      lines.push("");
    }
    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "application/sql; charset=utf-8",
        "Content-Disposition": `attachment; filename="chaliyam-backup-${stamp}.sql"`,
      },
    });
  }

  return new NextResponse(
    JSON.stringify(
      {
        platform: "Chaliyam Hyper-Local Ecosystem",
        exportedAt: new Date().toISOString(),
        exportedBy: session.email,
        tableCounts: Object.fromEntries(ALL_BACKUP_TABLES.map((t) => [t, dump[t].length])),
        tables: dump,
      },
      null,
      2
    ),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="chaliyam-backup-${stamp}.json"`,
      },
    }
  );
}
