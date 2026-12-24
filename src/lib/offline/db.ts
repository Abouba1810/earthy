"use client";

import { openDB, type IDBPDatabase } from "idb";

export type SyncState = "pending" | "syncing" | "synced" | "failed";

export type OfflineDiscovery = {
  client_id: string;
  user_id: string;
  title: string;
  description: string;
  fun_fact: string;
  category: string;
  tags: string[];
  image: string | null; // data URL
  latitude?: number;
  longitude?: number;
  share_location: boolean;
  public_location?: string;
  analysis_status: "pending" | "done" | "failed";
  confidence?: number;
  language: string;
  rarity?: string;
  sync: SyncState;
  archived?: boolean;
  created_at: string;
  error?: string;
};

export type OfflineSubmission = {
  client_id: string;
  user_id: string;
  quest_id: string;
  description: string;
  proof_image: string | null;
  sync: SyncState;
  created_at: string;
  error?: string;
};

type Schema = {
  discoveries: OfflineDiscovery;
  submissions: OfflineSubmission;
};

let dbPromise: Promise<IDBPDatabase> | null = null;
function db(): Promise<IDBPDatabase> {
  if (typeof window === "undefined") throw new Error("IndexedDB is client-only");
  if (!dbPromise) {
    dbPromise = openDB("earthy-offline", 1, {
      upgrade(d) {
        d.createObjectStore("discoveries", { keyPath: "client_id" });
        d.createObjectStore("submissions", { keyPath: "client_id" });
      },
    });
  }
  return dbPromise;
}

export function newClientId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export async function listLocalDiscoveries(userId: string): Promise<OfflineDiscovery[]> {
  const all = (await (await db()).getAll("discoveries")) as OfflineDiscovery[];
  return all.filter((d) => d.user_id === userId).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function putLocalDiscovery(d: OfflineDiscovery) {
  await (await db()).put("discoveries", d);
}

export async function deleteLocalDiscovery(clientId: string) {
  await (await db()).delete("discoveries", clientId);
}

export async function listLocalSubmissions(userId: string): Promise<OfflineSubmission[]> {
  const all = (await (await db()).getAll("submissions")) as OfflineSubmission[];
  return all.filter((s) => s.user_id === userId);
}

export async function putLocalSubmission(s: OfflineSubmission) {
  await (await db()).put("submissions", s);
}

export async function deleteLocalSubmission(clientId: string) {
  await (await db()).delete("submissions", clientId);
}

export async function fileToDataUrl(file: Blob, maxSize = 1600, quality = 0.82): Promise<string> {
  // Resize phone photos before upload to stay small and fast.
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  return canvas.toDataURL("image/jpeg", quality);
}
