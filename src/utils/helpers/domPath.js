// A positional fallback path from <body> to an element: [{tag, index}], where
// index is the element's position among its parent's children. Re-finds an
// element when its CSS selector isn't unique.
export function buildPath(el) {
  const path = [];
  let node = el;
  while (node && node.nodeType === 1 && node.tagName !== 'BODY' && node.tagName !== 'HTML') {
    const parent = node.parentElement;
    if (!parent) break;
    const index = Array.prototype.indexOf.call(parent.children, node);
    path.unshift({ tag: node.tagName.toLowerCase(), index });
    node = parent;
  }
  return path;
}

export function findByPath(path) {
  if (!Array.isArray(path) || !path.length) return null;
  let node = document.body;
  for (const step of path) {
    const child = node && node.children[step.index];
    if (!child || child.tagName.toLowerCase() !== step.tag) return null;
    node = child;
  }
  return node && node !== document.body ? node : null;
}

// Re-find an element from a serialized reference. Order matters for reliability:
// 1. a *uniquely*-matching CSS selector (exactly one hit) — trust it;
// 2. otherwise the positional path (unique by construction, survives class/id churn);
// 3. last resort, the first selector match.
// This is the single anchoring primitive used by pins, comment focus, and row-select,
// so a repeated class (e.g. `strong.Yjhzub` appearing many times) never lands on the
// wrong element.
// A full, unique CSS path from <body>, built from a positional path. LLM-friendly:
// an assistant reading the exported changes can locate the exact element.
// e.g. "body > div:nth-child(1) > section:nth-child(2) > strong:nth-child(3)".
export function pathToSelector(path) {
  if (!Array.isArray(path) || !path.length) return '';
  return 'body > ' + path.map(s => `${s.tag}:nth-child(${s.index + 1})`).join(' > ');
}

// `strict` drops step 3. Use it for anything that came from ANOTHER browser (a pasted
// review): the sender's DOM isn't this DOM, so "the first thing matching .btn" is very
// likely the wrong element — and a note pinned confidently to the wrong element is worse
// than a note that visibly didn't land.
export function locateElement(selector, path, { strict = false } = {}) {
  if (selector) {
    try {
      const matches = document.querySelectorAll(selector);
      if (matches.length === 1) return matches[0];
    } catch { /* invalid selector — fall through */ }
  }
  const byPath = findByPath(path);
  if (byPath) return byPath;
  if (selector && !strict) {
    try { return document.querySelector(selector); } catch { /* invalid selector */ }
  }
  return null;
}

// Second line of defence for imported notes: does the element we landed on still look
// like the one that was annotated? The payload carries a text snippet for exactly this.
// Deliberately forgiving — the snippet is truncated at capture time and whitespace
// differs between renders — so it only rejects an outright different element.
export function textMatchesSnippet(elementText, snippet) {
  const want = norm(snippet);
  if (!want) return true;              // nothing to check against — don't block on it
  const got = norm(elementText);
  if (!got) return false;
  return got.includes(want) || want.includes(got);
}

function norm(s) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase();
}

// The anchoring rule has two callers that hold the same data in different shapes: a note
// record (`context.locator.text`) and the flattened pin entry the sidebar posts to the
// overlay (`snippet`). They drifted apart once already. Normalize here so the rule below
// only ever sees one shape.
export function anchorRef(source) {
  const s = source || {};
  return {
    selector: s.selector || '',
    path: Array.isArray(s.path) ? s.path : [],
    received: !!s.received,
    snippet: s.snippet != null ? s.snippet : (s.context && s.context.locator && s.context.locator.text) || '',
  };
}

// Second gate, pure half: does the element we landed on still look like the annotated one?
// Only imported notes are checked — a local note's element is this DOM by definition, and
// text changing under your own comment is normal editing, not a wrong match.
export function anchorAccepts(ref, elementText) {
  if (!ref || !ref.received) return true;
  return textMatchesSnippet(elementText, ref.snippet);
}

// The whole rule, in one place: strict lookup for anything imported, then the text check.
// Deliberately uncached — placeability is recomputed from the live DOM on every call, so a
// note whose element comes back (lazy load, route change) re-places itself with no action.
export function resolveAnchor(ref) {
  if (!ref) return null;
  const el = locateElement(ref.selector, ref.path, { strict: !!ref.received });
  if (!el) return null;
  return anchorAccepts(ref, el.textContent) ? el : null;
}
