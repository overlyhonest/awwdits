// Per-URL persistence for notes records via chrome.storage.local. Keyed by
// origin+pathname so notes survive query/hash changes. Degrades to empty/no-op
// if storage is unavailable — never throws into the UI.
//
// This is also the single migration choke point: App hydration is the only reader,
// so records stored before the thread model are upgraded here on the way out.
// Storage self-heals on the next save; until then, load migrates again (it's idempotent).
import { migrateRecords } from './recordOps.js';

const PREFIX = 'awwdits-notes:';

export function storageKey(url) {
  try { const u = new URL(url); return PREFIX + u.origin + u.pathname; }
  catch { return PREFIX + (url || 'unknown'); }
}

export async function loadNotes(url) {
  try {
    const key = storageKey(url);
    const got = await chrome.storage.local.get(key);
    return migrateRecords(got[key]);
  } catch { return []; }
}

export async function saveNotes(url, records) {
  try { await chrome.storage.local.set({ [storageKey(url)]: records }); }
  catch { /* storage blocked / quota — degrade to in-memory */ }
}
