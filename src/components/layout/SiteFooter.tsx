import Link from "next/link";
import { MapPin, Phone, Mail, ShieldCheck, ExternalLink } from "lucide-react";
import { CHALIYAM_NAP, PHOTO_FALLBACK_EMAIL, SITE_URL } from "@/lib/constants";
import { BrandLogoBadge } from "./BrandLogoBadge";

export function SiteFooter() {
  return (
    <footer className="no-print mt-16 border-t border-[#DFDBD2] bg-[#0B2229] text-[#E6ECEE]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <BrandLogoBadge size="md" />
              <div>
                <p className="font-display flex items-baseline gap-0.5 text-xl font-bold text-white">
                  Chaliyam
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full bg-[#C95B2B]"
                    aria-hidden="true"
                  />
                </p>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#8FA8B0]">
                  Hyper-Local Ecosystem
                </p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-[#B2C4C9]">
              Connecting shops, clinics, schools, KSRTC & Jankar ferry schedules, rentals,
              communities, tourism, and offline-first GST billing across Chaliyam, Kozhikode.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs text-[#E6ECEE]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#7FD1C8]" />
              Verified Local Governance • Multi-Tenant POS
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8FA8B0]">
              Ecosystem Modules
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/directory" className="hover:text-white">Local Directory (76+ Places)</Link></li>
              <li><Link href="/pos" className="hover:text-white">Offline-First POS Billing</Link></li>
              <li><Link href="/marketplace" className="hover:text-white">Hyper-Local Marketplace</Link></li>
              <li><Link href="/jobs" className="hover:text-white">Chaliyam Job Portal</Link></li>
              <li><Link href="/rentals" className="hover:text-white">Vehicle & Driver Rentals</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8FA8B0]">
              Region & People
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/transport" className="hover:text-white">Bus & Jankar Time Charts</Link></li>
              <li><Link href="/tourism" className="hover:text-white">Tourism, Food & Stays</Link></li>
              <li><Link href="/community" className="hover:text-white">Clubs, Parties & Kudumbashree</Link></li>
              <li><Link href="/people" className="hover:text-white">Prominent Figures & Freelancers</Link></li>
              <li><Link href="/faq" className="hover:text-white">Voice Search Guide & FAQs</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8FA8B0]">
              Consistent NAP & Maps
            </h3>
            <div className="mt-4 space-y-3 text-sm text-[#B2C4C9]">
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E08A5E]" />
                <span>{CHALIYAM_NAP.address}</span>
              </p>
              <p className="flex items-center gap-2 font-mono-num text-xs">
                <Phone className="h-4 w-4 shrink-0 text-[#7FD1C8]" />
                {CHALIYAM_NAP.phone}
              </p>
              <p className="flex items-center gap-2 text-xs">
                <Mail className="h-4 w-4 shrink-0 text-[#7FD1C8]" />
                <a href={`mailto:${PHOTO_FALLBACK_EMAIL}`} className="hover:text-white">
                  {PHOTO_FALLBACK_EMAIL}
                </a>
              </p>
              <a
                href="https://www.google.com/maps/search/?api=1&query=Chaliyam,+Kozhikode,+Kerala+673301"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E5A68] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#137284]"
              >
                Open Chaliyam on Maps
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-[#8FA8B0] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Chaliyam Digital Ecosystem ({SITE_URL}). All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/sitemap.xml" className="hover:text-white">Sitemap</Link>
            <Link href="/robots.txt" className="hover:text-white">Robots</Link>
            <Link href="/auth" className="hover:text-white">Register / Sign In</Link>
            <Link href="/admin" className="hover:text-white">Admin Control Panel</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
