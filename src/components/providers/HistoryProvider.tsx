"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

interface HistoryEntry {
  url: string;
  scrollY: number;
  ts: number;
}

interface HistoryContextValue {
  stack: HistoryEntry[];
  canGoBack: boolean;
  previousUrl: string | null;
  goBack: (fallbackHref?: string) => void;
  navigate: (href: string) => void;
}

const HistoryContext = createContext<HistoryContextValue>({
  stack: [],
  canGoBack: false,
  previousUrl: null,
  goBack: () => {},
  navigate: () => {},
});

const STORAGE_KEY = "chaliyam_nav_stack_v1";

function HistoryTracker({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [stack, setStack] = useState<HistoryEntry[]>([]);
  const isPoppingRef = useRef(false);

  const currentUrl = searchParams?.toString()
    ? `${pathname}?${searchParams.toString()}`
    : pathname || "/";

  // Hydrate stack once on mount
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as HistoryEntry[];
        if (Array.isArray(parsed)) setStack(parsed);
      }
    } catch {
      // Ignore storage access errors
    }

    const onPopState = () => {
      isPoppingRef.current = true;
      setStack((prev) => {
        const next = prev.length > 1 ? prev.slice(0, -1) : prev;
        try {
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        const target = next[next.length - 1];
        if (target && typeof window !== "undefined") {
          window.requestAnimationFrame(() => {
            window.scrollTo({ top: target.scrollY || 0, behavior: "instant" as ScrollBehavior });
          });
        }
        return next;
      });
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Track forward transitions & persist scroll position cleanly
  useEffect(() => {
    if (isPoppingRef.current) {
      isPoppingRef.current = false;
      return;
    }
    setStack((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.url === currentUrl) return prev;

      const updated = prev.map((entry, idx) =>
        idx === prev.length - 1 ? { ...entry, scrollY: window.scrollY || 0 } : entry
      );
      const next = [...updated, { url: currentUrl, scrollY: 0, ts: Date.now() }].slice(-25);
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, [currentUrl]);

  const navigate = useCallback(
    (href: string) => {
      if (href === currentUrl) return;
      router.push(href);
    },
    [currentUrl, router]
  );

  const goBack = useCallback(
    (fallbackHref = "/") => {
      if (stack.length > 1) {
        isPoppingRef.current = true;
        const target = stack[stack.length - 2];
        const next = stack.slice(0, -1);
        setStack(next);
        try {
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        // Prefer deterministic internal route push/replace over flaky browser history trap on root
        if (target.url === "/" && pathname === "/") {
          return;
        }
        router.push(target.url);
        window.setTimeout(() => {
          window.scrollTo({ top: target.scrollY || 0, behavior: "instant" as ScrollBehavior });
        }, 60);
      } else if (pathname !== fallbackHref) {
        router.push(fallbackHref);
      }
    },
    [stack, pathname, router]
  );

  const previousUrl = stack.length > 1 ? stack[stack.length - 2].url : null;
  const canGoBack = stack.length > 1 || pathname !== "/";

  return (
    <HistoryContext.Provider value={{ stack, canGoBack, previousUrl, goBack, navigate }}>
      {children}
    </HistoryContext.Provider>
  );
}

export function HistoryProvider({ children }: { children: React.ReactNode }) {
  return (
    <React.Suspense fallback={<>{children}</>}>
      <HistoryTracker>{children}</HistoryTracker>
    </React.Suspense>
  );
}

export function useSmartNavigation() {
  return useContext(HistoryContext);
}
