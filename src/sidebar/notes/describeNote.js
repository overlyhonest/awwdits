// What a note was attached to, in human terms.
//
// When a note can't be placed — the element was deleted, or the page moved on — its raw
// selector ("body > div:nth-child(3) > ...") tells the reader nothing. Everything needed
// to recognize it is already in the record: the tag from its path, and the text, hook and
// component the sender captured. This turns those into named parts.
//
// Returns PARTS, not a formatted string: the popover renders `tag` in mono and `text` in
// quoted sans, and a text export would render the same data as prose. Each renderer
// formats. Deliberately NOT shared with exportNotes' formatHook/formatComponent — those
// emit `data-testid="create-app-btn"` for a wide monospace export; a 340px popover column
// needs `testid=create-app-btn`. Same data, different renderings.
//
// Pure — no DOM. `known` is false when nothing survived, and the caller should fall back
// to showing the raw selector.

export function describeNote(record) {
  const rec = record || {};
  const loc = (rec.context && rec.context.locator) || {};

  const tag = tagOf(rec);
  const text = clean(loc.text);
  const component = describeComponent(loc.component);
  const hook = describeHook(loc.hook);

  return {
    tag,
    text,
    component,
    hook,
    selector: rec.selector || '',
    // A bare tag is not a description — "section" tells you less than the selector it
    // would replace. Only claim to describe the note when something identifying survived.
    known: !!(text || component || hook),
  };
}

// The path's last step is the element itself, so its tag is exact. Without a path, fall
// back to the selector's leading token — but only when there is one: buildSelector returns
// a BARE `#id` for any element with an id, with no tag in front of it.
function tagOf(rec) {
  const path = Array.isArray(rec.path) ? rec.path : [];
  if (path.length) {
    const last = path[path.length - 1];
    const t = last && typeof last.tag === 'string' ? last.tag.trim().toLowerCase() : '';
    if (t) return t;
  }
  const head = String(rec.selector || '').split(/[.#[\s>]/)[0].trim().toLowerCase();
  return head || null;
}

// `source` is absent in production React builds and in React 19 — keep the name, which is
// still the most recognizable part, and let the renderer omit what isn't there.
function describeComponent(c) {
  if (!c || !c.name) return null;
  const src = c.source || null;
  return {
    name: c.name,
    file: (src && src.file) || null,
    line: src && src.line != null ? src.line : null,
  };
}

function describeHook(h) {
  if (!h || !h.kind) return null;
  const value = clean(h.value);
  return value ? { kind: h.kind, value } : null;
}

// The payload clips text to a length but never trims it, so whitespace-only survives the
// wire and has to be rejected here.
function clean(s) {
  if (s == null) return null;
  const t = String(s).replace(/\s+/g, ' ').trim();
  return t || null;
}
