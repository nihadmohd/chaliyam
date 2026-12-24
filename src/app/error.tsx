"use client";

import Link from "next/link";
import { ChaliyamMark } from "@/components/shared/ChaliyamLogo";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <ChaliyamMark className="h-14 w-14 shadow-md" />
      <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-[#C95B2B]">
        Temporary Interrupt
      </p>
      <h1 className="font-display mt-2 text-3xl font-bold text-[#112329]">
        Something went wrong loading this view
      </h1>
      <p className="mt-2 max-w-md text-sm text-[#4E626A]">
        {error.message ? "Please retry in a moment or return to the homepage." : "Please retry."}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-xl bg-[#0E5A68] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#083A44]"
        >
          Try Again
        </button>
        <Link
          href="/"
          className="rounded-xl border border-[#DFDBD2] bg-white px-5 py-2.5 text-sm font-semibold text-[#112329] transition hover:bg-[#F7F5F0]"
        >
          Go Home
        </Link>
      </div>
    </div>
  );
}
