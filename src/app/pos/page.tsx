import React from "react";
import type { Metadata } from "next";
import { getSession } from "@/lib/security";
import { evaluatePosAccess } from "@/lib/pos/access";
import { PosAccessGate } from "@/components/pos/PosAccessGate";
import { PosWorkspace } from "@/components/pos/PosWorkspace";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Offline-First POS & GST Billing Terminal — Chaliyam",
  description:
    "Keyboard-driven POS counter with barcode scanning, weighing scale integration, split payments, Hold Bill, batch expiry alerts, ITC purchases, GSTR-1/3B reports, and idempotent IndexedDB Outbox sync.",
};

export default async function PosPage({
  searchParams,
}: {
  searchParams: Promise<{ tenantId?: string; directoryId?: string }>;
}) {
  const session = await getSession();
  const access = await evaluatePosAccess(session);

  if (!access.allowed) {
    return <PosAccessGate access={access} />;
  }

  const sp = await searchParams;
  const initialTenantId =
    access.isAdmin && sp.tenantId ? sp.tenantId : access.tenantId || "tenant_beevis";
  const initialDirectoryId = access.isAdmin && sp.directoryId ? sp.directoryId : undefined;

  return (
    <PosWorkspace
      initialTenantId={initialTenantId}
      initialDirectoryId={initialDirectoryId}
      isAdmin={access.isAdmin}
    />
  );
}
