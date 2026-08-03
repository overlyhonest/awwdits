import { describe, it, expect } from 'vitest';
import { importedEdits, plannedCount, importSummary } from './importedEdits.js';

const record = (over = {}) => ({
  selector: 'button.btn-primary',
  path: [{ tag: 'button', index: 0 }],
  messages: [],
  edits: [],
  context: { locator: { text: 'Start free trial' } },
  ...over,
});

const edit = (property, after, before = 'x') => ({ property, before, after });

describe('importedEdits — what an imported review asks the page to become', () => {
  it('turns a record\'s edits into a plan for its element', () => {
    const [plan] = importedEdits([record({ edits: [edit('padding-top', '12px'), edit('color', '#FFFFFF')] })]);
    expect(plan.selector).toBe('button.btn-primary');
    expect(plan.styles).toEqual([
      { property: 'padding-top', value: '12px' },
      { property: 'color', value: '#FFFFFF' },
    ]);
  });

  // This is the one path in the product that writes to a page on someone else's say-so.
  // Strict anchoring plus the snippet check is what stops it landing on the wrong element.
  it('always marks the plan as received, so anchoring stays strict', () => {
    const [plan] = importedEdits([record({ edits: [edit('gap', '8px')], received: false })]);
    expect(plan.received).toBe(true);
    expect(plan.snippet).toBe('Start free trial');
  });

  // `before` is what the SENDER's page held. It says nothing about this one, and restoring
  // it would put back a value this page may never have had.
  it('carries only the value to become, never the sender\'s original', () => {
    const [plan] = importedEdits([record({ edits: [edit('gap', '8px', '4px')] })]);
    expect(JSON.stringify(plan)).not.toContain('4px');
  });

  // Text goes through a different channel; filing it as a style would silently do nothing.
  it('separates text and placeholder from the styles', () => {
    const [plan] = importedEdits([record({
      edits: [edit('text', 'Get started'), edit('placeholder', 'you@work.com'), edit('font-size', '18px')],
    })]);
    expect(plan.styles).toEqual([{ property: 'font-size', value: '18px' }]);
    expect(plan.text).toEqual([
      { field: 'text', value: 'Get started' },
      { field: 'placeholder', value: 'you@work.com' },
    ]);
  });

  // A comment-only record has nothing to apply, and an empty plan would be counted as one.
  it('leaves out a record that proposes nothing', () => {
    expect(importedEdits([record({ messages: [{ text: 'tight' }] })])).toEqual([]);
    expect(importedEdits([])).toEqual([]);
    expect(importedEdits(undefined)).toEqual([]);
  });

  it('skips an edit with nothing to become', () => {
    const plans = importedEdits([record({ edits: [edit('gap', ''), edit('color', null), { after: '2px' }] })]);
    expect(plans).toEqual([]);
  });

  it('counts every property it is proposing to write', () => {
    const plans = importedEdits([
      record({ edits: [edit('gap', '8px'), edit('text', 'Hi')] }),
      record({ selector: 'p.body', edits: [edit('color', '#000000')] }),
    ]);
    expect(plannedCount(plans)).toBe(3);
  });
});

describe('importSummary', () => {
  // An import that silently applied nine of twelve looks identical to one that applied all
  // twelve. What did not land is the half worth saying.
  it('names what landed and what did not', () => {
    expect(importSummary({ applied: 7, elements: 4, skipped: 2 }))
      .toBe('7 changes applied to 4 elements · 2 changes could not be placed');
  });

  it('agrees its nouns with one of each', () => {
    expect(importSummary({ applied: 1, elements: 1, skipped: 1 }))
      .toBe('1 change applied to 1 element · 1 change could not be placed');
  });

  it('says nothing about a clean run beyond what landed', () => {
    expect(importSummary({ applied: 3, elements: 2, skipped: 0 })).toBe('3 changes applied to 2 elements');
  });

  it('reports a review whose changes all missed', () => {
    expect(importSummary({ applied: 0, elements: 0, skipped: 4 })).toBe('4 changes could not be placed');
  });

  // Comments only — the popover opening is feedback enough; a pill saying nothing happened
  // is a pill that has to be read to learn that.
  it('is silent when there was nothing to apply', () => {
    expect(importSummary({ applied: 0, elements: 0, skipped: 0 })).toBe(null);
  });
});
