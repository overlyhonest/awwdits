// The wire format for handing a review to someone else.
//
// Copy produces the same human/LLM-readable text it always has, with a trailer appended:
// one explanatory line plus one `AWWDITS/2:<base64>` token line. Paste that whole message
// into another awwdits and it restores the comments and proposed edits in place.
//
// Design constraints, in order:
//   1. The readable text is the product. The trailer must be small, because the same
//      message gets fed to an LLM — hence the one-letter keys, the aggressive strip
//      list below (context.chains alone runs 200–600 bytes PER edited property), and
//      DEFLATE over the whole thing.
//
//      Compression is what actually makes this scale. The JSON is dense with repetition —
//      every record repeats the same key names, and every path repeats its ancestors, so
//      twenty notes on one page share nearly all their bytes. Measured on a real review:
//      two notes 904 → 488 characters, twenty notes 9,712 → 644. The saving grows with
//      the review, which is exactly when it matters; a hand-tuned encoding (shorter ids,
//      packed paths, delta timestamps) got 9,712 → ~7,300 and cost a format nobody could
//      read.
//   2. It has to survive the trip. Slack, GitHub, and email will wrap lines, prefix
//      quotes with `> `, and autolink anything that looks like a URL. Standard base64
//      (not base64url — `_` is emphasis-adjacent in some Markdown renderers), no `://`
//      in the token, and a tolerant tail parse.
//   3. Everything decoded is attacker-controllable text a user pasted. Caps on counts
//      and lengths at BOTH ends; consumers must render it via textContent.
//
// `received` is deliberately NOT transported. It means "this didn't originate in this
// browser" and is derived at import. Ship it and, after one round trip, both sides would
// see their own words marked as received.
//
// Pure: no DOM, no chrome APIs. Unit-tested in reviewPayload.test.js.
import { threadOf } from './recordOps.js';

// v2 = DEFLATE-compressed. v1 was the same JSON uncompressed; it never shipped outside
// development builds, so the decoder rejects it outright rather than carrying a second
// code path forever. `bad-version` tells the reader to re-copy from the page.
export const PAYLOAD_VERSION = 2;
export const TOKEN_PREFIX = 'AWWDITS/';

const MAX_RECORDS = 200;
const MAX_MESSAGES = 50;      // per record; oldest dropped — the other side already has them
const MAX_TEXT = 2000;

const TRAILER_NOTE =
  `--- awwdits payload (v${PAYLOAD_VERSION}) — machine-readable; ignore when reading.\n` +
  '    Paste this whole message into awwdits to reply in place.';

// ── base64 that survives non-ASCII ────────────────────────────────────────────
// btoa(JSON.stringify(x)) throws InvalidCharacterError on the first curly quote, em
// dash, or emoji — and design feedback is full of all three. Everything goes through
// UTF-8 bytes. Chunked because String.fromCharCode(...bytes) blows the argument limit
// on a large payload.
function bytesToB64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

function b64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// ── deflate ───────────────────────────────────────────────────────────────────
// `deflate-raw` rather than `gzip`: the 18 bytes of gzip header and CRC trailer buy
// nothing here — base64 already survives the trip, and a corrupted payload is caught by
// the JSON parse. Built into the browser (and Node ≥18), so no dependency ships.
//
// This is why encode/decode are async. Nothing downstream minds — Copy already awaited
// the clipboard, and Paste already awaited a click.
async function pipe(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

async function deflate(str) {
  return pipe(new TextEncoder().encode(str), new CompressionStream('deflate-raw'));
}

async function inflate(bytes) {
  return new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate-raw')));
}

// ── url ───────────────────────────────────────────────────────────────────────
// origin + pathname, matching how notes are keyed in storage — query and hash don't
// identify a different screen, so they must not make two reviews look unrelated.
export function originPath(url) {
  try { const u = new URL(url); return u.origin + u.pathname; }
  catch { return url || ''; }
}

function clip(s, max = MAX_TEXT) {
  const str = String(s == null ? '' : s);
  return str.length > max ? str.slice(0, max) : str;
}

// ── slim / expand ─────────────────────────────────────────────────────────────
// Kept: what's needed to re-anchor the note and read the conversation.
// Stripped: context.chains (the var() resolution — describes the SENDER's stylesheet,
// which is exactly what the receiver's own page will answer differently), context.theme,
// bbox, children, updatedAt, and every `received` flag.
export function slimRecord(record) {
  if (!record) return null;
  const out = { s: clip(record.selector, 400) };

  const path = Array.isArray(record.path) ? record.path : [];
  if (path.length) out.p = path.map(step => [String(step.tag || ''), Number(step.index) || 0]);
  if (record.label && record.label !== record.selector) out.l = clip(record.label, 200);
  if (record.scope === 'similar') out.sc = 1;
  // The identity this note had before someone re-anchored it. Carried so the review can
  // come back: the sender still holds the note at the OLD path, and without this their
  // paste would build a second, stray copy instead of landing on the original thread.
  if (record.originKey) out.o = clip(record.originKey, 400);

  const msgs = threadOf(record).slice(-MAX_MESSAGES);
  if (msgs.length) out.m = msgs.map(m => [String(m.id || ''), clip(m.text), Number(m.at) || 0]);

  const edits = (record.edits || []).slice(0, MAX_RECORDS);
  if (edits.length) out.e = edits.map(e => [clip(e.property, 100), clip(e.before || '', 400), clip(e.after || '', 400)]);

  // A slim locator. `text` is load-bearing on the receiving side: DOM paths drift
  // between two versions of a page, so the text snippet is how an import verifies it
  // anchored to the right element instead of a plausible-looking wrong one.
  const ctx = record.context || {};
  const loc = ctx.locator || {};
  const c = {};
  if (loc.text) c.t = clip(loc.text, 200);
  if (loc.hook && loc.hook.kind) c.h = [String(loc.hook.kind), clip(loc.hook.value, 200)];
  if (loc.component && loc.component.name) {
    c.k = [String(loc.component.name), clip(loc.component.source?.file || '', 300), loc.component.source?.line ?? null];
  }
  if (ctx.layout && ctx.layout.display) {
    c.ly = [ctx.layout.display, ctx.layout.flexDirection || null, ctx.layout.gridTemplateColumns || null, ctx.layout.gridTemplateRows || null];
  }
  if (Object.keys(c).length) out.c = c;

  return out;
}

export function expandRecord(slim) {
  if (!slim || typeof slim !== 'object') return null;
  const selector = typeof slim.s === 'string' ? slim.s : '';
  const path = Array.isArray(slim.p)
    ? slim.p.filter(Array.isArray).map(([tag, index]) => ({ tag: String(tag || ''), index: Number(index) || 0 }))
    : [];
  if (!selector && !path.length) return null;   // nothing to anchor to — drop it

  const rec = {
    selector,
    path,
    label: typeof slim.l === 'string' ? slim.l : selector,
    thread: (Array.isArray(slim.m) ? slim.m : [])
      .filter(Array.isArray)
      .slice(-MAX_MESSAGES)
      .map(([id, text, at]) => ({ id: String(id || ''), text: clip(text), at: Number(at) || 0 }))
      .filter(m => m.id && m.text.trim()),
    edits: (Array.isArray(slim.e) ? slim.e : [])
      .filter(Array.isArray)
      .map(([property, before, after]) => ({ property: clip(property, 100), before: clip(before, 400), after: clip(after, 400) }))
      .filter(e => e.property),
  };
  if (slim.sc === 1) rec.scope = 'similar';
  if (typeof slim.o === 'string' && slim.o) rec.originKey = slim.o;

  const c = slim.c && typeof slim.c === 'object' ? slim.c : null;
  if (c) {
    const locator = {};
    if (typeof c.t === 'string') locator.text = c.t;
    if (Array.isArray(c.h)) locator.hook = { kind: String(c.h[0] || ''), value: clip(c.h[1], 200) };
    if (Array.isArray(c.k)) locator.component = { name: String(c.k[0] || ''), source: { file: clip(c.k[1], 300), line: c.k[2] ?? null } };
    const context = {};
    if (Object.keys(locator).length) context.locator = locator;
    if (Array.isArray(c.ly)) {
      context.layout = { display: String(c.ly[0] || ''), flexDirection: c.ly[1] || undefined, gridTemplateColumns: c.ly[2] || undefined, gridTemplateRows: c.ly[3] || undefined };
    }
    if (Object.keys(context).length) rec.context = context;
  }
  return rec;
}

// ── encode ────────────────────────────────────────────────────────────────────
export async function encodeReview(records, pageState = null) {
  const payload = {
    v: PAYLOAD_VERSION,
    u: originPath(pageState && pageState.url),
    r: (records || []).slice(0, MAX_RECORDS).map(slimRecord).filter(Boolean),
  };
  const packed = bytesToB64(await deflate(JSON.stringify(payload)));
  return `${TRAILER_NOTE}\n${TOKEN_PREFIX}${PAYLOAD_VERSION}:${packed}`;
}

export async function appendPayload(text, records, pageState = null) {
  return `${text}\n\n${await encodeReview(records, pageState)}`;
}

// ── decode ────────────────────────────────────────────────────────────────────
// Finds the LAST payload in arbitrary text (a forwarded thread can carry several
// exports — the newest one is the one being handed over).
//
// Returns { ok: true, payload: { url, records } } or { ok: false, reason }, where
// reason is one of: not-found | bad-version | bad-base64 | bad-json | bad-shape.
export async function decodeReview(text) {
  const src = String(text == null ? '' : text);
  const re = new RegExp(TOKEN_PREFIX.replace('/', '\\/') + '(\\d+):', 'g');
  let match = null, last = null;
  while ((match = re.exec(src)) !== null) last = match;
  if (!last) return { ok: false, reason: 'not-found' };

  // Any version but the current one is unreadable: v1 was uncompressed, so feeding it to
  // the inflater would just fail further down with a worse message.
  const version = Number(last[1]);
  if (version !== PAYLOAD_VERSION) return { ok: false, reason: 'bad-version', version };

  // Take the base64 that follows, tolerating what the trip inflicts on it: hard line
  // wrapping, and `> ` quote prefixes from Slack/email.
  //
  // Line-based on purpose. A character-run would happily absorb the prose someone typed
  // under the payload ("looks good, shipping it") and corrupt the decode; a continuation
  // line only counts if the WHOLE line is base64 with no spaces, so ordinary writing and
  // the blank line before it both stop the scan.
  const lines = src.slice(last.index + last[0].length).split('\n');
  const parts = [(lines[0].match(/^[A-Za-z0-9+/=]*/) || [''])[0]];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].replace(/^[>\s]+/, '').trimEnd();
    if (!/^[A-Za-z0-9+/=]+$/.test(line)) break;
    parts.push(line);
  }
  let b64 = parts.join('');
  b64 = b64.slice(0, b64.length - (b64.length % 4));   // a truncated tail isn't decodable
  if (!b64) return { ok: false, reason: 'bad-base64' };

  let json;
  try { json = await inflate(b64ToBytes(b64)); }
  catch { return { ok: false, reason: 'bad-base64' }; }

  let raw;
  try { raw = JSON.parse(json); }
  catch { return { ok: false, reason: 'bad-json' }; }

  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.r)) return { ok: false, reason: 'bad-shape' };

  return {
    ok: true,
    payload: {
      url: typeof raw.u === 'string' ? raw.u : '',
      at: Number(raw.at) || 0,
      // A record that can't be anchored is dropped rather than failing the whole
      // paste — one bad entry shouldn't cost the user the other nineteen.
      records: raw.r.slice(0, MAX_RECORDS).map(expandRecord).filter(Boolean),
    },
  };
}

// ── summary ───────────────────────────────────────────────────────────────────
// What the paste dialog shows before you commit. `mismatch` is deliberately three-valued:
// in the real workflow a designer reviews on staging and a dev imports onto localhost, so
// a differing ORIGIN is normal and must stay quiet. A differing PATH is the one that
// actually predicts pins landing nowhere.
export function summarize(payload, currentUrl) {
  const records = (payload && payload.records) || [];
  const notes = records.length;
  let messages = 0, edits = 0;
  for (const r of records) {
    messages += (r.thread || []).length;
    edits += (r.edits || []).length;
  }

  const from = originPath(payload && payload.url);
  const here = originPath(currentUrl);
  let mismatch = 'none';
  if (from && here && from !== here) {
    let fromPath = '', herePath = '';
    try { fromPath = new URL(from).pathname; } catch { fromPath = from; }
    try { herePath = new URL(here).pathname; } catch { herePath = here; }
    mismatch = fromPath === herePath ? 'origin' : 'path';
  }
  return { notes, messages, edits, url: from, currentUrl: here, mismatch };
}
