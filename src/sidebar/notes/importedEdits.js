// What an imported review is asking the page to become.
//
// A review carries two kinds of thing, and until now only one of them arrived. Comments
// landed as pins; edits landed as a line of text — `padding  8px → 12px` — in a list. The
// receiver could read the proposal and never see it, which is the half of the handoff the
// product exists for: *"the padding is off here" is not actionable* only stops being true
// once the change is on the screen.
//
// This turns a set of imported records into a plan: which element, which properties, which
// values. It resolves nothing and touches nothing — the DOM half is the content script's,
// because that half cannot be tested (D19). Everything that is a *decision* is here.
//
// Two decisions in particular:
//
//   AN EDIT IS APPLIED, NOT MERGED. `after` is the value the sender proposed; `before` is
//   what THEIR page held, which says nothing about what the receiver's page holds. Only
//   `after` travels into the plan. Reverting is the receiver's own inline style, captured
//   at the moment of writing — never the sender's `before`, which would restore a value
//   this page may never have had.
//
//   TEXT IS NOT A STYLE. `text` and `placeholder` are written through a different channel
//   (elementText.textChannel), and putting them in the style list would silently do
//   nothing — an edit that reports success and changes nothing is the failure the whole
//   blocked-notice mechanism exists to prevent.
import { recordKey } from './recordOps.js';

const TEXT_PROPERTIES = new Set(['text', 'placeholder']);

/**
 * @param {Array} records the records from an imported payload
 * @returns {Array<{key, selector, path, received, snippet, styles, text}>} one entry per
 *   record that actually proposes something. A record with only comments is not in the
 *   list at all — there is nothing to apply, and an empty entry would be counted.
 */
export function importedEdits(records) {
  const plans = [];

  for (const record of records || []) {
    const styles = [];
    const text = [];

    for (const edit of record?.edits || []) {
      // `after` is what the page should become. An edit with nothing to become is not an
      // edit — it survives in the timeline as history, but there is nothing to write.
      if (edit?.after == null || edit.after === '') continue;
      if (!edit.property) continue;

      if (TEXT_PROPERTIES.has(edit.property)) {
        text.push({ field: edit.property, value: edit.after });
      } else {
        // Kebab-case is how the property travelled and how `setProperty` wants it, so it
        // is carried through untouched rather than round-tripped through camelCase.
        styles.push({ property: edit.property, value: edit.after });
      }
    }

    if (!styles.length && !text.length) continue;

    plans.push({
      key: recordKey(record),
      selector: record.selector,
      path: record.path || [],
      // Imported, so the strict anchor plus the snippet check both apply. This is the
      // flag that makes `resolveAnchor` refuse a plausible-looking wrong element — and
      // refusing matters more here than anywhere else in the product, because this is the
      // one path that WRITES to someone else's page (the governing rule).
      received: true,
      snippet: record.context?.locator?.text || '',
      styles,
      text,
    });
  }

  return plans;
}

/** How many properties an import is proposing to write, across every element. */
export function plannedCount(plans) {
  return (plans || []).reduce((n, p) => n + p.styles.length + p.text.length, 0);
}

/**
 * What to tell the receiver once the writing is done.
 *
 * The count that matters is what LANDED, and the one that matters more is what did not:
 * an import that silently applied nine of twelve changes looks identical to one that
 * applied all twelve. A note that visibly didn't land beats one that quietly didn't.
 */
export function importSummary({ applied, elements, skipped }) {
  if (!applied) return skipped ? `${count(skipped, 'change')} could not be placed` : null;
  const landed = `${count(applied, 'change')} applied to ${count(elements, 'element')}`;
  return skipped ? `${landed} · ${count(skipped, 'change')} could not be placed` : landed;
}

function count(n, noun) {
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}
