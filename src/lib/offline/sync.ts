"use client";

import { apiFetch } from "@/lib/api";
import {
  deleteLocalDiscovery,
  deleteLocalSubmission,
  listLocalDiscoveries,
  listLocalSubmissions,
  putLocalDiscovery,
  putLocalSubmission,
  type OfflineDiscovery,
  type OfflineSubmission,
} from "@/lib/offline/db";

export async function syncDiscovery(item: OfflineDiscovery): Promise<boolean> {
  await putLocalDiscovery({ ...item, sync: "syncing", error: undefined });
  try {
    await apiFetch("/api/discoveries", {
      method: "POST",
      body: JSON.stringify({
        client_id: item.client_id,
        title: item.title,
        description: item.description,
        fun_fact: item.fun_fact,
        category: item.category,
        image: item.image ?? undefined,
        tags: item.tags,
        latitude: item.latitude,
        longitude: item.longitude,
        share_location: item.share_location,
        public_location: item.public_location,
        analysis_status: item.analysis_status,
        confidence: item.confidence,
        language: item.language,
      }),
    });
    await deleteLocalDiscovery(item.client_id);
    return true;
  } catch (e) {
    const msg = e instanceof Error ? e.message : "sync failed";
    // 4xx = permanent failure; keep item visible as failed so user can act.
    const permanent = /\(4\d\d\)|Invalid|Unauthorized|Forbidden/.test(msg);
    await putLocalDiscovery({ ...item, sync: permanent ? "failed" : "pending", error: msg });
    return false;
  }
}

export async function syncSubmission(item: OfflineSubmission): Promise<boolean> {
  await putLocalSubmission({ ...item, sync: "syncing", error: undefined });
  try {
    await apiFetch("/api/submissions", {
      method: "POST",
      body: JSON.stringify({
        client_id: item.client_id,
        quest_id: item.quest_id,
        description: item.description,
        proof_image: item.proof_image ?? undefined,
      }),
    });
    await deleteLocalSubmission(item.client_id);
    return true;
  } catch (e) {
    const msg = e instanceof Error ? e.message : "sync failed";
    const permanent = /\(4\d\d\)|Invalid|Unauthorized|Forbidden/.test(msg);
    await putLocalSubmission({ ...item, sync: permanent ? "failed" : "pending", error: msg });
    return false;
  }
}

export async function syncAllPending(userId: string): Promise<{ synced: number; failed: number }> {
  let synced = 0;
  let failed = 0;
  const discoveries = await listLocalDiscoveries(userId);
  for (const d of discoveries) {
    if (d.sync === "failed") continue;
    if (await syncDiscovery(d)) synced++;
    else failed++;
  }
  const submissions = await listLocalSubmissions(userId);
  for (const s of submissions) {
    if (s.sync === "failed") continue;
    if (await syncSubmission(s)) synced++;
    else failed++;
  }
  return { synced, failed };
}
