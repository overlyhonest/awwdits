// The number a note carries: on its pin, and in the changes popover.
//
// This used to be an array index inside setComments, which made the number an accident of
// render order. It has to be an explicit datum for two reasons:
//
//   1. A note whose element is missing keeps its number. Placeability is recomputed live
//      from the DOM, so a lazily-mounted element appearing mid-session would renumber
//      every pin after it — the "[3]" someone just referenced in Slack becomes "[4]".
//      Numbers that move are worse than numbers with holes.
//   2. The holes then need explaining, which is the popover's job: showing the same
//      number on the "Not on this page" row is what answers "1, 2, 4 — where's 3?".
//
// Deliberately the same rule the pins already used (1-based, over records that have a
// thread), so no existing note's number changes.
import { recordKey, threadOf } from './recordOps.js';

export function numberNotes(records) {
  const out = new Map();
  let n = 0;
  for (const rec of records || []) {
    if (threadOf(rec).length === 0) continue;   // edit-only records never had a pin
    const key = recordKey(rec);
    if (!key || out.has(key)) continue;
    out.set(key, ++n);
  }
  return out;
}
