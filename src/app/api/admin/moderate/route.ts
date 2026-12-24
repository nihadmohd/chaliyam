import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { logAudit } from "@/lib/db/helpers";
import { ensureTenantForDirectoryListing } from "@/lib/pos/access";
import { getSession, isAdminRole, randomId, sanitizeText } from "@/lib/security";

const ModerateSchema = z.object({
  entityType: z.enum([
    "user",
    "directory",
    "marketplace",
    "job",
    "rental",
    "transport",
    "tourism",
    "community",
    "freelance",
    "photo_request",
  ]),
  id: z.string().min(1),
  action: z.enum([
    "approve",
    "reject",
    "delete",
    "suspend",
    "promote_business",
    "revert_standard",
    "toggle_prominent",
    "mark_attached",
  ]),
  role: z.enum(["SUPER_ADMIN", "ADMIN", "MANAGER", "CASHIER", "VERIFIED_USER", "STANDARD_USER"]).optional(),
  tenantId: z.string().optional().nullable(),
  prominentTitle: z.string().max(120).optional(),
  reason: z.string().max(300).optional(),
});

const TABLE_MAP: Record<string, string> = {
  directory: "directory_listings",
  marketplace: "marketplace_items",
  job: "job_listings",
  rental: "rental_listings",
  transport: "transport_schedules",
  tourism: "tourism_spots",
  community: "communities",
  freelance: "freelance_services",
  photo_request: "photo_submission_requests",
};

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const parsed = ModerateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid moderation action." }, { status: 400 });
  }

  const { entityType, id, action, role, tenantId, prominentTitle, reason } = parsed.data;
  const nowDate = new Date();
  const now = nowDate.toISOString();

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();

    if (entityType === "user") {
      if (action === "delete") {
        if (id === session.userId) {
          return NextResponse.json({ error: "Cannot delete your own active admin account." }, { status: 400 });
        }
        await prisma.user.deleteMany({ where: { id } });
      } else if (action === "approve") {
        await prisma.user.update({
          where: { id },
          data: {
            status: "approved",
            approvedAt: nowDate,
            approvedById: session.userId,
            autoDeleteAt: null,
          },
        });
      } else if (action === "reject" || action === "suspend") {
        await prisma.user.update({
          where: { id },
          data: { status: action === "reject" ? "rejected" : "suspended" },
        });
      } else if (action === "promote_business") {
        let assignedTenant: string | null =
          tenantId && tenantId !== "auto" ? tenantId : null;
        if (!assignedTenant) {
          const ownedListing = await prisma.directoryListing.findFirst({
            where: { ownerId: id, status: { not: "rejected" } },
            orderBy: { createdAt: "desc" },
            select: { id: true },
          });
          if (ownedListing) {
            assignedTenant = await ensureTenantForDirectoryListing(ownedListing.id, id);
          }
        }
        await prisma.user.update({
          where: { id },
          data: {
            role: role || "MANAGER",
            status: "approved",
            businessRequestStatus: "approved",
            tenantId: assignedTenant,
            approvedAt: nowDate,
            approvedById: session.userId,
          },
        });
      } else if (action === "revert_standard") {
        await prisma.user.update({
          where: { id },
          data: {
            role: "STANDARD_USER",
            businessRequestStatus: "rejected",
            tenantId: null,
          },
        });
      } else if (action === "toggle_prominent") {
        const row = await prisma.user.findUnique({
          where: { id },
          select: { isProminent: true, prominentTitle: true },
        });
        const next = row ? !row.isProminent : true;
        await prisma.user.update({
          where: { id },
          data: {
            isProminent: next,
            prominentTitle: prominentTitle ? sanitizeText(prominentTitle, 120) : row?.prominentTitle,
          },
        });
      }
    } else if (entityType === "photo_request") {
      await prisma.photoSubmissionRequest.update({
        where: { id },
        data: { status: action === "mark_attached" ? "attached" : "closed" },
      });
    } else if (entityType === "directory") {
      if (action === "delete") {
        await prisma.directoryListing.deleteMany({ where: { id } });
      } else if (action === "approve") {
        const approvedRow = await prisma.directoryListing.update({
          where: { id },
          data: {
            status: "approved",
            isVerified: true,
            autoDeleteAt: null,
            rejectionReason: null,
          },
          select: { ownerId: true, tenantId: true },
        });
        if (approvedRow.ownerId && !approvedRow.tenantId) {
          const owner = await prisma.user.findUnique({
            where: { id: approvedRow.ownerId },
            select: { id: true, role: true },
          });
          if (owner && (owner.role === "MANAGER" || owner.role === "CASHIER")) {
            await ensureTenantForDirectoryListing(id, owner.id);
          }
        }
      } else if (action === "reject") {
        await prisma.directoryListing.update({
          where: { id },
          data: {
            status: "rejected",
            rejectionReason: sanitizeText(reason || "Did not meet verification criteria", 300),
          },
        });
      }
    } else if (entityType === "marketplace") {
      if (action === "delete") await prisma.marketplaceItem.deleteMany({ where: { id } });
      else if (action === "approve")
        await prisma.marketplaceItem.update({ where: { id }, data: { status: "approved", autoDeleteAt: null } });
      else if (action === "reject")
        await prisma.marketplaceItem.update({ where: { id }, data: { status: "rejected" } });
    } else if (entityType === "job") {
      if (action === "delete") await prisma.jobListing.deleteMany({ where: { id } });
      else if (action === "approve")
        await prisma.jobListing.update({ where: { id }, data: { status: "approved", autoDeleteAt: null } });
      else if (action === "reject")
        await prisma.jobListing.update({ where: { id }, data: { status: "rejected" } });
    } else if (entityType === "rental") {
      if (action === "delete") await prisma.rentalListing.deleteMany({ where: { id } });
      else if (action === "approve")
        await prisma.rentalListing.update({ where: { id }, data: { status: "approved" } });
      else if (action === "reject")
        await prisma.rentalListing.update({ where: { id }, data: { status: "rejected" } });
    } else if (entityType === "transport") {
      if (action === "delete") await prisma.transportSchedule.deleteMany({ where: { id } });
      else if (action === "approve")
        await prisma.transportSchedule.update({ where: { id }, data: { status: "approved" } });
      else if (action === "reject")
        await prisma.transportSchedule.update({ where: { id }, data: { status: "rejected" } });
    } else if (entityType === "tourism") {
      if (action === "delete") await prisma.tourismSpot.deleteMany({ where: { id } });
      else if (action === "approve")
        await prisma.tourismSpot.update({ where: { id }, data: { status: "approved" } });
      else if (action === "reject")
        await prisma.tourismSpot.update({ where: { id }, data: { status: "rejected" } });
    } else if (entityType === "community") {
      if (action === "delete") await prisma.community.deleteMany({ where: { id } });
      else if (action === "approve")
        await prisma.community.update({ where: { id }, data: { status: "approved" } });
      else if (action === "reject")
        await prisma.community.update({ where: { id }, data: { status: "rejected" } });
    } else if (entityType === "freelance") {
      if (action === "delete") await prisma.freelanceService.deleteMany({ where: { id } });
      else if (action === "approve")
        await prisma.freelanceService.update({ where: { id }, data: { status: "approved" } });
      else if (action === "reject")
        await prisma.freelanceService.update({ where: { id }, data: { status: "rejected" } });
    }

    await logAudit({
      actorId: session.userId,
      actorEmail: session.email,
      action: `ADMIN_${action.toUpperCase()}`,
      targetType: entityType,
      targetId: id,
      details: { role, reason, ref: randomId("mod") },
    });

    return NextResponse.json({ ok: true });
  }

  const db = getSqliteDb();

  if (entityType === "user") {
    if (action === "delete") {
      if (id === session.userId) {
        return NextResponse.json({ error: "Cannot delete your own active admin account." }, { status: 400 });
      }
      db.prepare("DELETE FROM users WHERE id = ?").run(id);
    } else if (action === "approve") {
      db.prepare(
        "UPDATE users SET status = 'approved', approved_at = ?, approved_by_id = ?, auto_delete_at = NULL, updated_at = ? WHERE id = ?"
      ).run(now, session.userId, now, id);
    } else if (action === "reject" || action === "suspend") {
      db.prepare("UPDATE users SET status = ?, updated_at = ? WHERE id = ?").run(
        action === "reject" ? "rejected" : "suspended",
        now,
        id
      );
    } else if (action === "promote_business") {
      let assignedTenant: string | null =
        tenantId && tenantId !== "auto" ? tenantId : null;
      if (!assignedTenant) {
        const ownedListing = db
          .prepare(
            "SELECT id, tenant_id FROM directory_listings WHERE owner_id = ? AND status != 'rejected' ORDER BY created_at DESC LIMIT 1"
          )
          .get(id);
        if (ownedListing) {
          assignedTenant = await ensureTenantForDirectoryListing(String(ownedListing.id), id);
        }
      }
      db.prepare(
        "UPDATE users SET role = ?, status = 'approved', business_request_status = 'approved', tenant_id = ?, approved_at = ?, approved_by_id = ?, updated_at = ? WHERE id = ?"
      ).run(role || "MANAGER", assignedTenant, now, session.userId, now, id);
    } else if (action === "revert_standard") {
      db.prepare(
        "UPDATE users SET role = 'STANDARD_USER', business_request_status = 'rejected', tenant_id = NULL, updated_at = ? WHERE id = ?"
      ).run(now, id);
    } else if (action === "toggle_prominent") {
      const row = db.prepare("SELECT is_prominent FROM users WHERE id = ?").get(id);
      const next = row && Boolean(row.is_prominent) ? 0 : 1;
      db.prepare(
        "UPDATE users SET is_prominent = ?, prominent_title = COALESCE(?, prominent_title), updated_at = ? WHERE id = ?"
      ).run(next, prominentTitle ? sanitizeText(prominentTitle, 120) : null, now, id);
    }
  } else if (entityType === "photo_request") {
    db.prepare("UPDATE photo_submission_requests SET status = ? WHERE id = ?").run(
      action === "mark_attached" ? "attached" : "closed",
      id
    );
  } else {
    const table = TABLE_MAP[entityType];
    if (!table) return NextResponse.json({ error: "Unknown entity type." }, { status: 400 });
    if (action === "delete") {
      db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id);
    } else if (action === "approve") {
      if (entityType === "directory") {
        db.prepare(
          "UPDATE directory_listings SET status = 'approved', is_verified = 1, auto_delete_at = NULL, rejection_reason = NULL, updated_at = ? WHERE id = ?"
        ).run(now, id);
        const approvedRow = db
          .prepare("SELECT owner_id, tenant_id FROM directory_listings WHERE id = ?")
          .get(id);
        if (approvedRow?.owner_id && !approvedRow.tenant_id) {
          const owner = db
            .prepare("SELECT id, role FROM users WHERE id = ?")
            .get(String(approvedRow.owner_id));
          if (owner && (owner.role === "MANAGER" || owner.role === "CASHIER")) {
            await ensureTenantForDirectoryListing(id, String(owner.id));
          }
        }
      } else if (entityType === "marketplace" || entityType === "job") {
        db.prepare(`UPDATE ${table} SET status = 'approved', auto_delete_at = NULL, updated_at = ? WHERE id = ?`).run(
          now,
          id
        );
      } else {
        db.prepare(`UPDATE ${table} SET status = 'approved', updated_at = ? WHERE id = ?`).run(now, id);
      }
    } else if (action === "reject") {
      if (entityType === "directory") {
        db.prepare(
          "UPDATE directory_listings SET status = 'rejected', rejection_reason = ?, updated_at = ? WHERE id = ?"
        ).run(sanitizeText(reason || "Did not meet verification criteria", 300), now, id);
      } else {
        db.prepare(`UPDATE ${table} SET status = 'rejected', updated_at = ? WHERE id = ?`).run(now, id);
      }
    }
  }

  await logAudit({
    actorId: session.userId,
    actorEmail: session.email,
    action: `ADMIN_${action.toUpperCase()}`,
    targetType: entityType,
    targetId: id,
    details: { role, reason, ref: randomId("mod") },
  });

  return NextResponse.json({ ok: true });
}
