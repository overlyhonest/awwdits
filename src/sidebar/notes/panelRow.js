// What a panel row is shaped like, decided in one place.
//
// Two decisions live here, both of them rules the panel would otherwise re-derive inline
// in DOM code that no test can reach:
//
//   1. WHAT FILLS THE GUTTER. A row's leading slot is 19px wide and always occupied, so
//      every row's body starts on the same column. What goes in it says something true:
//      the pin picture means there IS a pin (D39). A placed note gets the comment
//      gradient and its number; an unplaced one keeps the number and the shape but sits
//      on `sunken`, because there is nothing out there to travel to. A record that only
//      ever held edits never had a pin at all, so it gets a pencil instead of an empty
//      disc (audit C3).
//
//   2. WHETHER THE SCOPE CONTROL IS THERE AT ALL. Scope governs an edit — exportNotes
//      prints it under "the change to make" — so on a comment-only row it is a control
//      that cannot act (D17, audit V8). And with no element on the page there is nothing
//      to apply it to, so an unplaced row does not offer it either; the stored value is
//      untouched and still travels in the payload.
//
// Pure, because changesPopover.js cannot be unit-tested — vitest runs in node with no
// jsdom, so every decision a content file makes has to be a call into something like this.
import { threadOf, editsOf } from './recordOps.js';

/**
 * @param {object} record
 * @param {object} [opts]
 * @param {boolean} [opts.placed]           element resolved on this page right now (D2)
 * @param {number}  [opts.pendingMessages]  replies sent but not yet echoed back
 * @returns {{ gutter: 'pin'|'sunken'|'pencil', showScope: boolean }}
 */
export function rowShape(record, { placed = true, pendingMessages = 0 } = {}) {
  const hasNote = threadOf(record).length + pendingMessages > 0;
  return {
    gutter: hasNote ? (placed ? 'pin' : 'sunken') : 'pencil',
    showScope: placed && editsOf(record).length > 0,
  };
}
