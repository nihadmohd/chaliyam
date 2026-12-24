import Link from "next/link";
import { ChaliyamMark } from "@/components/shared/ChaliyamLogo";

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <ChaliyamMark className="h-14 w-14 shadow-md" />
      <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-[#C95B2B]">
        404 • Page Not Found
      </p>
      <h1 className="font-display mt-2 text-3xl font-bold text-[#112329] sm:text-4xl">
        This Chaliyam page could not be found
      </h1>
      <p className="mt-3 max-w-md text-sm text-[#4E626A]">
        The listing, timetable, or route may have moved or been updated. Explore the directory or
        return to the home hub.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="rounded-xl bg-[#0E5A68] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#083A44]"
        >
          Back to Home
        </Link>
        <Link
          href="/directory"
          className="rounded-xl border border-[#DFDBD2] bg-white px-5 py-2.5 text-sm font-semibold text-[#112329] transition hover:bg-[#F7F5F0]"
        >
          Browse Directory
        </Link>
      </div>
    </div>
  );
}
