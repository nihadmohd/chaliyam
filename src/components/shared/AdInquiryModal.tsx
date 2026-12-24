"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Mail, Megaphone, X } from "lucide-react";
import { buildAdInquiryMailto, PHOTO_FALLBACK_EMAIL } from "@/lib/constants";

interface AdInquiryModalProps {
  open: boolean;
  onClose: () => void;
  listingId: string;
  listingName: string;
  listingSlug: string;
  inquiryEmail?: string;
  rateCardText?: string;
}

export function AdInquiryModal({
  open,
  onClose,
  listingId,
  listingName,
  listingSlug,
  inquiryEmail = PHOTO_FALLBACK_EMAIL,
  rateCardText,
}: AdInquiryModalProps) {
  const [copied, setCopied] = useState<"email" | "subject" | "body" | null>(null);
  const [serverData, setServerData] = useState<{
    refCode: string;
    targetEmail: string;
    subject: string;
    body: string;
    mailtoUrl: string;
    rateCardText?: string;
  } | null>(null);

  const fallback = buildAdInquiryMailto(
    listingId,
    listingName,
    listingSlug,
    inquiryEmail,
    rateCardText
  );

  const active = serverData || {
    refCode: `AD-${listingId.slice(0, 8).toUpperCase()}`,
    targetEmail: inquiryEmail,
    rateCardText,
    ...fallback,
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/ads/inquire", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId, listingName, listingSlug }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data?.ok) setServerData(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, listingId, listingName, listingSlug]);

  if (!open) return null;

  const copyText = async (val: string, field: "email" | "subject" | "body") => {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(field);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#DFDBD2] bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close ad inquiry modal"
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#4E626A] hover:bg-[#F7F5F0]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-[#FDF2EC] p-2.5 text-[#C95B2B]">
            <Megaphone className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-xl font-bold text-[#112329]">
              Advertise in Designated Shop Spot
            </h3>
            <p className="mt-1 text-xs text-[#4E626A]">
              To place your shop advertisement in this spot, send an email inquiry to the platform Super Admin with your offer details.
            </p>
          </div>
        </div>

        {active.rateCardText && (
          <div className="mt-4 rounded-xl bg-[#EBF2F3] px-3.5 py-2.5 text-xs font-semibold text-[#083A44]">
            {active.rateCardText}
          </div>
        )}

        <ol className="mt-4 space-y-3 text-sm text-[#112329]">
          <li className="rounded-xl bg-[#F7F5F0] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#0E5A68]">
                1. Send Inquiry Email To
              </span>
              <button
                type="button"
                onClick={() => copyText(active.targetEmail, "email")}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-medium text-[#0E5A68] ring-1 ring-[#DFDBD2]"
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
                2. Email Subject
              </span>
              <button
                type="button"
                onClick={() => copyText(active.subject, "subject")}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-medium text-[#0E5A68] ring-1 ring-[#DFDBD2]"
              >
                {copied === "subject" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied === "subject" ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-1 break-all font-mono-num text-xs font-medium">{active.subject}</p>
          </li>

          <li className="rounded-xl bg-[#F7F5F0] p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#0E5A68]">
                3. Inquiry Details (Ref: {active.refCode})
              </span>
              <button
                type="button"
                onClick={() => copyText(active.body, "body")}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-medium text-[#0E5A68] ring-1 ring-[#DFDBD2]"
              >
                {copied === "body" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied === "body" ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-1 whitespace-pre-line text-xs text-[#4E626A]">{active.body}</p>
          </li>
        </ol>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2.5 text-sm font-medium text-[#4E626A] hover:bg-[#F7F5F0]"
          >
            Close
          </button>
          <a
            href={active.mailtoUrl}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C95B2B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#A9491F]"
          >
            <Mail className="h-4 w-4" />
            Open Mail App &amp; Inquire
            <ExternalLink className="h-3.5 w-3.5 opacity-80" />
          </a>
        </div>
      </div>
    </div>
  );
}
