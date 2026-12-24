"use client";

import React, { useEffect, useState } from "react";
import { Mail, Copy, Check, X, ExternalLink, ImageOff } from "lucide-react";
import { buildPhotoFallbackMailto, PHOTO_FALLBACK_EMAIL } from "@/lib/constants";

interface PhotoFallbackModalProps {
  open: boolean;
  onClose: () => void;
  entityType: string;
  entityId: string;
  entityName: string;
  uploadFailedReason?: string;
}

export function PhotoFallbackModal({
  open,
  onClose,
  entityType,
  entityId,
  entityName,
  uploadFailedReason,
}: PhotoFallbackModalProps) {
  const [copied, setCopied] = useState<"subject" | "body" | "email" | null>(null);
  const [serverRef, setServerRef] = useState<{
    refCode: string;
    targetEmail: string;
    subject: string;
    body: string;
    mailtoUrl: string;
  } | null>(null);

  const fallback = buildPhotoFallbackMailto(entityType, entityId, entityName, PHOTO_FALLBACK_EMAIL);
  const active = serverRef || {
    refCode: `${entityType.toUpperCase()}-${entityId.slice(0, 8)}`,
    targetEmail: PHOTO_FALLBACK_EMAIL,
    ...fallback,
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/photo-fallback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entityType, entityId, entityName }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.ok) setServerRef(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, entityType, entityId, entityName]);

  if (!open) return null;

  const copyText = async (val: string, which: "subject" | "body" | "email") => {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(which);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Fallback silent
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-lg rounded-2xl border border-[#DFDBD2] bg-white p-6 shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Close photo fallback instructions"
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#4E626A] hover:bg-[#F7F5F0]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-[#FDF2EC] p-2.5 text-[#C95B2B]">
            <ImageOff className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-xl font-semibold text-[#112329]">
              Photo Upload Email Fallback
            </h3>
            <p className="mt-1 text-xs text-[#4E626A]">
              {uploadFailedReason ||
                "If direct photo upload fails or is unavailable on slow coastal connections, send your photos manually for admin attachment."}
            </p>
          </div>
        </div>

        <ol className="mt-5 space-y-3 text-sm text-[#112329]">
          <li className="rounded-xl bg-[#F7F5F0] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#0E5A68]">
                1. Send Photos To
              </span>
              <button
                onClick={() => copyText(active.targetEmail, "email")}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-medium text-[#0E5A68] ring-1 ring-[#DFDBD2] hover:bg-[#EBF2F3]"
              >
                {copied === "email" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied === "email" ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-1 font-mono-num text-sm font-semibold">{active.targetEmail}</p>
          </li>

          <li className="rounded-xl bg-[#F7F5F0] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#0E5A68]">
                2. Use Exact Subject Line
              </span>
              <button
                onClick={() => copyText(active.subject, "subject")}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-medium text-[#0E5A68] ring-1 ring-[#DFDBD2] hover:bg-[#EBF2F3]"
              >
                {copied === "subject" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied === "subject" ? "Copied" : "Copy Subject"}
              </button>
            </div>
            <p className="mt-1 break-all font-mono-num text-xs font-medium text-[#112329]">
              {active.subject}
            </p>
          </li>

          <li className="rounded-xl bg-[#F7F5F0] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#0E5A68]">
                3. Attach High-Res Photos (Ref: {active.refCode})
              </span>
              <button
                onClick={() => copyText(active.body, "body")}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-medium text-[#0E5A68] ring-1 ring-[#DFDBD2] hover:bg-[#EBF2F3]"
              >
                {copied === "body" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied === "body" ? "Copied" : "Copy Body"}
              </button>
            </div>
            <p className="mt-1 whitespace-pre-line text-xs text-[#4E626A]">{active.body}</p>
          </li>
        </ol>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-xl px-4 py-2.5 text-sm font-medium text-[#4E626A] hover:bg-[#F7F5F0]"
          >
            Done
          </button>
          <a
            href={active.mailtoUrl}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0E5A68] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#083A44]"
          >
            <Mail className="h-4 w-4" />
            Open Mail App
            <ExternalLink className="h-3.5 w-3.5 opacity-80" />
          </a>
        </div>
      </div>
    </div>
  );
}
