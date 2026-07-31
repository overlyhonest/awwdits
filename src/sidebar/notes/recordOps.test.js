import { describe, it, expect } from 'vitest';
import {
  upsertEdit, clearEdits, removeEmpty, recordKey, setScope,
  addMessage, editMessage, removeMessage, clearThread, mergeReview,
  threadOf, threadText, timelineOf, migrateRecords, newMessageId, reanchorRecord,
} from './recordOps.js';
import { mergeContext } from './recordOps.js';

const base = { selector: 'button.cta', path: [{ tag: 'button', index: 0 }], label: 'button.cta' };

describe('upsertEdit', () => {
  it('adds a new record with the edit', () => {
    const r = upsertEdit([], { ...base, property: 'padding', before: '12px', after: '8px' }, 1);
    expect(r).toHaveLength(1);
    expect(r[0].edits).toEqual([{ property: 'padding', before: '12px', after: '8px', at: 1 }]);
    expect(r[0].updatedAt).toBe(1);
  });

  it('keeps the first before on a second edit of the same property, and refreshes `at`', () => {
    let r = upsertEdit([], { ...base, property: 'padding', before: '12px', after: '8px' }, 1);
    r = upsertEdit(r, { ...base, property: 'padding', before: '8px', after: '4px' }, 2);
    expect(r[0].edits).toEqual([{ property: 'padding', before: '12px', after: '4px', at: 2 }]);
  });

  it('drops the edit when reverted (after == before)', () => {
    let r = upsertEdit([], { ...base, property: 'padding', before: '12px', after: '8px' }, 1);
    r = upsertEdit(r, { ...base, property: 'padding', before: '8px', after: '12px' }, 2);
    expect(r[0].edits).toEqual([]);
  });

  it('does not mutate the input array', () => {
    const input = [];
    upsertEdit(input, { ...base, property: 'padding', before: '12px', after: '8px' }, 1);
    expect(input).toEqual([]);
  });
});

describe('threadOf', () => {
  it('reads a thread', () => {
    expect(threadOf({ thread: [{ id: 'a', text: 'hi', at: 1 }] })).toHaveLength(1);
  });

  it('synthesizes one message from a legacy `comment` string', () => {
    const t = threadOf({ ...base, comment: 'too tight', updatedAt: 7 });
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ text: 'too tight', at: 7 });
    expect(t[0].id).toBeTruthy();
  });

  it('is empty for a legacy record with no comment, and for nullish input', () => {
    expect(threadOf({ ...base, comment: '' })).toEqual([]);
    expect(threadOf({ ...base, comment: '   ' })).toEqual([]);
    expect(threadOf(null)).toEqual([]);
  });

  it('gives the same legacy message id every time (derived from recordKey)', () => {
    const rec = { ...base, comment: 'x', updatedAt: 1 };
    expect(threadOf(rec)[0].id).toBe(threadOf(rec)[0].id);
    expect(threadOf(rec)[0].id).toBe(migrateRecords([rec])[0].thread[0].id);
  });
});

describe('migrateRecords', () => {
  it('converts a legacy record and drops `comment`', () => {
    const [r] = migrateRecords([{ ...base, comment: 'too tight', edits: [], updatedAt: 5 }]);
    expect(r.thread).toHaveLength(1);
    expect(r.thread[0]).toMatchObject({ text: 'too tight', at: 5 });
    expect('comment' in r).toBe(false);
  });

  it('is idempotent', () => {
    const once = migrateRecords([{ ...base, comment: 'hi', edits: [], updatedAt: 5 }]);
    expect(migrateRecords(once)).toEqual(once);
  });

  it('returns an already-migrated record by identity', () => {
    const rec = { ...base, thread: [{ id: 'a', text: 'x', at: 1 }], edits: [] };
    expect(migrateRecords([rec])[0]).toBe(rec);
  });

  it('returns [] for anything that is not an array', () => {
    expect(migrateRecords(undefined)).toEqual([]);
    expect(migrateRecords(null)).toEqual([]);
    expect(migrateRecords('nope')).toEqual([]);
  });
});

describe('addMessage', () => {
  it('creates a record and appends the first message', () => {
    const r = addMessage([], base, 'too tight', {}, 5);
    expect(r).toHaveLength(1);
    expect(r[0].thread).toHaveLength(1);
    expect(r[0].thread[0]).toMatchObject({ text: 'too tight', at: 5 });
    expect(r[0].updatedAt).toBe(5);
  });

  it('APPENDS on a second call rather than overwriting', () => {
    let r = addMessage([], base, 'first', {}, 1);
    r = addMessage(r, base, 'second', {}, 2);
    expect(r).toHaveLength(1);
    expect(r[0].thread.map(m => m.text)).toEqual(['first', 'second']);
  });

  it('trims text and treats empty/whitespace as a no-op', () => {
    expect(addMessage([], base, '  ', {}, 1)).toEqual([]);
    expect(addMessage([], base, '', {}, 1)).toEqual([]);
    expect(addMessage([], base, '  hi  ', {}, 1)[0].thread[0].text).toBe('hi');
  });

  it('honours an injected id/at and a received flag', () => {
    const r = addMessage([], base, 'x', { id: 'fixed', at: 99, received: true }, 1);
    expect(r[0].thread[0]).toEqual({ id: 'fixed', text: 'x', at: 99, received: true });
  });

  it('omits `received` when not asked for', () => {
    const r = addMessage([], base, 'x', {}, 1);
    expect(r[0].thread[0].received).toBeUndefined();
  });

  it('keeps reused-selector instances as separate records (keyed by path)', () => {
    const a = { selector: 'li.item', path: [{ tag: 'ul', index: 0 }, { tag: 'li', index: 0 }], label: 'li.item' };
    const b = { selector: 'li.item', path: [{ tag: 'ul', index: 0 }, { tag: 'li', index: 1 }], label: 'li.item' };
    let r = addMessage([], a, 'first', {}, 1);
    r = addMessage(r, b, 'second', {}, 2);
    expect(r).toHaveLength(2);
    expect(r.map(x => x.thread[0].text)).toEqual(['first', 'second']);
  });

  it('does not mutate the input array or its messages', () => {
    const input = addMessage([], base, 'first', {}, 1);
    const snapshot = JSON.parse(JSON.stringify(input));
    addMessage(input, base, 'second', {}, 2);
    expect(input).toEqual(snapshot);
  });
});

describe('editMessage / removeMessage / clearThread', () => {
  const seeded = () => {
    let r = addMessage([], base, 'first', { id: 'a' }, 1);
    return addMessage(r, base, 'second', { id: 'b' }, 2);
  };

  it('editMessage rewrites text by id and leaves `at` alone', () => {
    const r = editMessage(seeded(), recordKey(base), 'a', 'reworded', 9);
    expect(r[0].thread[0]).toMatchObject({ id: 'a', text: 'reworded', at: 1 });
    expect(r[0].updatedAt).toBe(9);
  });

  it('editMessage with empty text removes the message', () => {
    const r = editMessage(seeded(), recordKey(base), 'a', '   ', 9);
    expect(r[0].thread.map(m => m.id)).toEqual(['b']);
  });

  it('editMessage is a no-op on an unknown id or record', () => {
    const input = seeded();
    expect(editMessage(input, recordKey(base), 'nope', 'x', 9)).toBe(input);
    expect(editMessage(input, 'no-such-record', 'a', 'x', 9)).toBe(input);
  });

  it('removeMessage drops one message by id', () => {
    const r = removeMessage(seeded(), recordKey(base), 'a', 9);
    expect(r[0].thread.map(m => m.id)).toEqual(['b']);
  });

  it('removeMessage is a no-op on an unknown id', () => {
    const input = seeded();
    expect(removeMessage(input, recordKey(base), 'nope', 9)).toBe(input);
  });

  it('clearThread empties the thread but keeps the record', () => {
    const r = clearThread(seeded(), recordKey(base), 9);
    expect(r[0].thread).toEqual([]);
    expect(r[0].selector).toBe('button.cta');
  });

  it('does not mutate its input', () => {
    const input = seeded();
    editMessage(input, recordKey(base), 'a', 'changed', 9);
    removeMessage(input, recordKey(base), 'b', 9);
    expect(input[0].thread.map(m => m.text)).toEqual(['first', 'second']);
  });
});

describe('timelineOf', () => {
  it('merges messages and edits in time order', () => {
    let r = addMessage([], base, 'first', { id: 'a' }, 10);
    r = upsertEdit(r, { ...base, property: 'padding', before: '12px', after: '8px' }, 20);
    r = addMessage(r, base, 'second', { id: 'b' }, 30);
    expect(timelineOf(r[0]).map(x => x.kind)).toEqual(['message', 'edit', 'message']);
    expect(timelineOf(r[0])[1]).toMatchObject({ kind: 'edit', property: 'padding', after: '8px' });
  });

  it('puts messages before edits when timestamps tie (stable sort)', () => {
    let r = addMessage([], base, 'msg', { id: 'a' }, 5);
    r = upsertEdit(r, { ...base, property: 'color', before: 'red', after: 'blue' }, 5);
    expect(timelineOf(r[0]).map(x => x.kind)).toEqual(['message', 'edit']);
  });

  it('falls back to updatedAt for legacy entries with no `at`', () => {
    const legacy = { ...base, comment: 'hi', edits: [{ property: 'color', before: 'a', after: 'b' }], updatedAt: 3 };
    expect(timelineOf(legacy).map(x => x.at)).toEqual([3, 3]);
  });

  it('is empty for nullish input', () => {
    expect(timelineOf(null)).toEqual([]);
  });
});

describe('threadText', () => {
  it('joins the thread into one preview line', () => {
    let r = addMessage([], base, 'first', { id: 'a' }, 1);
    r = addMessage(r, base, 'second', { id: 'b' }, 2);
    expect(threadText(r[0])).toBe('first · second');
  });
});

describe('newMessageId', () => {
  it('is unique across calls at the same instant', () => {
    const ids = new Set(Array.from({ length: 50 }, () => newMessageId(1)));
    expect(ids.size).toBe(50);
  });
});

describe('clearEdits / removeEmpty', () => {
  it('clearEdits empties edits but keeps the record', () => {
    let r = upsertEdit([], { ...base, property: 'padding', before: '12px', after: '8px' }, 1);
    r = clearEdits(r, recordKey(base), 9);
    expect(r[0].edits).toEqual([]);
  });

  it('removeEmpty drops records with an empty thread and no edits', () => {
    const r = removeEmpty([
      { selector: 'a', thread: [], edits: [] },
      { selector: 'b', thread: [{ id: 'm', text: 'x', at: 1 }], edits: [] },
      { selector: 'c', thread: [], edits: [{ property: 'p', before: '1', after: '2' }] },
    ]);
    expect(r.map(x => x.selector)).toEqual(['b', 'c']);
  });

  it('removeEmpty still keeps an un-migrated legacy record with a comment', () => {
    const r = removeEmpty([{ selector: 'a', comment: '', edits: [] }, { selector: 'b', comment: 'x', edits: [] }]);
    expect(r.map(x => x.selector)).toEqual(['b']);
  });
});

describe('mergeReview', () => {
  const incoming = () => ([{
    selector: 'button.cta',
    path: [{ tag: 'button', index: 0 }],
    label: 'button.cta',
    thread: [{ id: 'them-1', text: 'padding is tight', at: 500 }],
    edits: [{ property: 'padding', before: '12px', after: '16px' }],
  }]);

  it('appends incoming messages to a matching record and marks them received', () => {
    const local = addMessage([], base, 'mine', { id: 'me-1' }, 100);
    const r = mergeReview(local, incoming(), 900);
    expect(r).toHaveLength(1);
    expect(r[0].thread.map(m => m.id)).toEqual(['me-1', 'them-1']);
    expect(r[0].thread[0].received).toBeUndefined();   // my own words stay unmarked
    expect(r[0].thread[1].received).toBe(true);
  });

  it('is idempotent — pasting the same review twice changes nothing', () => {
    const local = addMessage([], base, 'mine', { id: 'me-1' }, 100);
    const once = mergeReview(local, incoming(), 900);
    expect(mergeReview(once, incoming(), 901)).toEqual(once);
  });

  it('creates a record when nothing local matches, with every message received', () => {
    const r = mergeReview([], incoming(), 900);
    expect(r).toHaveLength(1);
    expect(r[0].selector).toBe('button.cta');
    expect(r[0].thread.every(m => m.received)).toBe(true);
    expect(r[0].received).toBe(true);
  });

  it('does not re-mark a local message when its own id comes back', () => {
    // The round-trip case: they import my review, reply, and send it back.
    const local = addMessage([], base, 'mine', { id: 'me-1' }, 100);
    const returned = [{ ...incoming()[0], thread: [{ id: 'me-1', text: 'mine', at: 100 }, { id: 'them-1', text: 'reply', at: 500 }] }];
    const r = mergeReview(local, returned, 900);
    expect(r[0].thread).toHaveLength(2);
    expect(r[0].thread[0].received).toBeUndefined();
    expect(r[0].thread[1].received).toBe(true);
  });

  // The failure this guards against is not a visible duplicate thread — messages dedupe
  // across all records. It's EDITS, which dedupe only within the matched record: a
  // rebuilt record arrives carrying every style edit again, as a phantom edit-only note
  // pinned to the dead path that removeEmpty won't prune.
  it('still recognizes a record after it has been re-anchored, so a re-paste is a no-op', () => {
    const once = mergeReview([], incoming(), 900);
    const oldKey = recordKey(once[0]);
    const moved = reanchorRecord(once, oldKey, {
      selector: 'button.cta-v2',
      path: [{ tag: 'button', index: 3 }],
      label: 'button.cta-v2',
    }, 950);
    expect(recordKey(moved[0])).not.toBe(oldKey);

    const again = mergeReview(moved, incoming(), 1000);
    expect(again).toHaveLength(1);
    expect(again[0].edits).toHaveLength(1);
    expect(again[0].thread).toHaveLength(1);
    expect(again).toEqual(moved);
  });

  // The return trip: the dev re-anchored and sent it back, so the payload names an
  // identity the designer's page has never seen — but carries the one it started as.
  it('matches an incoming record by the originKey it carries', () => {
    const local = addMessage([], base, 'mine', { id: 'me-1' }, 100);
    const returned = [{
      selector: 'button.cta-v2',
      path: [{ tag: 'button', index: 3 }],
      originKey: recordKey(base),
      thread: [{ id: 'them-1', text: 'moved it here', at: 500 }],
    }];
    const r = mergeReview(local, returned, 900);
    expect(r).toHaveLength(1);
    expect(r[0].thread.map(m => m.id)).toEqual(['me-1', 'them-1']);
  });

  it('keeps a new record matchable by the originKey it arrived with', () => {
    const inc = [{ ...incoming()[0], originKey: 'body > button:nth-child(9)' }];
    const once = mergeReview([], inc, 900);
    expect(once[0].originKey).toBe('body > button:nth-child(9)');
    expect(mergeReview(once, inc, 901)).toEqual(once);
  });

  it('still creates a separate record for a genuinely different element', () => {
    const once = mergeReview([], incoming(), 900);
    const moved = reanchorRecord(once, recordKey(once[0]), { selector: 'button.cta-v2', path: [{ tag: 'button', index: 3 }] }, 950);
    const other = [{ selector: 'h1.title', path: [{ tag: 'h1', index: 0 }], thread: [{ id: 'them-2', text: 'other', at: 500 }] }];
    expect(mergeReview(moved, other, 1000)).toHaveLength(2);
  });

  it('dedupes across records, not just within one', () => {
    const local = addMessage([], base, 'mine', { id: 'dup' }, 100);
    const elsewhere = [{ selector: 'h1', path: [{ tag: 'h1', index: 0 }], thread: [{ id: 'dup', text: 'mine', at: 100 }] }];
    const r = mergeReview(local, elsewhere, 900);
    // The new record is created but gains no messages, so removeEmpty prunes it.
    expect(removeEmpty(r)).toHaveLength(1);
  });

  it('merges edits by property, keeping the local `before` and taking the incoming `after`', () => {
    const local = upsertEdit([], { ...base, property: 'padding', before: '8px', after: '10px' }, 100);
    const r = mergeReview(local, incoming(), 900);
    expect(r[0].edits).toHaveLength(1);
    expect(r[0].edits[0]).toMatchObject({ property: 'padding', before: '8px', after: '16px' });
  });

  it('adds an unseen edit property and marks it received', () => {
    const local = upsertEdit([], { ...base, property: 'color', before: 'red', after: 'blue' }, 100);
    const r = mergeReview(local, incoming(), 900);
    expect(r[0].edits.map(e => e.property)).toEqual(['color', 'padding']);
    expect(r[0].edits[1].received).toBe(true);
    expect(r[0].edits[0].received).toBeUndefined();
  });

  it('never overwrites a local context, but a brand-new record adopts the incoming one', () => {
    const localCtx = { layout: { display: 'grid' }, chains: {} };
    const incCtx = { locator: { text: 'Start free trial' } };
    const local = addMessage([], { ...base, context: localCtx }, 'mine', { id: 'me-1' }, 100);
    const merged = mergeReview(local, [{ ...incoming()[0], context: incCtx }], 900);
    expect(merged[0].context.layout).toEqual({ display: 'grid' });
    expect(merged[0].context.locator).toBeUndefined();

    const fresh = mergeReview([], [{ ...incoming()[0], context: incCtx }], 900);
    expect(fresh[0].context).toEqual(incCtx);
  });

  it('skips incoming records that cannot be keyed', () => {
    expect(mergeReview([], [{ selector: '', path: [], thread: [{ id: 'x', text: 'y', at: 1 }] }], 900)).toEqual([]);
  });

  it('tolerates nullish input', () => {
    expect(mergeReview([], null, 900)).toEqual([]);
    expect(mergeReview([], undefined, 900)).toEqual([]);
  });

  it('does not mutate the input array or its messages', () => {
    const local = addMessage([], base, 'mine', { id: 'me-1' }, 100);
    const snapshot = JSON.parse(JSON.stringify(local));
    mergeReview(local, incoming(), 900);
    expect(local).toEqual(snapshot);
  });
});

describe('reanchorRecord', () => {
  const imported = () => mergeReview([], [{
    selector: 'button.cta',
    path: [{ tag: 'button', index: 0 }],
    thread: [{ id: 'them-1', text: 'needs a hover state', at: 500 }],
    context: { locator: { text: 'Create new app' } },
  }], 900);
  const target = { selector: 'button.cta-v2', path: [{ tag: 'button', index: 3 }], label: 'button.cta-v2' };

  it('points the record at the new element', () => {
    const r = reanchorRecord(imported(), recordKey({ path: [{ tag: 'button', index: 0 }] }), target, 950);
    expect(r[0]).toMatchObject({ selector: 'button.cta-v2', path: target.path, label: 'button.cta-v2', updatedAt: 950 });
  });

  // `received` forces strict anchoring PLUS the sender's snippet check — and a snippet
  // mismatch is often exactly why the note couldn't place. Leave it set and the note
  // falls straight back into "Not on this page" the instant you re-anchor it.
  it('clears record-level received but keeps every message marked as theirs', () => {
    const before = imported();
    expect(before[0].received).toBe(true);
    const r = reanchorRecord(before, recordKey(before[0]), target, 950);
    expect(r[0].received).toBeUndefined();
    expect(r[0].thread[0].received).toBe(true);
  });

  it('remembers the identity it arrived with', () => {
    const before = imported();
    const key = recordKey(before[0]);
    expect(reanchorRecord(before, key, target, 950)[0].originKey).toBe(key);
  });

  it('never overwrites originKey on a second re-anchor', () => {
    const before = imported();
    const key = recordKey(before[0]);
    const once = reanchorRecord(before, key, target, 950);
    const twice = reanchorRecord(once, recordKey(once[0]), { selector: 'a.link', path: [{ tag: 'a', index: 1 }] }, 960);
    expect(twice[0].originKey).toBe(key);
    expect(twice[0].selector).toBe('a.link');
  });

  it('can be found again by its original key', () => {
    const before = imported();
    const key = recordKey(before[0]);
    const once = reanchorRecord(before, key, target, 950);
    expect(reanchorRecord(once, key, { selector: 'a.link', path: [{ tag: 'a', index: 1 }] }, 960)[0].selector).toBe('a.link');
  });

  // The picked element is DOM-truth for this page; the sender's locator described theirs.
  it('takes the newly picked element context', () => {
    const before = imported();
    const r = reanchorRecord(before, recordKey(before[0]), { ...target, context: { locator: { text: 'Create app' } } }, 950);
    expect(r[0].context.locator).toEqual({ text: 'Create app' });
  });

  it('leaves everything alone for an unknown key or a missing target', () => {
    const before = imported();
    expect(reanchorRecord(before, 'body > nope:nth-child(1)', target, 950)).toEqual(before);
    expect(reanchorRecord(before, recordKey(before[0]), { selector: '' }, 950)).toEqual(before);
    expect(reanchorRecord(before, '', target, 950)).toEqual(before);
  });
});

describe('context capture', () => {
  const chain = { declared: 'var(--radius-md)', via: '.rounded-md', computed: '7px', hops: [], root: null, truncated: false, cyclic: false };

  it('attaches an edit chain under context.chains keyed by property', () => {
    const r = upsertEdit([], { ...base, property: 'border-radius', before: '7px', after: '20px',
      context: { chains: { 'border-radius': chain }, theme: undefined } }, 1);
    expect(r[0].context.chains['border-radius']).toEqual(chain);
  });

  it('merges a comment fragment onto an existing edit record without dropping chains', () => {
    let r = upsertEdit([], { ...base, property: 'border-radius', before: '7px', after: '20px',
      context: { chains: { 'border-radius': chain } } }, 1);
    r = addMessage(r, { ...base, context: { layout: { display: 'flex' }, chains: {} } }, 'hi', {}, 2);
    expect(r[0].context.chains['border-radius']).toEqual(chain); // survives
    expect(r[0].context.layout).toEqual({ display: 'flex' });    // added
  });

  it('mergeContext does not mutate its inputs', () => {
    const existing = { chains: { a: 1 } };
    const out = mergeContext(existing, { chains: { b: 2 }, bbox: { w: 1 } });
    expect(existing).toEqual({ chains: { a: 1 } });
    expect(out.chains).toEqual({ a: 1, b: 2 });
    expect(out.bbox).toEqual({ w: 1 });
  });

  it('mergeContext merges a locator fragment onto a record', () => {
    const existing = { chains: { a: 1 } };
    const locator = { text: 'Starter $9/mo', bbox: { w: 320, h: 445, x: 464, y: 139 }, matchCount: 1 };
    const out = mergeContext(existing, { chains: {}, locator });
    expect(out.locator).toEqual(locator);
  });
});

describe('setScope', () => {
  it('sets scope on the keyed record without touching others or recency', () => {
    let r = upsertEdit([], { ...base, property: 'padding', before: '1px', after: '2px' }, 1);
    r = upsertEdit(r, { selector: 'a.other', path: [{ tag: 'a', index: 0 }], property: 'color', before: 'x', after: 'y' }, 1);
    r = setScope(r, recordKey(base), 'similar');
    const hit = r.find(x => recordKey(x) === recordKey(base));
    const other = r.find(x => x.selector === 'a.other');
    expect(hit.scope).toBe('similar');
    expect(hit.updatedAt).toBe(1);   // recency unchanged — a scope tag isn't a new edit
    expect(other.scope).toBeUndefined();
  });

  it('does not mutate the input array', () => {
    const input = upsertEdit([], { ...base, property: 'padding', before: '1px', after: '2px' }, 1);
    setScope(input, recordKey(base), 'similar');
    expect(input[0].scope).toBeUndefined();
  });
});
