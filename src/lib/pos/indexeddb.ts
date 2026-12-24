/**
 * Offline-First IndexedDB engine for Chaliyam POS
 * Stores local catalog snapshot, held bills, completed invoices, and the idempotent Outbox queue.
 */

export interface OfflineSaleItem {
  productId: string;
  name: string;
  hsnCode: string;
  qty: number;
  unit: string;
  rate: number;
  cost?: number;
  gstRate: number;
  lineTotal: number;
  gstAmount: number;
}

export interface OfflinePayment {
  method: "cash" | "upi" | "card" | "loyalty";
  amount: number;
  reference?: string;
}

export interface OfflineSaleRecord {
  clientSaleId: string;
  tenantId: string;
  invoiceNumber: string;
  counterId: string;
  customerPhone: string | null;
  customerName: string | null;
  items: OfflineSaleItem[];
  subtotal: number;
  discountTotal: number;
  taxableTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  roundOff: number;
  grandTotal: number;
  payments: OfflinePayment[];
  loyaltyEarned: number;
  loyaltyRedeemed: number;
  syncedFromOffline: boolean;
  syncStatus: "pending" | "synced" | "duplicate_ignored" | "error";
  syncMessage?: string;
  createdAt: string;
}

export interface HeldBillRecord {
  id: string;
  label: string;
  counterId: string;
  customerPhone: string;
  customerName: string;
  items: Array<{
    productId: string;
    name: string;
    hsnCode: string;
    unit: string;
    rate: number;
    cost: number;
    gstRate: number;
    qty: number;
  }>;
  createdAt: string;
}

const DB_NAME = "chaliyam_pos_db_v1";
const DB_VERSION = 1;

function openPosDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("outbox")) {
        db.createObjectStore("outbox", { keyPath: "clientSaleId" });
      }
      if (!db.objectStoreNames.contains("held_bills")) {
        db.createObjectStore("held_bills", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("catalog_cache")) {
        db.createObjectStore("catalog_cache", { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbPut<T>(storeName: string, value: T): Promise<void> {
  try {
    const db = await openPosDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback silent in restricted browsing contexts
  }
}

export async function idbGetAll<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openPosDb();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result || []) as T[]);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function idbDelete(storeName: string, key: string): Promise<void> {
  try {
    const db = await openPosDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}
