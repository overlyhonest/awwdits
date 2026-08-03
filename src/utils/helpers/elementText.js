// Does this element render text of its OWN — a direct child text node with non-whitespace
// content — rather than merely wrapping descendants that do?
//
// `element.textContent` is the wrong test for "is this a text element": it aggregates all
// descendant text, so any container (a card, a flex row) that wraps text reads as text and
// gets typography/contrast it doesn't own. A direct-text-node check excludes pure containers
// while still catching mixed content like `<p>Hello <a>x</a> world</p>` — which the stricter
// leaf check (children.length === 0) would wrongly drop.

// …with one clause, because a form control has no child nodes at all and would fail the
// check on the element whose entire purpose is displaying text (D54). Its text lives in a
// value or a placeholder instead. Without this an <input> gets no typography and no
// contrast verdict — the exact case a designer opens the panel for.
const TEXT_CONTROLS = new Set(['input', 'textarea', 'select']);

// …and a narrower set for *writing*. A `<select>` displays text but owns none of it — its
// words belong to its options, and it has no placeholder. Editing its `value` would pick a
// different option, not change any copy, so it is excluded here while staying in the set
// above: it still gets typography and a contrast verdict, it just gets no text field.
const EDITABLE_TEXT_CONTROLS = new Set(['input', 'textarea']);

/** Does this element's own text live in `value`/`placeholder` rather than in a child node? */
export function isTextControl(tag) {
  return EDITABLE_TEXT_CONTROLS.has(String(tag || '').toLowerCase());
}

/**
 * Which DOM property a text edit should be written to — the whole of the decision, so the
 * content script that performs the write makes none of it (D19: nothing in `src/content/`
 * can be unit-tested, so nothing in it should need to be).
 *
 * `null` means "do not write". Refusing is the important answer: setting `textContent` on
 * an element with children deletes them, and there is no undo on someone else's page.
 */
export function textChannel(tag, field = 'text', childCount = 0) {
  const name = String(tag || '').toLowerCase();
  if (field === 'placeholder') return isTextControl(name) ? 'placeholder' : null;
  if (isTextControl(name)) return 'value';
  // A `<select>` with no options is still a `<select>`: it has no child nodes, so the leaf
  // rule below would happily hand back `textContent` for the one element whose text is
  // never its own.
  if (TEXT_CONTROLS.has(name)) return null;
  return childCount === 0 ? 'textContent' : null;
}

export function hasOwnText(el) {
  if (!el) return false;
  const tag = typeof el.tagName === 'string' ? el.tagName.toLowerCase() : null;
  if (tag && TEXT_CONTROLS.has(tag)) return true;
  if (!el.childNodes) return false;
  for (const node of el.childNodes) {
    if (node.nodeType === 3 /* Node.TEXT_NODE */ && node.textContent.trim()) return true;
  }
  return false;
}
