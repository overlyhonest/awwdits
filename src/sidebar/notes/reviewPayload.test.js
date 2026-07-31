import { describe, it, expect } from 'vitest';
import {
  encodeReview, decodeReview, appendPayload, slimRecord, expandRecord,
  originPath, summarize, PAYLOAD_VERSION, TOKEN_PREFIX,
} from './reviewPayload.js';

const page = { url: 'https://app.example.com/pricing?utm=x#top', mode: 'light', date: '2026-07-31' };

const record = {
  selector: 'button.cta',
  path: [{ tag: 'div', index: 1 }, { tag: 'button', index: 0 }],
  label: 'button.cta',
  thread: [
    { id: 'm-a', text: 'too tight', at: 1000 },
    { id: 'm-b', text: 'agreed', at: 2000 },
  ],
  edits: [{ property: 'padding', before: '12px', after: '16px', at: 2500 }],
  scope: 'similar',
  context: {
    locator: { text: 'Start free trial', hook: { kind: 'data-testid', value: 'cta' }, component: { name: 'Button', source: { file: 'src/Button.tsx', line: 8 } } },
    layout: { display: 'flex', flexDirection: 'row' },
    theme: { mode: 'dark', carrier: 'class', carrierSelector: 'html' },
    chains: { padding: { declared: 'var(--space-3)', via: '.p-3', hops: [{ name: '--space-3', value: '12px' }] } },
  },
  updatedAt: 2500,
};

const roundTrip = async (records, state = page) => await decodeReview(await encodeReview(records, state));

// Deflate + base64, matching what encodeReview emits — for building hand-made payloads
// that are well-formed on the outside and broken on the inside.
async function packed(str) {
  const bytes = new TextEncoder().encode(str);
  const out = new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw')));
  return btoa(String.fromCharCode(...new Uint8Array(await out.arrayBuffer())));
}

describe('originPath', () => {
  it('strips query and hash', async () => {
    expect(originPath('https://a.com/p?x=1#y')).toBe('https://a.com/p');
  });
  it('degrades on a non-URL string', async () => {
    expect(originPath('not a url')).toBe('not a url');
    expect(originPath(undefined)).toBe('');
  });
});

describe('encode → decode round trip', () => {
  it('preserves selector, path, label, scope, thread and edits', async () => {
    const r = await roundTrip([record]);
    expect(r.ok).toBe(true);
    const [out] = r.payload.records;
    expect(out.selector).toBe('button.cta');
    expect(out.path).toEqual([{ tag: 'div', index: 1 }, { tag: 'button', index: 0 }]);
    expect(out.scope).toBe('similar');
    expect(out.thread).toEqual([
      { id: 'm-a', text: 'too tight', at: 1000 },
      { id: 'm-b', text: 'agreed', at: 2000 },
    ]);
    expect(out.edits).toEqual([{ property: 'padding', before: '12px', after: '16px' }]);
  });

  it('carries the page url, stripped of query and hash', async () => {
    expect((await roundTrip([record])).payload.url).toBe('https://app.example.com/pricing');
  });

  // Without this the note comes home as a stray: the sender still holds it at the old
  // path, so a payload naming only the new one builds a second copy.
  it('carries originKey so a re-anchored note is still recognizable to the sender', async () => {
    const moved = { ...record, originKey: 'body > div:nth-child(2) > button:nth-child(1)' };
    expect((await roundTrip([moved])).payload.records[0].originKey).toBe('body > div:nth-child(2) > button:nth-child(1)');
  });

  it('omits originKey entirely for a note that was never re-anchored', async () => {
    expect((await roundTrip([record])).payload.records[0].originKey).toBeUndefined();
  });

  it('keeps the slim locator (text is how an import verifies it anchored correctly)', async () => {
    const [out] = (await roundTrip([record])).payload.records;
    expect(out.context.locator.text).toBe('Start free trial');
    expect(out.context.locator.hook).toEqual({ kind: 'data-testid', value: 'cta' });
    expect(out.context.locator.component.name).toBe('Button');
    expect(out.context.layout.display).toBe('flex');
  });

  it('strips context.chains and context.theme — the biggest size win', async () => {
    const encoded = await encodeReview([record], page);
    const [out] = (await decodeReview(encoded)).payload.records;
    expect(out.context.chains).toBeUndefined();
    expect(out.context.theme).toBeUndefined();
    expect(slimRecord(record).c.chains).toBeUndefined();
  });

  it('reads a legacy `comment` record through threadOf', async () => {
    const legacy = { selector: 'p.lead', path: [{ tag: 'p', index: 0 }], comment: 'too long', updatedAt: 9 };
    const [out] = (await roundTrip([legacy])).payload.records;
    expect(out.thread).toHaveLength(1);
    expect(out.thread[0].text).toBe('too long');
  });

  it('survives curly quotes, em dashes, emoji and newlines', async () => {
    const tricky = { ...record, thread: [{ id: 'm-u', text: '“tighten” — the CTA 🎨\nsecond line', at: 1 }] };
    const [out] = (await roundTrip([tricky])).payload.records;
    expect(out.thread[0].text).toBe('“tighten” — the CTA 🎨\nsecond line');
  });

  it('omits `received` from the payload but leaves the local record alone', async () => {
    const local = { ...record, thread: [{ id: 'm-a', text: 'hi', at: 1, received: true }], edits: [{ property: 'color', before: 'a', after: 'b', received: true }] };
    const encoded = await encodeReview([local], page);
    const b64 = encoded.split(':').pop();
    const json = new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
    expect(json).not.toContain('received');
    expect(local.thread[0].received).toBe(true);          // input untouched
    // …and a received message still re-exports, so a reply can be handed back.
    expect((await decodeReview(encoded)).payload.records[0].thread).toHaveLength(1);
  });

  it('drops a record with neither selector nor path rather than failing the paste', async () => {
    const r = await roundTrip([{ selector: '', path: [], thread: [{ id: 'x', text: 'orphan', at: 1 }] }, record]);
    expect(r.payload.records.map(x => x.selector)).toEqual(['button.cta']);
  });

  it('drops messages with no id or no text', async () => {
    const [out] = (await roundTrip([{ ...record, thread: [{ id: '', text: 'no id', at: 1 }, { id: 'ok', text: '   ', at: 2 }, { id: 'keep', text: 'yes', at: 3 }] }])).payload.records;
    expect(out.thread.map(m => m.id)).toEqual(['keep']);
  });

  it('handles an empty record list', async () => {
    const r = await roundTrip([]);
    expect(r.ok).toBe(true);
    expect(r.payload.records).toEqual([]);
  });
});

describe('trailer shape', () => {
  it('ends in a single token line with no whitespace inside the base64', async () => {
    const lines = (await encodeReview([record], page)).split('\n');
    const token = lines[lines.length - 1];
    expect(token.startsWith(`${TOKEN_PREFIX}${PAYLOAD_VERSION}:`)).toBe(true);
    expect(token).not.toMatch(/\s/);
  });

  it('does not contain "://" — autolinkers must leave the token alone', async () => {
    const lines = (await encodeReview([record], page)).split('\n');
    expect(lines[lines.length - 1]).not.toContain('://');
  });

  it('appendPayload leaves the readable text byte-identical and adds the trailer below', async () => {
    const text = '## [1] button.cta\n    Comment: "too tight"';
    const out = await appendPayload(text, [record], page);
    expect(out.startsWith(text + '\n\n')).toBe(true);
    expect((await decodeReview(out)).ok).toBe(true);
  });
});

describe('decode failure modes', () => {
  it('not-found when there is no token', async () => {
    expect(await decodeReview('just some prose')).toEqual({ ok: false, reason: 'not-found' });
    expect(await decodeReview('')).toEqual({ ok: false, reason: 'not-found' });
    expect(await decodeReview(null)).toEqual({ ok: false, reason: 'not-found' });
  });

  it('bad-version for a payload from a newer awwdits', async () => {
    const r = await decodeReview(`${TOKEN_PREFIX}9:eyJ2Ijo5fQ==`);
    expect(r).toEqual({ ok: false, reason: 'bad-version', version: 9 });
  });

  // v1 was the same JSON uncompressed. Feeding it to the inflater would fail as
  // `bad-base64` and tell the reader their message was damaged, which is a lie — it is
  // intact, just unreadable by this version. Rejecting on the version says so honestly.
  it('bad-version for an uncompressed v1 payload rather than a corruption error', async () => {
    const v1 = btoa(JSON.stringify({ v: 1, u: 'https://a.com/p', r: [] }));
    expect(await decodeReview(`${TOKEN_PREFIX}1:${v1}`)).toEqual({ ok: false, reason: 'bad-version', version: 1 });
  });

  it('bad-base64 when the token is followed by nothing usable', async () => {
    expect((await decodeReview(`${TOKEN_PREFIX}${PAYLOAD_VERSION}: !!!`)).reason).toBe('bad-base64');
  });

  // Valid base64 that isn't a deflate stream fails in the inflater, which is the same
  // class of damage as a truncated token.
  it('bad-base64 when the payload is not a deflate stream', async () => {
    expect((await decodeReview(`${TOKEN_PREFIX}${PAYLOAD_VERSION}:${btoa('not compressed at all')}`)).reason).toBe('bad-base64');
  });

  it('bad-json when the payload inflates to non-JSON', async () => {
    expect((await decodeReview(`${TOKEN_PREFIX}${PAYLOAD_VERSION}:${await packed('not json at all')}`)).reason).toBe('bad-json');
  });

  it('bad-shape when `r` is not an array', async () => {
    expect((await decodeReview(`${TOKEN_PREFIX}${PAYLOAD_VERSION}:${await packed('{"v":2,"r":"nope"}')}`)).reason).toBe('bad-shape');
    expect((await decodeReview(`${TOKEN_PREFIX}${PAYLOAD_VERSION}:${await packed('[1,2,3]')}`)).reason).toBe('bad-shape');
  });
});

// Compression is the reason the trailer stays small enough to sit under text a human
// reads, so the shape of the win gets a guard.
//
// Be honest about where it comes from: on ONE note the saving is slight, because base64
// adds a third back on top and a single record has little to compress. The win is in
// repetition — every record repeats the key names, the selector, and most of the path.
// Measured on a real two-note review: 900 → 496 characters. At fifty notes it's ~22,500
// → 888, because the fiftieth note costs almost nothing to add.
describe('payload size', () => {
  const token = (msg) => msg.split('\n').pop().split(':').pop();
  const notes = (n) => Array.from({ length: n }, (_, i) => ({
    ...record,
    path: [{ tag: 'div', index: 1 }, { tag: 'section', index: i }, { tag: 'button', index: 0 }],
    thread: [{ id: `m-${i}`, text: 'this needs more breathing room around the label', at: 1000 + i }],
  }));

  it('is at least no bigger than the raw JSON, even for a single note', async () => {
    const raw = JSON.stringify({ v: PAYLOAD_VERSION, u: page.url, r: [slimRecord(record)] });
    expect(token(await encodeReview([record], page)).length).toBeLessThan(raw.length);
  });

  // The one that actually matters: twenty notes must not cost twenty times one note.
  it('grows far slower than the review does', async () => {
    const one = token(await encodeReview(notes(1), page)).length;
    const twenty = token(await encodeReview(notes(20), page)).length;
    expect(twenty).toBeLessThan(one * 3);
  });
});

describe('decode tolerance', () => {
  const encoded = async () => await encodeReview([record], page);

  it('finds a payload embedded in surrounding prose', async () => {
    const r = await decodeReview(`hey, here's the review\n\n${await encoded()}\n\nlet me know!`);
    expect(r.ok).toBe(true);
    expect(r.payload.records).toHaveLength(1);
  });

  it('finds the LAST of two payloads', async () => {
    const older = await encodeReview([{ ...record, selector: 'p.old' }], page);
    const r = await decodeReview(`${older}\n\n---\n\n${await encoded()}`);
    expect(r.payload.records[0].selector).toBe('button.cta');
  });

  it('survives "> " quote prefixes', async () => {
    const quoted = (await encoded()).split('\n').map(l => '> ' + l).join('\n');
    expect((await decodeReview(quoted)).ok).toBe(true);
  });

  it('survives hard line-wrapping of the base64', async () => {
    const e = await encoded();
    const i = e.lastIndexOf(':') + 1;
    const wrapped = e.slice(0, i) + e.slice(i).replace(/(.{40})/g, '$1\n');
    expect((await decodeReview(wrapped)).payload.records).toHaveLength(1);
  });

  it('does not swallow a reply typed underneath the payload', async () => {
    const r = await decodeReview(`${await encoded()}\n\nlooks good, shipping it.`);
    expect(r.ok).toBe(true);
    expect(r.payload.records[0].thread.map(m => m.text)).toEqual(['too tight', 'agreed']);
  });
});

describe('caps', () => {
  it('encodes at most 200 records', async () => {
    const many = Array.from({ length: 250 }, (_, i) => ({ ...record, selector: `b${i}`, path: [{ tag: 'b', index: i }] }));
    expect((await decodeReview(await encodeReview(many, page))).payload.records).toHaveLength(200);
  });

  it('keeps the newest 50 messages per record', async () => {
    const thread = Array.from({ length: 60 }, (_, i) => ({ id: `m${i}`, text: `msg ${i}`, at: i }));
    const [out] = (await roundTrip([{ ...record, thread }])).payload.records;
    expect(out.thread).toHaveLength(50);
    expect(out.thread[0].id).toBe('m10');           // oldest dropped — they already have those
    expect(out.thread[49].id).toBe('m59');
  });

  it('truncates a very long message', async () => {
    const [out] = (await roundTrip([{ ...record, thread: [{ id: 'x', text: 'a'.repeat(5000), at: 1 }] }])).payload.records;
    expect(out.thread[0].text).toHaveLength(2000);
  });
});

describe('slimRecord / expandRecord', () => {
  it('omits the label when it equals the selector', async () => {
    expect(slimRecord(record).l).toBeUndefined();
    expect(slimRecord({ ...record, label: 'The CTA' }).l).toBe('The CTA');
    expect(expandRecord(slimRecord(record)).label).toBe('button.cta');
  });

  it('omits scope unless it is "similar"', async () => {
    expect(slimRecord({ ...record, scope: 'element' }).sc).toBeUndefined();
    expect(expandRecord(slimRecord({ ...record, scope: 'element' })).scope).toBeUndefined();
  });

  it('returns null for nullish or unanchorable input', async () => {
    expect(slimRecord(null)).toBeNull();
    expect(expandRecord(null)).toBeNull();
    expect(expandRecord('nope')).toBeNull();
    expect(expandRecord({ s: '', p: [] })).toBeNull();
  });
});

describe('summarize', () => {
  const payload = { url: 'https://staging.example.com/pricing', records: [record, { ...record, selector: 'h1', thread: [], edits: [] }] };

  it('counts notes, messages and edits', async () => {
    const s = summarize(payload, 'https://staging.example.com/pricing');
    expect(s).toMatchObject({ notes: 2, messages: 2, edits: 1, mismatch: 'none' });
  });

  it('flags a differing ORIGIN quietly — the designer-on-staging, dev-on-localhost case', async () => {
    expect(summarize(payload, 'http://localhost:3000/pricing').mismatch).toBe('origin');
  });

  it('flags a differing PATH — this is the one that predicts pins landing nowhere', async () => {
    expect(summarize(payload, 'https://staging.example.com/settings').mismatch).toBe('path');
  });

  it('ignores query and hash when comparing', async () => {
    expect(summarize(payload, 'https://staging.example.com/pricing?ref=slack#faq').mismatch).toBe('none');
  });

  it('handles an empty payload', async () => {
    expect(summarize(null, 'https://a.com/')).toMatchObject({ notes: 0, messages: 0, edits: 0 });
  });
});
