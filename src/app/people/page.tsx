import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, Phone, UserCheck, Briefcase } from "lucide-react";
import { getApprovedPeopleData } from "@/lib/db/public-queries";
import { getCategoryConfigMap } from "@/lib/db/media-helpers";
import { CategoryIcon } from "@/lib/icons";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "People, Leaders & Freelancers in Chaliyam",
  description: "Highlighted grid of ward members, coastal police, local leaders, doctors, educators, and verified freelance services in Chaliyam.",
};

export default async function PeoplePage() {
  const [{ prominent, members, freelance }, categoryMap] = await Promise.all([
    getApprovedPeopleData(),
    getCategoryConfigMap("people"),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-[#DFDBD2] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C95B2B]">
            People &amp; Profiles Directory
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#112329] sm:text-4xl">
            Prominent Figures &amp; Local Talent
          </h1>
          <p className="mt-1.5 text-sm text-[#4E626A]">
            Ward members, coastal beat police, local leaders, physicians, educators, and approved freelance service providers.
          </p>
        </div>
        <Link
          href="/auth"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#083A44]"
        >
          Manage My Profile / Showcase Freelance Work
        </Link>
      </div>

      {/* Prominent Highlighted Grid */}
      <section className="mt-8">
        <h2 className="font-display text-2xl font-bold text-[#112329]">
          Prominent Figures (Highlighted Civic Grid)
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {prominent.map((p) => {
            const catCfg = p.prominentCategory ? categoryMap[p.prominentCategory] : undefined;
            return (
              <div
                key={p.id}
                className="rounded-3xl border-2 border-[#0E5A68]/20 bg-gradient-to-br from-white to-[#EBF2F3]/60 p-5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  {p.avatarUrl ? (
                    <img
                      src={p.avatarUrl}
                      alt={p.fullName}
                      className="h-14 w-14 rounded-2xl object-cover shadow-sm ring-1 ring-[#0E5A68]/20"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0E5A68] text-lg font-bold text-white shadow-sm">
                      {p.fullName
                        .split(" ")
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")}
                    </div>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF2EC] px-2.5 py-1 text-[11px] font-semibold text-[#C95B2B]">
                    {catCfg && (
                      <CategoryIcon
                        iconName={catCfg.iconName}
                        iconImageUrl={catCfg.iconImageUrl}
                        className="h-3 w-3"
                      />
                    )}
                    {catCfg?.label || p.prominentCategory?.replace(/_/g, " ") || "Leader"}
                  </span>
                </div>
              <h3 className="mt-4 text-lg font-bold text-[#112329]">{p.fullName}</h3>
              <p className="text-sm font-semibold text-[#C95B2B]">{p.prominentTitle}</p>
              <p className="mt-1 inline-flex items-center gap-1 text-xs text-[#0E5A68]">
                <UserCheck className="h-3.5 w-3.5" />
                {p.ward}
              </p>
              <p className="mt-3 text-xs leading-relaxed text-[#4E626A]">{p.bio}</p>
              {p.phone && (
                <a
                  href={`tel:${p.phone}`}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-[#112329] ring-1 ring-[#DFDBD2] hover:bg-[#0E5A68] hover:text-white"
                >
                  <Phone className="h-3.5 w-3.5" />
                  {p.phone}
                </a>
              )}
            </div>
            );
          })}
        </div>
      </section>

      {/* Freelance Services */}
      <section className="mt-12">
        <h2 className="font-display text-2xl font-bold text-[#112329]">
          Verified Freelance Work &amp; Local Services
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          {freelance.map((f) => {
            const catCfg = categoryMap[f.category];
            return (
              <div key={f.id} className="overflow-hidden rounded-2xl border border-[#DFDBD2] bg-white shadow-2xs">
                {f.imageUrl && (
                  <div className="h-40 w-full overflow-hidden bg-[#F7F5F0]">
                    <img src={f.imageUrl} alt={f.title} className="h-full w-full object-cover" />
                  </div>
                )}
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF2F3] px-2.5 py-0.5 text-[11px] font-semibold text-[#0E5A68]">
                      {catCfg && (
                        <CategoryIcon
                          iconName={catCfg.iconName}
                          iconImageUrl={catCfg.iconImageUrl}
                          className="h-3 w-3"
                        />
                      )}
                      {f.category}
                    </span>
                    <Briefcase className="h-4 w-4 text-[#C95B2B]" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-[#112329]">{f.title}</h3>
                  <p className="text-xs font-medium text-[#0E5A68]">
                    {f.userName} • {f.userWard}
                  </p>
                  <p className="mt-2 text-xs text-[#4E626A]">{f.description}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-[#F0EDE6] pt-3">
                    <span className="text-xs font-semibold text-[#112329]">{f.rateText}</span>
                    <a href={`tel:${f.contactPhone}`} className="text-xs font-bold text-[#0E5A68] hover:underline">
                      Call →
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Registered Members */}
      <section className="mt-12">
        <h2 className="font-display text-2xl font-bold text-[#112329]">
          Registered Ecosystem Members
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {members.map((m) => (
            <div key={m.id} className="rounded-2xl border border-[#DFDBD2] bg-white p-4">
              <div className="flex items-center gap-2.5">
                {m.avatarUrl ? (
                  <img
                    src={m.avatarUrl}
                    alt={m.fullName}
                    className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-[#DFDBD2]"
                  />
                ) : (
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#0E5A68]" />
                )}
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-[#112329]">{m.fullName}</h3>
                  <p className="text-xs font-medium text-[#C95B2B]">{m.role.replace(/_/g, " ")}</p>
                </div>
              </div>
              <p className="mt-2 text-xs text-[#4E626A]">{m.ward || "Chaliyam"}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
