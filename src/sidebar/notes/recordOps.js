// Pure operations on the notes record list. All return new arrays (immutable);
// `now` is injectable so callers/tests control timestamps.
//
// Identity is the element's *unique* positional path (via recordKey), NOT the
// selector — a selector like `strong.Yjhzub` can repeat across a page, so keying by
// it would collapse comments/edits on different instances of a reused component into
// one record. recordKey falls back to the selector only when no path is available.
//
// A record holds a THREAD (append-only list of messages) plus EDITS (a set, one entry
// per CSS property — nudging padding twice updates one entry, reverting removes it).
// The two are different in kind, which is why they're stored separately; `timelineOf`
// merges them by time for the UI, so a reader sees one conversation per element.
//
// `received: true` on a message or edit means it arrived via a pasted review rather
// than originating in this browser. It is LOCAL-ONLY and never transported — see
// reviewPayload.js. Ship it and both sides would eventually see their own words
// marked "received".
import { pathToSelector } from '../../utils/helpers/domPath.js';

export function recordKey(target) {
  if (!target) return '';
  const p = target.path;
  return (Array.isArray(p) && p.length ? pathToSelector(p) : '') || target.selector || '';
}

// Stable, short, deterministic — used to mint ids for migrated legacy comments, so a
// re-run of the migration produces the same id and dedupes cleanly. djb2.
function shortHash(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

export function newMessageId(now = Date.now(), rand = Math.random) {
  return 'm-' + now.toString(36) + '-' + rand().toString(36).slice(2, 8);
}

// Read a record's thread. Accepts a legacy record (`comment: 'text'`) and synthesizes
// the equivalent single-message thread — the read-compat seam that lets every consumer
// migrate at once while old fixtures and un-migrated storage keep working.
export function threadOf(record) {
  if (!record) return [];
  if (Array.isArray(record.thread)) return record.thread;
  const text = (record.comment || '').trim();
  return text ? [{ id: 'm0-' + shortHash(recordKey(record)), text, at: record.updatedAt || 0 }] : [];
}

// Read a record's edits. The mirror of threadOf, and the reason it exists is the same:
// callers should ask a function rather than reach for a field that may be absent.
export function editsOf(record) {
  return (record && record.edits) || [];
}

// Messages and edits merged into one time-ordered list for display.
// Array.prototype.sort is stable, so entries sharing an `at` keep insertion order
// (messages before edits) rather than shuffling between renders.
export function timelineOf(record) {
  if (!record) return [];
  const fallback = record.updatedAt || 0;
  const msgs = threadOf(record).map(m => ({ kind: 'message', at: fallback, ...m }));
  const edits = (record.edits || []).map(e => ({ kind: 'edit', at: fallback, ...e }));
  return [...msgs, ...edits].sort((a, b) => (a.at || 0) - (b.at || 0));
}

// A one-line preview of the thread, for tooltips and summaries.
export function threadText(record, sep = ' · ') {
  return threadOf(record).map(m => (m.text || '').trim()).filter(Boolean).join(sep);
}

function cloneRecords(records) {
  return records.map(r => ({
    ...r,
    thread: (r.thread || []).map(m => ({ ...m })),
    edits: (r.edits || []).map(e => ({ ...e })),
  }));
}

// A record answers to its current identity and to the one it had before a re-anchor.
function matchesKey(rec, key) {
  return !!key && (recordKey(rec) === key || rec.originKey === key);
}

function ensureRecord(next, { selector, path, label }, now) {
  const key = recordKey({ selector, path });
  let rec = next.find(r => recordKey(r) === key);
  if (!rec) {
    rec = { selector, path: path || [], label: label || selector, thread: [], edits: [], updatedAt: now };
    next.push(rec);
  }
  return rec;
}

export function findRecord(records, key) {
  return records.find(r => recordKey(r) === key) || null;
}

// Merge a captured context fragment onto a record's context. Returns a NEW context object
// (chains shallow-merged, scalar fields overwritten) so cloned records never share state
// with their inputs.
export function mergeContext(existing, fragment) {
  if (!fragment) return existing;
  const next = { ...(existing || {}), chains: { ...((existing && existing.chains) || {}), ...(fragment.chains || {}) } };
  for (const k of ['layout', 'children', 'bbox', 'theme', 'locator']) {
    if (fragment[k] !== undefined) next[k] = fragment[k];
  }
  return next;
}

export function upsertEdit(records, { selector, path, label, property, before, after, context }, now = Date.now()) {
  const next = cloneRecords(records);
  const rec = ensureRecord(next, { selector, path, label }, now);
  const existing = rec.edits.find(e => e.property === property);
  // `at` refreshes on re-edit so the timeline shows the edit where the user last
  // touched it, matching how the entry itself is a single updating row.
  if (existing) { existing.after = after; existing.at = now; }
  else rec.edits.push({ property, before, after, at: now });
  rec.edits = rec.edits.filter(e => e.after !== e.before); // revert removes the edit
  if (!rec.path || !rec.path.length) rec.path = path || [];
  if (context) rec.context = mergeContext(rec.context, context);
  rec.updatedAt = now;
  return next;
}

// Append a message to an element's thread. Never overwrites — commenting an
// already-commented element continues the conversation.
//
// `id`/`at` are injectable so the author (the composer) can mint them up front and
// render optimistically; the round trip then reconciles by id instead of flashing a
// duplicate. Empty text is a no-op, which is what stops a click-away or a stray
// COMMENT_SAVED from creating junk records.
export function addMessage(records, { selector, path, label, context }, text, opts = {}, now = Date.now()) {
  const body = (text || '').trim();
  if (!body) return records;
  const next = cloneRecords(records);
  const rec = ensureRecord(next, { selector, path, label }, now);
  const msg = { id: opts.id || newMessageId(now), text: body, at: opts.at || now };
  if (opts.received) msg.received = true;
  rec.thread.push(msg);
  if (!rec.path || !rec.path.length) rec.path = path || [];
  if (context) rec.context = mergeContext(rec.context, context);
  rec.updatedAt = now;
  return next;
}

// Rewrite one message's text. `at` (authored time) is deliberately left alone —
// editing a typo shouldn't move the message in the timeline.
export function editMessage(records, key, messageId, text, now = Date.now()) {
  const body = (text || '').trim();
  if (!body) return removeMessage(records, key, messageId, now);
  const next = cloneRecords(records);
  const rec = next.find(r => recordKey(r) === key);
  if (!rec) return records;
  const msg = rec.thread.find(m => m.id === messageId);
  if (!msg) return records;
  msg.text = body;
  rec.updatedAt = now;
  return next;
}

export function removeMessage(records, key, messageId, now = Date.now()) {
  const next = cloneRecords(records);
  const rec = next.find(r => recordKey(r) === key);
  if (!rec) return records;
  const before = rec.thread.length;
  rec.thread = rec.thread.filter(m => m.id !== messageId);
  if (rec.thread.length === before) return records;
  rec.updatedAt = now;
  return next;
}

export function clearThread(records, key, now = Date.now()) {
  return records.map(r => (recordKey(r) === key ? { ...r, thread: [], updatedAt: now } : r));
}

// Bring stored records up to the thread model. Runs in exactly one place —
// notesStorage.loadNotes — because App hydration is the only reader. Idempotent by
// shape check, and the synthesized id is derived from recordKey, so even a
// double-run through the legacy path produces identical ids.
export function migrateRecords(records, now = Date.now()) {
  if (!Array.isArray(records)) return [];
  return records.map(r => {
    if (!r || typeof r !== 'object') return r;
    if (Array.isArray(r.thread)) return r;
    const { comment, ...rest } = r;
    const text = (comment || '').trim();
    return {
      ...rest,
      thread: text ? [{ id: 'm0-' + shortHash(recordKey(r)), text, at: r.updatedAt || now }] : [],
    };
  });
}

// Fold a pasted review into the local notes. Everything incoming is marked `received`
// so provenance is visible without needing names.
//
// Three rules earn their keep:
//   1. The `seen` set spans ALL local messages, not just the matching record's — that's
//      what makes pasting the same review twice a genuine no-op even if a record was
//      re-keyed since. It's built from CURRENT state, so a message you deleted and then
//      re-imported deliberately comes back.
//   2. Append-only, never re-sorted by `at`. Clocks differ across machines, and
//      reordering messages someone has already read is worse than a slightly wrong
//      chronology.
//   3. Local `context` is never overwritten. Local context is DOM-truth for THIS page;
//      the payload's describes the sender's. A brand-new record adopts theirs because
//      it's better than nothing.
//   4. A record matches on its CURRENT key or its `originKey` — the identity it had
//      before someone re-anchored it. Identity is the positional path, so re-anchoring
//      changes it; without this the same review pasted again would fail to recognize the
//      record and rebuild it at the dead path. Messages would still dedupe (rule 1 spans
//      all records), but EDITS dedupe per matched record, so the rebuild would arrive
//      carrying every style edit again — a phantom, edit-only note badged "not on this
//      page" that removeEmpty won't prune. `originKey` also travels in the payload, so
//      the same recognition works on the sender's side when the review comes back.
export function mergeReview(records, incoming, now = Date.now()) {
  const next = cloneRecords(records);
  const seen = new Set(next.flatMap(r => threadOf(r).map(m => m.id)));
  for (const inc of incoming || []) {
    const key = recordKey(inc);
    if (!key) continue;
    const incOrigin = inc.originKey || '';
    let rec = next.find(r => matchesKey(r, key) || (incOrigin && matchesKey(r, incOrigin)));
    if (!rec) {
      rec = {
        selector: inc.selector,
        path: inc.path || [],
        label: inc.label || inc.selector,
        thread: [],
        edits: [],
        updatedAt: now,
      };
      if (inc.scope) rec.scope = inc.scope;
      if (inc.context) rec.context = inc.context;
      if (incOrigin) rec.originKey = incOrigin;   // keep the sender's re-anchor identity matchable
      rec.received = true;   // the whole record arrived from elsewhere — nothing local anchors it
      next.push(rec);
    }
    let changed = false;
    for (const m of threadOf(inc)) {
      if (!m || !m.id || seen.has(m.id)) continue;
      seen.add(m.id);
      rec.thread.push({ id: m.id, text: m.text, at: m.at || now, received: true });
      changed = true;
    }
    for (const e of inc.edits || []) {
      if (!e || !e.property) continue;
      const hit = rec.edits.find(x => x.property === e.property);
      if (hit) {
        // Only a genuinely different target counts as a change — otherwise a re-paste
        // would keep bumping updatedAt and reordering the recency-sorted list.
        if (hit.after !== e.after) { hit.after = e.after; hit.at = now; changed = true; }  // keep the local `before`
      } else {
        rec.edits.push({ property: e.property, before: e.before, after: e.after, at: e.at || now, received: true });
        changed = true;
      }
    }
    if (changed) rec.updatedAt = now;
  }
  return next;
}

export function clearEdits(records, key, now = Date.now()) {
  return records.map(r => (recordKey(r) === key ? { ...r, edits: [], updatedAt: now } : r));
}

// Scope of an annotation: 'element' (default, this one only) or 'similar' (all like it).
// Stored only when the user marks it; absent means 'element'. Deliberately does NOT bump
// updatedAt — a scope tag isn't a new edit, so it shouldn't reorder the recency-sorted list
// (which would make the toggled row jump out from under the cursor).
export function setScope(records, key, scope) {
  return records.map(r => (recordKey(r) === key ? { ...r, scope } : r));
}

// Delete a single edit (one property) from a record.
export function removeEdit(records, key, property, now = Date.now()) {
  return records.map(r =>
    recordKey(r) === key ? { ...r, edits: r.edits.filter(e => e.property !== property), updatedAt: now } : r);
}

// Point a note at a different element. Used when an imported note couldn't be placed and
// the reader shows awwdits where the thing actually moved to.
//
// Three things earn their keep here:
//
//   1. Record-level `received` is CLEARED. It forces strict anchoring plus a check against
//      the sender's text snippet — and a snippet mismatch is often exactly why the note
//      couldn't place. Leave it set and the note falls straight back into "Not on this
//      page" the instant you re-anchor it. It also stops being true: `received` means
//      "nothing local anchors this", and now something does.
//   2. Per-MESSAGE `received` flags are untouched, so every magenta rail survives. The
//      words are still theirs; only the anchor is now yours.
//   3. `originKey` remembers the identity the note arrived with, set once and never
//      overwritten. Identity is the positional path, so re-anchoring changes it — and
//      without this, re-importing the same review would no longer recognize the record
//      and would rebuild it at the dead path. See mergeReview.
export function reanchorRecord(records, key, { selector, path, label, context } = {}, now = Date.now()) {
  if (!key || !selector) return records;
  return records.map(r => {
    if (recordKey(r) !== key && r.originKey !== key) return r;
    const next = {
      ...r,
      originKey: r.originKey || key,
      selector,
      path: path || [],
      label: label || selector,
      context: mergeContext(r.context, context),
      updatedAt: now,
    };
    delete next.received;
    return next;
  });
}

// Delete an entire record (all edits + thread for one element).
export function removeRecord(records, key) {
  return records.filter(r => recordKey(r) !== key);
}

export function removeEmpty(records) {
  return records.filter(r => threadOf(r).length > 0 || (r.edits || []).length > 0);
}
