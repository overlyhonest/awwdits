import { describe, it, expect } from 'vitest';
import { rowShape } from './panelRow.js';

const note = (over = {}) => ({ selector: '#a', thread: [{ id: 'm1', text: 'hi', at: 1 }], ...over });
const edit = (over = {}) => ({ selector: '#a', edits: [{ property: 'color', before: 'red', after: 'blue' }], ...over });

describe('rowShape — what fills the gutter (D39)', () => {
  it('gives a placed note the pin', () => {
    expect(rowShape(note(), { placed: true }).gutter).toBe('pin');
  });

  // The whole point of D39: an unplaced note has no pin, so drawing it as one would
  // state something untrue. Same number, same shape, different ground.
  it('gives an unplaced note the sunken disc, never the pin', () => {
    expect(rowShape(note(), { placed: false }).gutter).toBe('sunken');
  });

  it('gives an edit-only record the pencil, placed or not', () => {
    expect(rowShape(edit(), { placed: true }).gutter).toBe('pencil');
    expect(rowShape(edit(), { placed: false }).gutter).toBe('pencil');
  });

  // A record can hold both. It has a pin, so it is a note that also has edits.
  it('gives a record with a note AND edits the pin', () => {
    expect(rowShape({ ...note(), ...edit(), thread: note().thread }, { placed: true }).gutter).toBe('pin');
  });

  // A reply typed on an edit-only unplaced row exists before the summary echoes it back.
  // Without counting it the gutter would flip pencil → disc a beat later.
  it('counts a reply that has not landed yet', () => {
    expect(rowShape(edit(), { placed: false, pendingMessages: 1 }).gutter).toBe('sunken');
  });

  it('reads a legacy single-comment record as a note', () => {
    expect(rowShape({ selector: '#a', comment: 'old shape' }, { placed: true }).gutter).toBe('pin');
  });
});

describe('rowShape — whether scope is offered (D17, audit V8)', () => {
  it('offers scope on a row that has edits', () => {
    expect(rowShape(edit(), { placed: true }).showScope).toBe(true);
  });

  // Scope qualifies a change. On a comment-only row it is a control that cannot act.
  it('withholds scope on a comment-only row', () => {
    expect(rowShape(note(), { placed: true }).showScope).toBe(false);
  });

  it('withholds scope when the element is not on this page', () => {
    expect(rowShape(edit(), { placed: false }).showScope).toBe(false);
  });

  it('withholds scope on an empty record', () => {
    expect(rowShape({ selector: '#a' }, { placed: true }).showScope).toBe(false);
  });
});
