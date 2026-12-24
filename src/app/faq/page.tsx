import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CHALIYAM_FAQS, CHALIYAM_NAP } from "@/lib/constants";
import { JsonLd } from "@/components/seo/JsonLd";

export const metadata: Metadata = {
  title: "Chaliyam Guide, Answers & Voice Search FAQ (AEO / GEO / VSEO)",
  description:
    "Direct answers to popular voice-search and local questions about Chaliyam bakeries, medical stores, KSRTC & Jankar ferry timings, offline POS billing, and tourism.",
};

export default function FaqPage() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: CHALIYAM_FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <JsonLd data={faqSchema} />
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C95B2B]">
        AEO • GEO • MEO • VSEO Knowledge Hub
      </p>
      <h1 className="font-display mt-1 text-3xl font-bold text-[#112329] sm:text-4xl">
        Chaliyam Answers &amp; Quick Facts
      </h1>
      <p className="mt-2 text-sm text-[#4E626A]">
        Authoritative, structured answers written for residents, visitors, search engines, and AI assistants.
      </p>

      <div className="mt-8 space-y-4">
        {CHALIYAM_FAQS.map((f, i) => (
          <article key={i} className="rounded-2xl border border-[#DFDBD2] bg-white p-5 shadow-2xs">
            <h2 className="text-base font-bold text-[#112329] sm:text-lg">{f.q}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#4E626A]">{f.a}</p>
          </article>
        ))}
      </div>

      <div className="mt-10 rounded-2xl border border-[#0E5A68]/20 bg-[#EBF2F3] p-5 text-sm text-[#112329]">
        <h2 className="font-bold">Official Region NAP Reference</h2>
        <p className="mt-1">{CHALIYAM_NAP.name} — {CHALIYAM_NAP.address}</p>
        <p className="mt-1 font-mono-num text-xs">{CHALIYAM_NAP.phone} • {CHALIYAM_NAP.email}</p>
        <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-[#0E5A68]">
          <Link href="/directory" className="underline">Browse Directory →</Link>
          <Link href="/transport" className="underline">Bus &amp; Jankar Charts →</Link>
          <Link href="/tourism" className="underline">Tourism Guide →</Link>
        </div>
      </div>
    </div>
  );
}
