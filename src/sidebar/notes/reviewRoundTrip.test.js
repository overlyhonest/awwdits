// The feature, end to end, with no DOM: designer reviews → copies → dev pastes →
// dev replies → copies back → designer pastes. Each unit is tested on its own; this
// exists because the loop is what was asked for, and the parts only earn their keep
// if the whole circuit closes.
import { describe, it, expect } from 'vitest';
import { addMessage, upsertEdit, mergeReview, threadOf, removeEmpty, recordKey, reanchorRecord } from './recordOps.js';
import { appendPayload, decodeReview } from './reviewPayload.js';
import { formatAll } from './exportNotes.js';

const cta = { selector: 'button.cta', path: [{ tag: 'button', index: 0 }], label: 'button.cta' };
const heading = { selector: 'h1.title', path: [{ tag: 'h1', index: 0 }], label: 'h1.title' };

const designerPage = { url: 'https://staging.acme.com/pricing', mode: 'light', date: '2026-07-31' };
const devPage = { url: 'http://localhost:3000/pricing', mode: 'light', date: '2026-07-31' };

// What Copy puts on the clipboard.
const copy = async (records, pageState) => await appendPayload(formatAll(records, pageState), records, pageState);
// What Paste → Import does to the receiving side's notes.
const paste = async (localNotes, clipboard, now) => {
  const res = await decodeReview(clipboard);
  expect(res.ok).toBe(true);
  return removeEmpty(mergeReview(localNotes, res.payload.records, now));
};

describe('review round trip', () => {
  it('carries comments and edits from one machine to another, then a reply back', async () => {
    // ── Designer reviews on staging ────────────────────────────────────────
    let designer = addMessage([], { ...cta, context: { locator: { text: 'Start free trial' } } },
      'padding feels tight', { id: 'd-1' }, 1000);
    designer = upsertEdit(designer, { ...cta, property: 'padding', before: '12px', after: '16px' }, 1100);
    designer = addMessage(designer, heading, 'this should be sentence case', { id: 'd-2' }, 1200);

    const sent = await copy(designer, designerPage);
    // The message a human reads is still the message a human reads.
    expect(sent).toContain('Comment: "padding feels tight"');
    expect(sent).toContain('padding: 12px → 16px');

    // ── Dev pastes on localhost, having no notes of their own ──────────────
    let dev = await paste([], sent, 2000);
    expect(dev).toHaveLength(2);
    const devCta = dev.find(r => recordKey(r) === recordKey(cta));
    expect(threadOf(devCta).map(m => m.text)).toEqual(['padding feels tight']);
    expect(devCta.edits).toEqual([{ property: 'padding', before: '12px', after: '16px', at: 2000, received: true }]);
    // Everything that arrived is marked, so the dev can tell it from their own work.
    expect(threadOf(devCta).every(m => m.received)).toBe(true);
    expect(devCta.edits.every(e => e.received)).toBe(true);
    // The sender's locator survived — it's what verifies the pin landed on the right element.
    expect(devCta.context.locator.text).toBe('Start free trial');

    // Pasting the same thing again does nothing at all.
    expect(await paste(dev, sent, 2001)).toEqual(dev);

    // ── Dev replies and sends it back ─────────────────────────────────────
    dev = addMessage(dev, cta, 'that is the 12px token — 16 breaks the scale', { id: 'v-1' }, 3000);
    const returned = await copy(dev, devPage);

    // ── Designer pastes the reply onto their own notes ────────────────────
    const after = await paste(designer, returned, 4000);
    const afterCta = after.find(r => recordKey(r) === recordKey(cta));
    expect(threadOf(afterCta).map(m => m.text)).toEqual([
      'padding feels tight',
      'that is the 12px token — 16 breaks the scale',
    ]);
    // Their own words are still their own; only the reply is marked received.
    expect(threadOf(afterCta)[0].received).toBeUndefined();
    expect(threadOf(afterCta)[1].received).toBe(true);
    // The designer's local edit was not clobbered by its own echo.
    expect(afterCta.edits).toEqual([{ property: 'padding', before: '12px', after: '16px', at: 1100 }]);
    // And no records were duplicated by the trip.
    expect(after).toHaveLength(2);
  });

  it('merges into notes the receiver already made, rather than replacing them', async () => {
    const designer = addMessage([], cta, 'padding feels tight', { id: 'd-1' }, 1000);
    let dev = addMessage([], cta, 'I already flagged this', { id: 'v-0' }, 500);
    dev = upsertEdit(dev, { ...cta, property: 'color', before: 'red', after: 'blue' }, 600);

    dev = await paste(dev, await copy(designer, designerPage), 2000);
    expect(dev).toHaveLength(1);
    expect(threadOf(dev[0]).map(m => m.text)).toEqual(['I already flagged this', 'padding feels tight']);
    expect(dev[0].edits.map(e => e.property)).toEqual(['color']);   // theirs untouched
  });

  it('survives the message being quoted and having a reply typed under it', async () => {
    const designer = addMessage([], cta, '“tighten” the padding — 🎨', { id: 'd-1' }, 1000);
    const sent = await copy(designer, designerPage);
    const asSlackSawIt = sent.split('\n').map(l => '> ' + l).join('\n') + '\n\non it, thanks!';

    const dev = await paste([], asSlackSawIt, 2000);
    expect(threadOf(dev[0])[0].text).toBe('“tighten” the padding — 🎨');
  });

  it('re-export after import includes what was received, so the chain can continue', async () => {
    const designer = addMessage([], cta, 'first', { id: 'd-1' }, 1000);
    const dev = await paste([], await copy(designer, designerPage), 2000);
    const third = await paste([], await copy(dev, devPage), 3000);
    expect(threadOf(third[0]).map(m => m.text)).toEqual(['first']);
  });

  // The element moved on the dev's page, so the note couldn't be placed. They point at
  // where it went, answer in the thread, and send it back — and it has to land on the
  // designer's ORIGINAL thread, not arrive as a second, stray note.
  it('closes the circuit after the dev re-anchors the note to a different element', async () => {
    const designer = addMessage([], { ...cta, context: { locator: { text: 'Start free trial' } } },
      'padding feels tight', { id: 'd-1' }, 1000);

    let dev = await paste([], await copy(designer, designerPage), 2000);
    const arrivedAs = recordKey(dev[0]);
    dev = reanchorRecord(dev, arrivedAs, {
      selector: 'button.cta-v2', path: [{ tag: 'button', index: 3 }], label: 'button.cta-v2',
    }, 2100);
    dev = addMessage(dev, { selector: 'button.cta-v2', path: [{ tag: 'button', index: 3 }] },
      'we renamed this button — fixed here', { id: 'v-1' }, 2200);

    const back = await paste(designer, await copy(dev, devPage), 3000);
    expect(back).toHaveLength(1);
    expect(recordKey(back[0])).toBe(arrivedAs);   // still anchored to the designer's own DOM
    expect(threadOf(back[0]).map(m => m.text)).toEqual(['padding feels tight', 'we renamed this button — fixed here']);
    expect(threadOf(back[0])[1].received).toBe(true);
  });
});
