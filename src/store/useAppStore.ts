"use client";

import { create } from "zustand";
import type { GlobalSettingsDTO } from "@/lib/db/helpers";
import type { SiteMediaSlotDTO } from "@/lib/db/media-helpers";

export interface AuthUserSummary {
  id: string;
  email: string;
  fullName: string;
  role: string;
  status: string;
  tenantId: string | null;
  businessRequestStatus?: string;
  trialEndsAt?: string | null;
}

interface AppState {
  user: AuthUserSummary | null;
  settings: GlobalSettingsDTO | null;
  siteSlots: Record<string, SiteMediaSlotDTO>;
  authLoaded: boolean;
  setUser: (user: AuthUserSummary | null) => void;
  setSettings: (settings: GlobalSettingsDTO | null) => void;
  setSiteSlots: (siteSlots: Record<string, SiteMediaSlotDTO>) => void;
  setAuthLoaded: (loaded: boolean) => void;
  refreshAuth: () => Promise<void>;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  settings: null,
  siteSlots: {},
  authLoaded: false,
  setUser: (user) => set({ user }),
  setSettings: (settings) => set({ settings }),
  setSiteSlots: (siteSlots) => set({ siteSlots }),
  setAuthLoaded: (authLoaded) => set({ authLoaded }),
  refreshAuth: async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        set({
          user: data.user || null,
          settings: data.settings || null,
          siteSlots: data.siteSlots || {},
          authLoaded: true,
        });
        return;
      }
    } catch {
      // Offline fallback — keep existing local state
    }
    set({ authLoaded: true });
  },
}));
