import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";
import { logAudit } from "@/lib/db/helpers";
import { getMediaAssets } from "@/lib/db/media-helpers";
import {
  getSession,
  isAdminRole,
  randomId,
  sanitizeImageUrl,
  sanitizeSvg,
  sanitizeText,
} from "@/lib/security";

const ALLOWED_EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
  "image/x-icon": ".ico",
  "image/vnd.microsoft.icon": ".ico",
};

// Keep within Vercel Serverless Function 4.5 MB request body ceiling
const MAX_BYTES = 4 * 1024 * 1024;

export async function GET() {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  return NextResponse.json({ assets: await getMediaAssets() });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const contentType = req.headers.get("content-type") || "";
  const now = new Date();
  const nowIso = now.toISOString();

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be between 1 byte and 4 MB." },
        { status: 400 }
      );
    }

    const mime = file.type.toLowerCase();
    const extFromName = path.extname(file.name).toLowerCase();
    const ext =
      ALLOWED_EXT_BY_MIME[mime] ||
      ([".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".ico"].includes(extFromName)
        ? extFromName === ".jpeg"
          ? ".jpg"
          : extFromName
        : "");
    if (!ext) {
      return NextResponse.json(
        { error: "Unsupported image format. Use JPG, PNG, WEBP, GIF, SVG, or ICO." },
        { status: 400 }
      );
    }

    const id = randomId("media");
    const filename = `${id}${ext}`;

    let buffer: Buffer = Buffer.from(await file.arrayBuffer());
    if (ext === ".svg") {
      const cleaned = sanitizeSvg(buffer.toString("utf8"));
      buffer = Buffer.from(cleaned, "utf8");
    }

    // Best-effort local disk cache when writable (Vercel serverless disk is read-only; DB holds contentBase64)
    try {
      const uploadsDir = path.join(process.cwd(), "data", "uploads");
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }
      fs.writeFileSync(path.join(uploadsDir, filename), buffer);
    } catch {
      // Serverless / read-only filesystem: served directly from MediaAsset.contentBase64
    }

    const contentBase64 = buffer.toString("base64");
    const url = `/api/uploads/${filename}`;
    const originalName = sanitizeText(file.name || filename, 180) || filename;
    const resolvedMime = mime || (ext === ".svg" ? "image/svg+xml" : "image/jpeg");

    if (isPostgresEnabled()) {
      const prisma = await getPrisma();
      await prisma.mediaAsset.create({
        data: {
          id,
          filename,
          originalName,
          url,
          mimeType: resolvedMime,
          sizeBytes: buffer.length,
          source: "upload",
          contentBase64,
          createdById: session.userId,
          createdAt: now,
        },
      });
    } else {
      const db = getSqliteDb();
      db.prepare(`
        INSERT INTO media_assets (
          id, filename, original_name, url, mime_type, size_bytes, source, content_base64, created_by_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'upload', ?, ?, ?)
      `).run(id, filename, originalName, url, resolvedMime, buffer.length, contentBase64, session.userId, nowIso);
    }

    await logAudit({
      actorId: session.userId,
      actorEmail: session.email,
      action: "ADMIN_MEDIA_UPLOADED",
      targetType: "media_asset",
      targetId: id,
      details: { filename, originalName, size: buffer.length },
    });

    return NextResponse.json({
      ok: true,
      asset: {
        id,
        filename,
        originalName,
        url,
        mimeType: resolvedMime,
        sizeBytes: buffer.length,
        source: "upload",
        createdById: session.userId,
        createdAt: nowIso,
      },
    });
  }

  // JSON URL registration
  const body = (await req.json().catch(() => null)) as { url?: string; name?: string } | null;
  const cleanUrl = sanitizeImageUrl(body?.url);
  if (!cleanUrl) {
    return NextResponse.json(
      { error: "Provide a valid image URL (/..., http://, or https://)." },
      { status: 400 }
    );
  }

  const id = randomId("media");
  const originalName = sanitizeText(body?.name || cleanUrl.split("/").pop() || "External Image", 180);

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    await prisma.mediaAsset.create({
      data: {
        id,
        filename: id,
        originalName,
        url: cleanUrl,
        mimeType: "image/url",
        sizeBytes: 0,
        source: "external",
        createdById: session.userId,
        createdAt: now,
      },
    });
  } else {
    const db = getSqliteDb();
    db.prepare(`
      INSERT INTO media_assets (
        id, filename, original_name, url, mime_type, size_bytes, source, created_by_id, created_at
      ) VALUES (?, ?, ?, ?, 'image/url', 0, 'external', ?, ?)
    `).run(id, id, originalName, cleanUrl, session.userId, nowIso);
  }

  await logAudit({
    actorId: session.userId,
    actorEmail: session.email,
    action: "ADMIN_MEDIA_LINKED",
    targetType: "media_asset",
    targetId: id,
    details: { url: cleanUrl, originalName },
  });

  return NextResponse.json({
    ok: true,
    asset: {
      id,
      filename: id,
      originalName,
      url: cleanUrl,
      mimeType: "image/url",
      sizeBytes: 0,
      source: "external",
      createdById: session.userId,
      createdAt: nowIso,
    },
  });
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Asset id required." }, { status: 400 });
  }

  let source = "";
  let filename = "";
  let url = "";

  if (isPostgresEnabled()) {
    const prisma = await getPrisma();
    const row = await prisma.mediaAsset.findUnique({ where: { id } });
    if (!row) {
      return NextResponse.json({ error: "Media asset not found." }, { status: 404 });
    }
    if (row.source === "builtin") {
      return NextResponse.json(
        { error: "Built-in starter images cannot be deleted from disk." },
        { status: 400 }
      );
    }
    source = row.source;
    filename = row.filename;
    url = row.url;
    await prisma.mediaAsset.delete({ where: { id } });
  } else {
    const db = getSqliteDb();
    const row = db.prepare("SELECT id, source, filename, url FROM media_assets WHERE id = ?").get(id);
    if (!row) {
      return NextResponse.json({ error: "Media asset not found." }, { status: 404 });
    }
    if (String(row.source) === "builtin") {
      return NextResponse.json(
        { error: "Built-in starter images cannot be deleted from disk." },
        { status: 400 }
      );
    }
    source = String(row.source);
    filename = String(row.filename || "");
    url = String(row.url);
    db.prepare("DELETE FROM media_assets WHERE id = ?").run(id);
  }

  if (source === "upload" && filename) {
    try {
      const safeName = path.basename(filename);
      const filePath = path.join(process.cwd(), "data", "uploads", safeName);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // Safe on read-only serverless filesystems
    }
  }

  await logAudit({
    actorId: session.userId,
    actorEmail: session.email,
    action: "ADMIN_MEDIA_DELETED",
    targetType: "media_asset",
    targetId: id,
    details: { url },
  });

  return NextResponse.json({ ok: true });
}
