import { describe, it, expect } from 'vitest';
import { numberNotes } from './noteNumbers.js';

const msg = (text) => [{ id: 'm' + text, text, at: 1 }];
const note = (tag, index, text) => ({ selector: tag, path: [{ tag, index }], thread: msg(text) });
const editOnly = (tag, index) => ({ selector: tag, path: [{ tag, index }], thread: [], edits: [{ property: 'color', before: 'red', after: 'blue' }] });

describe('numberNotes', () => {
  it('numbers notes from 1 in creation order', () => {
    const m = numberNotes([note('a', 0, 'one'), note('b', 1, 'two'), note('c', 2, 'three')]);
    expect([...m.values()]).toEqual([1, 2, 3]);
    expect(m.get('body > b:nth-child(2)')).toBe(2);
  });

  // Edit-only records never had a pin, so numbering them would put the pins and the
  // popover permanently out of step.
  it('skips edit-only records', () => {
    const m = numberNotes([note('a', 0, 'one'), editOnly('b', 1), note('c', 2, 'three')]);
    expect(m.get('body > a:nth-child(1)')).toBe(1);
    expect(m.has('body > b:nth-child(2)')).toBe(false);
    expect(m.get('body > c:nth-child(3)')).toBe(2);
  });

  // The whole point: the function can't see the DOM, so a note becoming unplaceable
  // cannot shift anyone's number. The hole is stable and the popover explains it.
  it('is unaffected by whether a note can be placed', () => {
    const records = [note('a', 0, 'one'), note('b', 1, 'two'), note('c', 2, 'three')];
    expect(numberNotes(records)).toEqual(numberNotes(records.map(r => ({ ...r, received: true }))));
  });

  it('counts a legacy single-comment record as a note', () => {
    const m = numberNotes([{ selector: 'a', path: [{ tag: 'a', index: 0 }], comment: 'legacy' }]);
    expect(m.get('body > a:nth-child(1)')).toBe(1);
  });

  it('handles an empty or missing list', () => {
    expect(numberNotes([]).size).toBe(0);
    expect(numberNotes(undefined).size).toBe(0);
  });
});
