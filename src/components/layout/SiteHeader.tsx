"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Compass,
  Store,
  Calculator,
  ShoppingBag,
  Briefcase,
  Car,
  Bus,
  Users,
  ShieldCheck,
  UserCircle,
  Menu,
  X,
  Home,
  Megaphone,
  ChevronDown,
  HelpCircle,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { cn } from "@/lib/utils";
import { SmartBackButton } from "@/components/ui/SmartBackButton";
import { BrandLogoBadge } from "./BrandLogoBadge";

const PRIMARY_NAV = [
  { href: "/directory", label: "Directory", icon: Store },
  { href: "/pos", label: "Offline POS", icon: Calculator },
  { href: "/marketplace", label: "Market", icon: ShoppingBag },
  { href: "/transport", label: "Transport", icon: Bus },
  { href: "/tourism", label: "Tourism", icon: Compass },
];

const MORE_NAV = [
  { href: "/jobs", label: "Job Portal", icon: Briefcase, desc: "Full-time, part-time, WFH & local jobs" },
  { href: "/rentals", label: "Rentals & Drivers", icon: Car, desc: "Cars, EVs, vans & acting drivers (COD)" },
  { href: "/community", label: "Communities", icon: Users, desc: "Clubs, Kudumbashree, parties & events" },
  { href: "/people", label: "People & Leaders", icon: UserCircle, desc: "Prominent figures & freelancers" },
  { href: "/faq", label: "Chaliyam Guide & FAQ", icon: HelpCircle, desc: "Answers, maps & voice search guide" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { user, settings, refreshAuth } = useAppStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    setMobileOpen(false);
    setMoreOpen(false);
  }, [pathname]);

  const isAdmin = user?.role === "SUPER_ADMIN" || user?.role === "ADMIN";
  const showAnnouncement =
    !bannerDismissed &&
    ((settings?.announcementEnabled && settings?.announcementText) ||
      settings?.freePlatformOverride);

  return (
    <>
      {showAnnouncement && (
        <div
          className={cn(
            "no-print relative flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white",
            settings?.freePlatformOverride
              ? "bg-emerald-700"
              : settings?.announcementTone === "warning"
                ? "bg-[#C95B2B]"
                : "bg-[#083A44]"
          )}
        >
          <Megaphone className="h-3.5 w-3.5 shrink-0 opacity-90" />
          <p className="truncate text-center">
            {settings?.freePlatformOverride
              ? "100% Free Platform Mode is ACTIVE — All Chaliyam plans, directory pages & POS tools are free right now."
              : settings?.announcementText}
          </p>
          <button
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="ml-2 shrink-0 rounded-full p-0.5 hover:bg-white/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <header className="no-print sticky top-0 z-40 border-b border-[#DFDBD2]/90 bg-[#F7F5F0]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {pathname !== "/" && (
              <SmartBackButton compact className="hidden sm:inline-flex" />
            )}
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-xl pr-2 transition hover:opacity-90"
            >
              <BrandLogoBadge size="sm" />
              <div className="leading-tight">
                <span className="font-display flex items-baseline gap-0.5 text-lg font-bold tracking-tight text-[#112329]">
                  Chaliyam
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full bg-[#C95B2B]"
                    aria-hidden="true"
                  />
                </span>
                <span className="hidden text-[10px] font-semibold uppercase tracking-[0.12em] text-[#4E626A] sm:block">
                  Kozhikode • Kerala
                </span>
              </div>
            </Link>
          </div>

          <nav aria-label="Primary Navigation" className="hidden items-center gap-1 lg:flex">
            {PRIMARY_NAV.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition",
                    active
                      ? "bg-[#0E5A68] text-white shadow-xs"
                      : "text-[#112329] hover:bg-[#EBF2F3] hover:text-[#0E5A68]"
                  )}
                >
                  <item.icon className="h-3.5 w-3.5" />
                  {item.label}
                </Link>
              );
            })}

            <div className="relative">
              <button
                onClick={() => setMoreOpen((v) => !v)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-medium text-[#112329] transition hover:bg-[#EBF2F3]",
                  moreOpen && "bg-[#EBF2F3] text-[#0E5A68]"
                )}
              >
                Explore
                <ChevronDown className={cn("h-3.5 w-3.5 transition", moreOpen && "rotate-180")} />
              </button>
              {moreOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMoreOpen(false)} />
                  <div className="absolute right-0 top-12 z-20 w-72 rounded-2xl border border-[#DFDBD2] bg-white p-2 shadow-xl">
                    {MORE_NAV.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="flex items-start gap-3 rounded-xl p-2.5 transition hover:bg-[#F7F5F0]"
                      >
                        <div className="rounded-lg bg-[#EBF2F3] p-2 text-[#0E5A68]">
                          <item.icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-[#112329]">{item.label}</div>
                          <div className="text-xs text-[#4E626A]">{item.desc}</div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </>
              )}
            </div>
          </nav>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <Link
                href="/admin"
                className="hidden items-center gap-1.5 rounded-xl bg-[#FDF2EC] px-3 py-2 text-xs font-semibold text-[#C95B2B] ring-1 ring-[#C95B2B]/25 transition hover:bg-[#C95B2B] hover:text-white sm:inline-flex"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}
            <Link
              href={user ? "/auth" : "/auth"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm",
                user
                  ? "bg-white text-[#112329] ring-1 ring-[#DFDBD2] hover:bg-[#EBF2F3]"
                  : "bg-[#112329] text-white hover:bg-[#0E5A68]"
              )}
            >
              <UserCircle className="h-4 w-4" />
              <span className="max-w-[90px] truncate">
                {user ? user.fullName.split(" ")[0] : "Sign In"}
              </span>
            </Link>
            <button
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#DFDBD2] bg-white text-[#112329] lg:hidden"
            >
              {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Foldable Slide-Down Drawer */}
        {mobileOpen && (
          <div className="border-t border-[#DFDBD2] bg-white px-4 py-4 shadow-lg lg:hidden">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#4E626A]">
                All Chaliyam Workspaces
              </span>
              {pathname !== "/" && <SmartBackButton compact />}
            </div>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {[...PRIMARY_NAV, ...MORE_NAV.map(({ href, label, icon }) => ({ href, label, icon }))].map(
                (item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium",
                        active ? "bg-[#0E5A68] text-white" : "bg-[#F7F5F0] text-[#112329]"
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                }
              )}
              <Link
                href="/admin"
                className="flex items-center gap-2.5 rounded-xl bg-[#FDF2EC] px-3 py-2.5 text-sm font-semibold text-[#C95B2B]"
              >
                <ShieldCheck className="h-4 w-4" />
                Super Admin Panel
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Mobile & Foldable Thumb Bottom Dock */}
      <nav
        aria-label="Mobile Bottom Dock"
        className="no-print fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#DFDBD2] bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur-md md:hidden"
      >
        {[
          { href: "/", label: "Home", icon: Home },
          { href: "/directory", label: "Shops", icon: Store },
          { href: "/pos", label: "POS", icon: Calculator },
          { href: "/marketplace", label: "Market", icon: ShoppingBag },
          { href: "/transport", label: "Transit", icon: Bus },
        ].map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition",
                active ? "text-[#0E5A68]" : "text-[#4E626A]"
              )}
            >
              <item.icon className={cn("h-4.5 w-4.5", active && "stroke-[2.5]")} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
