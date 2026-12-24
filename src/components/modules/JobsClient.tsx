"use client";

import React, { useMemo, useState } from "react";
import { Briefcase, MapPin, Phone, Mail, Plus, X, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface JobItem {
  id: string;
  companyName: string;
  title: string;
  description: string;
  workMode: string;
  location: string;
  salaryText: string;
  requirements: string | null;
  contactEmail: string | null;
  contactPhone: string;
}

const MODES = [
  { id: "all", label: "All Jobs" },
  { id: "full_time", label: "Full-Time" },
  { id: "part_time", label: "Part-Time" },
  { id: "offline", label: "Offline" },
  { id: "online", label: "Online" },
  { id: "wfh", label: "Work From Home" },
];

export function JobsClient({ initialItems }: { initialItems: JobItem[] }) {
  const [mode, setMode] = useState("all");
  const [showPost, setShowPost] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({
    companyName: "",
    title: "",
    workMode: "full_time" as "full_time" | "part_time" | "online" | "offline" | "wfh",
    location: "Chaliyam",
    salaryText: "",
    description: "",
    requirements: "",
    contactPhone: "",
    contactEmail: "",
  });

  const filtered = useMemo(
    () => initialItems.filter((j) => (mode === "all" ? true : j.workMode === mode)),
    [initialItems, mode]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const res = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) setErr(data.error || "Could not submit job post.");
    else setMsg(data.message);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-[#DFDBD2] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C95B2B]">
            Verified Local Careers
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-[#112329] sm:text-4xl">
            Chaliyam Job Portal
          </h1>
          <p className="mt-1.5 text-sm text-[#4E626A]">
            Part-time, full-time, online, offline, and work-from-home openings in and around Chaliyam. All postings require strict Admin approval.
          </p>
        </div>
        <button
          onClick={() => {
            setMsg(null);
            setErr(null);
            setShowPost(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#083A44]"
        >
          <Plus className="h-4 w-4" />
          Post a Job
        </button>
      </div>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
              mode === m.id ? "bg-[#0E5A68] text-white" : "border border-[#DFDBD2] bg-white text-[#4E626A]"
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-4">
        {filtered.map((job) => (
          <article
            key={job.id}
            className="rounded-2xl border border-[#DFDBD2] bg-white p-5 shadow-2xs transition hover:border-[#0E5A68]/40 hover:shadow-sm"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status="verified" label={job.workMode.replace(/_/g, " ")} />
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4E626A]">
                    <Briefcase className="h-3.5 w-3.5 text-[#C95B2B]" />
                    {job.companyName}
                  </span>
                </div>
                <h2 className="mt-2 text-lg font-bold text-[#112329]">{job.title}</h2>
                <p className="mt-1 text-sm text-[#4E626A]">{job.description}</p>
                {job.requirements && (
                  <p className="mt-2 text-xs text-[#4E626A]">
                    <strong className="text-[#112329]">Requirements:</strong> {job.requirements}
                  </p>
                )}
              </div>
              <div className="shrink-0 rounded-xl bg-[#F7F5F0] px-4 py-3 text-left sm:text-right">
                <p className="font-mono-num text-sm font-bold text-[#0E5A68]">{job.salaryText}</p>
                <p className="mt-1 inline-flex items-center gap-1 text-xs text-[#4E626A]">
                  <MapPin className="h-3 w-3 text-[#C95B2B]" />
                  {job.location}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-[#F0EDE6] pt-3">
              <a
                href={`tel:${job.contactPhone}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5A68] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#083A44]"
              >
                <Phone className="h-3.5 w-3.5" />
                Call {job.contactPhone}
              </a>
              {job.contactEmail && (
                <a
                  href={`mailto:${job.contactEmail}?subject=${encodeURIComponent(`Application: ${job.title}`)}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDBD2] bg-white px-3.5 py-2 text-xs font-semibold text-[#112329] hover:bg-[#EBF2F3]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#0E5A68]" />
                  Email Application
                </a>
              )}
            </div>
          </article>
        ))}
      </div>

      {showPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <h2 className="font-display text-2xl font-bold">Post a Local Job</h2>
              <button onClick={() => setShowPost(false)} className="rounded-full p-1 hover:bg-[#F7F5F0]">
                <X className="h-5 w-5" />
              </button>
            </div>
            {msg ? (
              <div className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="mb-1 h-5 w-5" />
                {msg}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-3">
                {err && <p className="rounded-xl bg-rose-50 p-2.5 text-xs text-rose-800">{err}</p>}
                <input required placeholder="Shop / Company Name *" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <input required placeholder="Job Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <div className="grid grid-cols-2 gap-3">
                  <select value={form.workMode} onChange={(e) => setForm({ ...form, workMode: e.target.value as typeof form.workMode })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm">
                    <option value="full_time">Full-Time</option>
                    <option value="part_time">Part-Time</option>
                    <option value="offline">Offline</option>
                    <option value="online">Online</option>
                    <option value="wfh">Work From Home</option>
                  </select>
                  <input required placeholder="Salary / Pay text *" value={form.salaryText} onChange={(e) => setForm({ ...form, salaryText: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                </div>
                <input required placeholder="Location *" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <textarea required rows={3} placeholder="Role description *" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <input placeholder="Requirements (optional)" value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} className="w-full rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                <div className="grid grid-cols-2 gap-3">
                  <input required placeholder="Phone *" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                  <input type="email" placeholder="Email (optional)" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="rounded-xl border border-[#DFDBD2] px-3 py-2 text-sm" />
                </div>
                <button type="submit" className="w-full rounded-xl bg-[#0E5A68] py-2.5 text-sm font-semibold text-white">
                  Submit Job for Admin Review
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
