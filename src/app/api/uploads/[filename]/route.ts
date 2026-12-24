import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getPrisma, isPostgresEnabled } from "@/lib/db/prisma";
import { getSqliteDb } from "@/lib/db/sqlite-engine";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  const { filename } = await params;
  const safeName = path.basename(filename);
  if (!safeName || !/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    return NextResponse.json({ error: "Invalid filename." }, { status: 400 });
  }

  const ext = path.extname(safeName).toLowerCase();
  const mime = MIME_BY_EXT[ext];
  if (!mime) {
    return NextResponse.json({ error: "Unsupported file type." }, { status: 400 });
  }

  let buf: Buffer | null = null;
  let resolvedMime = mime;

  // 1. Fast local disk check when available
  try {
    const filePath = path.join(process.cwd(), "data", "uploads", safeName);
    if (fs.existsSync(filePath)) {
      buf = fs.readFileSync(filePath);
    }
  } catch {
    // Ignore disk check errors in serverless environments
  }

  // 2. Database fallback (persistent across Vercel serverless & Neon PostgreSQL)
  if (!buf) {
    if (isPostgresEnabled()) {
      const prisma = await getPrisma();
      const row = await prisma.mediaAsset.findFirst({
        where: { filename: safeName },
        select: { contentBase64: true, mimeType: true },
      });
      if (row?.contentBase64) {
        buf = Buffer.from(row.contentBase64, "base64");
        if (row.mimeType && row.mimeType.startsWith("image/")) {
          resolvedMime = row.mimeType;
        }
      }
    } else {
      const db = getSqliteDb();
      const row = db
        .prepare("SELECT content_base64, mime_type FROM media_assets WHERE filename = ? LIMIT 1")
        .get(safeName);
      if (row && row.content_base64) {
        buf = Buffer.from(String(row.content_base64), "base64");
        if (row.mime_type && String(row.mime_type).startsWith("image/")) {
          resolvedMime = String(row.mime_type);
        }
      }
    }
  }

  if (!buf) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  const headers: Record<string, string> = {
    "Content-Type": resolvedMime,
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  };
  if (ext === ".svg" || resolvedMime === "image/svg+xml") {
    headers["Content-Security-Policy"] = "sandbox";
  }

  return new NextResponse(new Uint8Array(buf), { status: 200, headers });
}
