// Writing an imported review's proposed edits onto this page.
//
// A review carries comments and proposed edits, and until now only the comments arrived:
// the edits landed as a line of text in a list, so the receiver could read the proposal and
// never see it. That is the half of the handoff the product exists for — *"the padding is
// off here" is not actionable* only stops being true once the change is on the screen.
//
// This file is the DOM half and cannot be unit-tested (D19), so it holds no decisions:
// which properties, which channel and which element are all `importedEdits` and
// `resolveAnchor`. What is left is the loop, the order, and the counting.
import { importedEdits } from '../sidebar/notes/importedEdits.js';
import { anchorRef, resolveAnchor } from '../utils/helpers/domPath.js';
import { textChannel } from '../utils/helpers/elementText.js';

/**
 * @param {Array} records the records from an imported payload
 * @returns {{ applied: number, elements: number, skipped: number }}
 */
export function applyImportedEdits(records) {
  const plans = importedEdits(records);

  // Every element is resolved BEFORE anything is written. Resolving as we go would let an
  // early edit change the DOM a later record is still being matched against — a text edit
  // in particular breaks the snippet check that is the second half of strict anchoring, so
  // a review could place its first nine notes and lose the tenth to its own first change.
  const resolved = plans.map((plan) => ({ plan, el: resolveAnchor(anchorRef(plan)) }));

  let applied = 0;
  let skipped = 0;
  let elements = 0;

  for (const { plan, el } of resolved) {
    // The anchoring is the strict rule, unchanged, and it matters more here than anywhere
    // else in the product: this is the one path that writes to a page on someone else's
    // say-so. A confident wrong landing is worse than a visible miss, so an edge whose
    // element cannot be found is counted and reported — never guessed at.
    if (!el) { skipped += plan.styles.length + plan.text.length; continue; }
    let touched = false;

    for (const { property, value } of plan.styles) {
      // `!important`, the same as a local edit: an author rule that already wins would
      // otherwise leave the panel reporting a change the page never made.
      //
      // Deliberately NOT calling injectGoogleFont here. It is a network request, and this
      // path would fire it on paste, for a family named by someone else — a new hole in
      // "nothing leaves the machine" that nobody asked for. An imported family the page
      // does not already load falls back visibly, and the panel still names it.
      el.style.setProperty(property, value, 'important');
      applied++;
      touched = true;
    }

    for (const { field, value } of plan.text) {
      const channel = textChannel(el.tagName.toLowerCase(), field, el.children.length);
      // `textChannel` refuses an element with children, because writing textContent there
      // would delete them — and there is no undo on someone else's page.
      if (!channel) { skipped++; continue; }
      el[channel] = value;
      applied++;
      touched = true;
    }

    if (touched) elements++;
  }

  return { applied, skipped, elements };
}
