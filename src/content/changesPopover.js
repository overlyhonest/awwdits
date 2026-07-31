// Changes popover (vanilla DOM, PAGE context, dark chrome) — anchored to the
// toolbar's Changes chip. Lists tracked edits + comments grouped per element, with
// Copy (LLM-friendly text) and Clear (all), plus per-item and per-group delete.
// Rendering only; the content script owns the data + actions via callbacks.
//
// Surface matches the toolbar exactly (COLORS.bg): the popover is the toolbar
// unfolding, not a hole in the page. See overlayTokens.js.
//
// The list splits in two when some note's element isn't on this page — deleted, renamed,
// or simply never existed here because the review came from another machine. Those notes
// are the whole reason this file knows about anchoring: without a pin they'd be invisible
// on the page, so this is the only surface that can show them. They get a description
// instead of a bare selector, a reply box, and a way to point awwdits at where the thing
// actually went.
import { COLORS, COMMENT, FONT, SIZE, SURFACE, ensureOverlayFonts } from './overlayTokens.js';
import { timelineOf, threadOf, recordKey, newMessageId } from '../sidebar/notes/recordOps.js';
import { numberNotes } from '../sidebar/notes/noteNumbers.js';
import { describeNote } from '../sidebar/notes/describeNote.js';
import { anchorRef, resolveAnchor } from '../utils/helpers/domPath.js';
import { attachTooltip } from './tooltip.js';

const POP_ID = 'awwdits-changes-pop';
const STYLE_ID = 'awwdits-changes-pop-style';
const Z = 2147483646;

let pop = null, opts = {};
let latest = [];          // the records this popover last rendered
let pendingRecords = null; // an update that arrived while a reply was being typed

// Reply state, module-scope because the popover is destroyed and rebuilt on every
// CHANGES_SUMMARY — the same reason the composer keeps its drafts outside itself.
let replyOpenKey = null;
const replyDrafts = new Map();       // record key → unsent text
const replyOptimistic = new Map();   // record key → messages sent but not yet echoed back

const SVG_PENCIL = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M4 20.5V16.6L15 5.6l3.9 3.9L7.9 20.5H4zM16.4 4.2 18 2.6a1.4 1.4 0 0 1 2 0l1.9 1.9a1.4 1.4 0 0 1 0 2l-1.6 1.6z"/></svg>';
const SVG_MSG = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-4 3.5A.6.6 0 0 1 4 21z"/></svg>';
const SVG_TRASH = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M20 6a1 1 0 0 1 .117 1.993l-.117 .007h-.081l-.919 11a3 3 0 0 1 -2.824 2.995l-.176 .005h-8c-1.598 0 -2.904 -1.249 -2.992 -2.75l-.005 -.167l-.923 -11.083h-.08a1 1 0 0 1 -.117 -1.993l.117 -.007zm-6 -4a2 2 0 0 1 2 2a1 1 0 0 1 -1.993 .117l-.007 -.117h-4l-.007 .117a1 1 0 0 1 -1.993 -.117a2 2 0 0 1 1.85 -1.995l.15 -.005z"/></svg>';
const SVG_X = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const SVG_SEND = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M4.6 3.1 21 11a1.1 1.1 0 0 1 0 2L4.6 20.9a1 1 0 0 1-1.4-1.2L5.5 13H12a1 1 0 0 0 0-2H5.5L3.2 4.3a1 1 0 0 1 1.4-1.2z"/></svg>';

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent =
    `#${POP_ID} .awd-rec{border-radius:9px;padding:9px 10px;display:flex;gap:10px;position:relative}` +
    `#${POP_ID} .awd-rec:hover{background:${COLORS.hover}}` +
    `#${POP_ID} .awd-del{opacity:0;transition:opacity .1s;color:${COLORS.weak};background:none;border:none;cursor:pointer;` +
      `display:grid;place-items:center;flex:none;border-radius:5px;padding:0}` +
    `#${POP_ID} .awd-rec:hover .awd-del{opacity:1}` +
    `#${POP_ID} .awd-del:hover{color:${COLORS.danger};background:${COLORS.dangerMuted}}` +
    `#${POP_ID} .awd-line{display:flex;align-items:flex-start;gap:6px;border-left:2px solid transparent;padding-left:7px;` +
      'margin-left:-9px}' +
    `#${POP_ID} .awd-line[data-received]{border-left-color:${COMMENT.solid}}` +
    `#${POP_ID} .awd-line .awd-del{width:16px;height:16px;margin-top:1px}` +
    `#${POP_ID} .awd-grp{width:20px;height:20px}` +
    `#${POP_ID} .awd-ghost{font:${SIZE.sm} ${FONT.mono};color:${COLORS.label};border:1px solid ${COLORS.border};` +
      'border-radius:7px;padding:5px 11px;background:transparent;cursor:pointer;transition:background .12s,color .12s}' +
    `#${POP_ID} .awd-ghost:hover{color:${COLORS.fg};background:${COLORS.hover}}` +
    `#${POP_ID} .awd-mini{font:${SIZE.sm} ${FONT.mono};color:${COLORS.label};border:none;background:transparent;` +
      'cursor:pointer;padding:3px 0;transition:color .12s}' +
    `#${POP_ID} .awd-mini:hover{color:${COLORS.fg};text-decoration:underline;text-underline-offset:3px}` +
    `#${POP_ID} .awd-sec{font:${SIZE.sm} ${FONT.mono};color:${COLORS.label};padding:10px 10px 4px}`;
  document.head.appendChild(s);
}

export function initChangesPopover(o = {}) {
  opts = o;
  return { open, close, toggle, update, isOpen: () => !!pop };
}

// Re-render in place. The popover used to be closed and reopened on every summary, which
// is fine for a read-only list and fatal once it holds a caret. Deferring the rebuild
// beats restoring focus afterwards: re-focusing a rebuilt textarea mid-typing drops an
// in-flight IME composition, which silently eats text in any non-Latin script.
function update(records) {
  latest = records || [];
  if (pop && pop.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA') {
    pendingRecords = latest;
    return;
  }
  pendingRecords = null;
  if (pop) { close(); open(latest); }
}

function flushPending() {
  if (!pendingRecords || !pop) return;
  const next = pendingRecords;
  pendingRecords = null;
  close(); open(next);
}

function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function open(records) {
  close();
  latest = records || [];
  ensureStyle();
  ensureOverlayFonts();
  pop = document.createElement('div');
  pop.id = POP_ID;
  pop.style.cssText = `${SURFACE.card}position:fixed;z-index:${Z + 1};width:340px;max-height:min(360px,80vh);display:flex;` +
    `flex-direction:column;overflow:hidden;font:${SIZE.base} ${FONT.sans};color:${COLORS.fg}`;

  // header — title, Paste, Copy, Clear (trash icon). Paste is Copy's mirror: this
  // popover IS the review artifact, so handing one over and taking one in belong here.
  const head = document.createElement('div');
  head.style.cssText = `display:flex;align-items:center;gap:6px;padding:11px 10px 11px 14px;border-bottom:1px solid ${COLORS.divider}`;
  // Must match the toolbar chip that opens this — see the naming test in
  // overlayTokens.test.js. Two names for one thing, one click apart, is a bug.
  const title = document.createElement('span'); title.textContent = 'Edits';
  title.style.cssText = `font:${SIZE.base} ${FONT.display};flex:1`;
  head.appendChild(title);

  // Import lives in exactly one place at a time. With notes on the page it's here, beside
  // Copy — take one in, hand one over. With none, the empty state carries a full-size
  // version of it, and repeating it up here would be two buttons for one action.
  if (records.length) {
    const importBtn = document.createElement('button');
    importBtn.type = 'button'; importBtn.textContent = 'Import'; importBtn.className = 'awd-ghost';
    attachTooltip(importBtn, {
      label: 'Import comments',
      detail: 'Paste a review someone copied out of awwdits.',
    });
    importBtn.addEventListener('click', () => { if (opts.onPaste) opts.onPaste(); });
    head.appendChild(importBtn);
  }

  // Copy follows the trash's rule and hides when there is nothing to act on. A button
  // that looks available and does nothing is worse than one that isn't there.
  if (records.length) {
    // Hover matches the toolbar's buttons: the surface lifts, the border holds.
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button'; copyBtn.textContent = 'Copy'; copyBtn.className = 'awd-ghost';
    attachTooltip(copyBtn, {
      label: 'Copy this review',
      detail: 'Readable notes plus a line that another awwdits can import.',
    });
    // Say what landed, not just that something did. This is the moment the whole review
    // leaves the machine, and it is now the ONLY place copying happens — the toolbar's
    // quick-copy was removed so that you have to look at this list first.
    copyBtn.addEventListener('click', () => {
      if (opts.onCopy) opts.onCopy();
      const n = records.length;
      copyBtn.textContent = `Copied ${n}`;
      setTimeout(() => { if (copyBtn.isConnected) copyBtn.textContent = 'Copy'; }, 1400);
    });
    head.appendChild(copyBtn);
  }

  if (records.length) {
    const clearBtn = document.createElement('button'); clearBtn.type = 'button';
    clearBtn.setAttribute('aria-label', 'Clear all');
    attachTooltip(clearBtn, { label: 'Clear all', detail: 'Deletes every note and edit on this page.' });
    clearBtn.innerHTML = SVG_TRASH;
    clearBtn.style.cssText = `width:28px;height:28px;display:grid;place-items:center;color:${COLORS.weak};border:1px solid ${COLORS.border};` +
      'border-radius:7px;background:transparent;cursor:pointer;transition:background .12s,color .12s';
    clearBtn.addEventListener('mouseenter', () => { clearBtn.style.color = COLORS.danger; clearBtn.style.background = COLORS.dangerMuted; });
    clearBtn.addEventListener('mouseleave', () => { clearBtn.style.color = COLORS.weak; clearBtn.style.background = 'transparent'; });
    clearBtn.addEventListener('click', () => {
      if (window.confirm('Clear all tracked changes and comments for this page?')) { opts.onClearAll && opts.onClearAll(); close(); }
    });
    head.appendChild(clearBtn);
  }
  pop.appendChild(head);

  // list
  const list = document.createElement('div');
  list.style.cssText = 'overflow:auto;padding:6px';
  if (!records.length) {
    list.appendChild(emptyState());
  } else {
    // One rule decides the split (domPath.resolveAnchor), and it's the same one the pins
    // use — so a note is listed here as missing exactly when its pin is missing. Local
    // notes take part too: yours can lose its element as the page moves on, and it
    // deserves the same explanation an imported one gets.
    const numbers = numberNotes(records);
    const placed = [], unplaced = [];
    for (const rec of records) (resolveAnchor(anchorRef(rec)) ? placed : unplaced).push(rec);

    // Headers only when there's actually a split — an unlabelled group sitting above a
    // labelled one reads as an accident, and with nothing missing there's nothing to say.
    if (unplaced.length) list.appendChild(section('On this page', placed.length, false));
    placed.forEach(rec => list.appendChild(row(rec, { numbers })));
    if (unplaced.length) {
      list.appendChild(section('Not on this page', unplaced.length, placed.length > 0));
      unplaced.forEach(rec => list.appendChild(row(rec, { numbers, unplaced: true })));
    }
  }
  pop.appendChild(list);

  document.body.appendChild(pop);
  place();
  setTimeout(() => document.addEventListener('mousedown', onDocDown, true), 0);
}

// Nothing has gone wrong here — an empty list on first run is the expected state, so it
// gets no sad face. It previews the two things you're about to make instead: the pencil
// and speech-bubble chips are the SAME chips the rows use, so the empty state is a
// picture of what filling it looks like.
//
// Two audiences land on this screen. A designer starts by annotating, which is the
// sentence. A developer arrives with a review someone sent them, which is the button —
// promoted from an underlined link, because for them it's the entire reason the panel
// is open.
function emptyState() {
  const empty = document.createElement('div');
  empty.style.cssText =
    'padding:30px 20px 26px;display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center';

  const marks = document.createElement('div');
  marks.style.cssText = 'display:flex;gap:6px';
  [SVG_PENCIL, SVG_MSG].forEach(svg => {
    const chip = document.createElement('span');
    chip.style.cssText = 'width:26px;height:26px;border-radius:7px;display:grid;place-items:center;' +
      `background:${COLORS.active};color:${COLORS.label}`;
    chip.innerHTML = svg;
    marks.appendChild(chip);
  });
  empty.appendChild(marks);

  const msg = document.createElement('div');
  msg.style.cssText = `font:${SIZE.md}/1.55 ${FONT.sans};color:${COLORS.label};max-width:210px`;
  msg.append('No changes yet. Edit a value or', document.createElement('br'), 'leave a comment.');
  empty.appendChild(msg);

  const importBtn = document.createElement('button');
  importBtn.type = 'button';
  importBtn.textContent = 'Import comments';
  importBtn.className = 'awd-ghost';
  attachTooltip(importBtn, {
    label: 'Import comments',
    detail: 'Paste a review someone copied out of awwdits.',
  });
  importBtn.addEventListener('click', () => { if (opts.onPaste) opts.onPaste(); });
  empty.appendChild(importBtn);

  return empty;
}

function delBtn(extraClass, svg, tip, onClick) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'awd-del' + (extraClass ? ' ' + extraClass : '');
  const spec = typeof tip === 'string' ? { label: tip } : tip;
  b.setAttribute('aria-label', spec.label);
  attachTooltip(b, spec);
  b.innerHTML = svg;
  b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
  return b;
}

// The description, in two ellipsized lines: what the element was, then where it lives in
// source. Two lines is the ceiling — ~286px of content width is about 34 mono characters,
// so anything longer just truncates. The full text goes in the row's `title`.
//
//   button · “Create new app”
//   was <AppCard> · AppCard.jsx:42 · testid=create-app-btn
function descLine(d) {
  const frag = document.createDocumentFragment();

  const first = document.createElement('div');
  first.style.cssText = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
  if (d.tag) {
    const t = document.createElement('span');
    t.textContent = d.tag;
    t.style.color = COLORS.fg;
    first.appendChild(t);
  }
  if (d.text) {
    // The element's own words, so they're set in the prose face and quoted — the same
    // treatment a comment gets, because that's what this is: a thing someone read.
    const q = document.createElement('span');
    q.textContent = (d.tag ? ' · ' : '') + '“' + d.text + '”';
    q.style.cssText = `font:${SIZE.md} ${FONT.sans};color:${COLORS.fg}`;
    first.appendChild(q);
  }
  frag.appendChild(first);

  const rest = [];
  if (d.component) rest.push('was <' + d.component.name + '>' + (d.component.file ? ' · ' + d.component.file + (d.component.line != null ? ':' + d.component.line : '') : ''));
  if (d.hook) rest.push(shortHook(d.hook));
  if (rest.length) {
    const second = document.createElement('div');
    second.textContent = rest.join(' · ');
    // COLORS.label, not muted — muted is icons-only (3.15:1) and this is 11px text.
    second.style.cssText = `color:${COLORS.label};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px`;
    frag.appendChild(second);
  }
  return frag;
}

// `testid=create-app-btn`, not exportNotes' `data-testid="create-app-btn"` — same data,
// but this one has 34 characters to live in.
function shortHook(h) {
  if (h.kind === 'id') return '#' + h.value;
  return h.kind.replace(/^data-/, '') + '=' + h.value;
}

function descTitle(d, selector) {
  const parts = [];
  if (d.tag) parts.push(d.tag);
  if (d.text) parts.push('“' + d.text + '”');
  if (d.component) parts.push('was <' + d.component.name + '>' + (d.component.file ? ' in ' + d.component.file + (d.component.line != null ? ':' + d.component.line : '') : ''));
  if (d.hook) parts.push(shortHook(d.hook));
  parts.push(selector);
  // ` · ` not newlines — the tooltip's detail wraps, and a newline collapses to a space
  // there anyway, which would run the parts together with nothing between them.
  return parts.join(' · ');
}

// Scope pill — 'this element' (default, subtle) ↔ 'all similar' (emphasized). Optimistic:
// flips locally so Copy (reads the same records) reflects it at once, and persists via
// onSetScope; the popover rebuilds from storage on next open.
function scopePill(rec) {
  const scope = document.createElement('button'); scope.type = 'button';
  let cur = rec.scope === 'similar' ? 'similar' : 'element';
  let hovering = false;
  const scopeLabel = () => (cur === 'similar' ? 'all similar' : 'this element');
  scope.textContent = scopeLabel();
  // Label names the state you'd switch TO, detail says what that means — the native
  // tooltip had to run both together as one sentence.
  attachTooltip(scope, {
    label: 'Scope of this change',
    detail: 'Apply it to this element only, or to every similar element on the page.',
  });
  scope.style.cssText = `font:${SIZE.sm} ${FONT.mono};border:1px solid ${COLORS.border};border-radius:6px;` +
    'padding:1px 7px;cursor:pointer;flex:none;white-space:nowrap;transition:background .12s,color .12s';
  // At rest, a filled pill for 'all similar', a bordered (label-colour) pill for 'this
  // element' — bordered + label-weight so it reads as a control, not static text. On hover
  // the surface lifts (matching the popover's other buttons), making it clearly clickable.
  const paintScope = () => {
    const active = cur === 'similar';
    scope.style.color = (active || hovering) ? COLORS.fg : COLORS.label;
    scope.style.background = active ? COLORS.active : (hovering ? COLORS.hover : 'transparent');
  };
  paintScope();
  scope.addEventListener('mouseenter', () => { hovering = true; paintScope(); });
  scope.addEventListener('mouseleave', () => { hovering = false; paintScope(); });
  scope.addEventListener('click', (e) => {
    e.stopPropagation();
    cur = cur === 'similar' ? 'element' : 'similar';
    rec.scope = cur;                       // optimistic — copyChanges reads these same records
    scope.textContent = scopeLabel();
    paintScope();
    opts.onSetScope && opts.onSetScope(rec, cur);
  });
  return scope;
}

// A plain count, not a pill — chrome stays monochrome and undecorated (DESIGN_SYSTEM).
function section(title, count, divider) {
  const h = document.createElement('div');
  h.className = 'awd-sec';
  h.textContent = `${title} · ${count}`;
  if (divider) h.style.borderTop = `1px solid ${COLORS.divider}`;
  return h;
}

// The note's number, shown on both kinds of row. On a placed row it matches its pin; on
// an unplaced one it's the answer to "the page shows 1, 2, 4 — where's 3?", which only
// works if both read at the same weight — so no dimming for the unplaced ones.
function numberTag(n) {
  const el = document.createElement('span');
  el.textContent = n;
  el.style.cssText = `font:${SIZE.sm} ${FONT.mono};color:${COLORS.label};flex:none;` +
    'min-width:12px;text-align:right;margin-top:3px';
  return el;
}

function row(rec, { numbers, unplaced = false } = {}) {
  const r = document.createElement('div'); r.className = 'awd-rec';
  // An unplaced row has nothing to scroll to, so the click can't mean "go there". It
  // opens the reply box instead — the one thing you CAN still do with the note.
  if (unplaced) {
    r.addEventListener('click', (e) => {
      if (e.target.closest('button, textarea')) return;
      toggleReply(recordKey(rec));
    });
  } else {
    // Returning false means the element vanished between render and click. Staying open
    // is the honest response: the next update re-files this row under "Not on this page"
    // and the reader sees why, instead of the popover blinking shut for no reason.
    r.addEventListener('click', () => {
      if (!opts.onSelectRecord || opts.onSelectRecord(rec) !== false) close();
    });
  }

  // Chrome stays monochrome (DESIGN_SYSTEM: "semantic colors are findings, never chrome
  // decoration") — the pencil vs speech-bubble glyph already tells the two row types apart,
  // so the tint it used to carry was redundant.
  const key = recordKey(rec);
  const timeline = timelineOf(rec).concat(pendingReplies(rec, key));
  const hasComment = timeline.some(i => i.kind === 'message');
  const icon = document.createElement('span');
  icon.style.cssText = 'width:22px;height:22px;border-radius:6px;flex:none;display:grid;place-items:center;margin-top:1px;' +
    `background:${COLORS.active};color:${COLORS.label}`;
  icon.innerHTML = hasComment ? SVG_MSG : SVG_PENCIL;

  const body = document.createElement('div'); body.style.cssText = 'min-width:0;flex:1';

  // identity line + group delete
  const selLine = document.createElement('div'); selLine.style.cssText = 'display:flex;align-items:center;gap:6px';
  const sel = document.createElement('div');
  sel.style.cssText = `font:${SIZE.sm} ${FONT.mono};color:${COLORS.label};flex:1;` +
    'white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
  const desc = unplaced ? describeNote(rec) : null;
  if (desc && desc.known) {
    // A selector describes where the element WAS in a DOM that no longer has it — no help
    // at all for recognizing the thing. The tag and the text it carried are.
    sel.appendChild(descLine(desc));
    attachTooltip(sel, { label: 'This note was on', detail: descTitle(desc, rec.selector) });
  } else {
    sel.textContent = rec.selector;
    attachTooltip(sel, { label: unplaced ? 'This note was on' : 'This element', detail: rec.selector });
  }
  selLine.appendChild(sel);

  // Scope decides how broadly an edit applies, which is meaningless with no element to
  // apply it to. The stored value is untouched — it still travels in the payload and
  // still prints in the export; it just isn't editable while the element is missing.
  if (!unplaced) selLine.appendChild(scopePill(rec));

  // No "not on this page" pill here any more: the section header says it once, for the
  // whole group, instead of every row repeating it in a 340px column.
  const del = delBtn('awd-grp', SVG_TRASH, unplaced
    ? { label: 'Delete this note', detail: 'Importing the same review again will bring it back.' }
    : { label: 'Delete all for this element' }, () => opts.onDeleteRecord && opts.onDeleteRecord(rec));
  selLine.appendChild(del);
  body.appendChild(selLine);

  // One merged conversation per element: comments and the edits made to it, in the
  // order they happened. A magenta rail marks anything that arrived via a pasted
  // review, so your own notes are distinguishable from a teammate's at a glance.
  timeline.forEach(item => {
    const line = document.createElement('div'); line.className = 'awd-line'; line.style.marginTop = '3px';
    if (item.received) line.dataset.received = '1';

    if (item.kind === 'message') {
      // A comment is prose, not data — sans, not mono. Curly quotes: this is display text.
      const c = document.createElement('div');
      c.style.cssText = `font:${SIZE.md} ${FONT.sans};color:${COLORS.fg};flex:1;word-break:break-word`;
      c.textContent = '“' + (item.text || '').trim() + '”';
      line.appendChild(c);
      line.appendChild(delBtn('', SVG_X, 'Delete comment', () => opts.onDeleteMessage && opts.onDeleteMessage(rec, item.id)));
    } else {
      // The strike-through carries "this was the old value" — the colour doesn't have to,
      // so `before` sits at COLORS.label (5.77:1) rather than a grey that fails AA at 11px.
      const d = document.createElement('div');
      d.style.cssText = `font:${SIZE.sm} ${FONT.mono};color:${COLORS.fg};flex:1;word-break:break-word`;
      d.innerHTML = esc(item.property) + ` <span style="color:${COLORS.label};text-decoration:line-through">` + esc(item.before || '—') +
        `</span><span style="color:${COLORS.muted};margin:0 5px">→</span>` + esc(item.after);
      line.appendChild(d);
      line.appendChild(delBtn('', SVG_X, 'Delete this change', () => opts.onDeleteEdit && opts.onDeleteEdit(rec, item.property)));
    }
    body.appendChild(line);
  });

  // The two things still possible without an element: answer the note, or show awwdits
  // where the thing actually went.
  if (unplaced) {
    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;align-items:center;gap:12px;margin-top:7px';
    actions.appendChild(miniBtn(replyOpenKey === key ? 'Cancel' : 'Reply',
      { label: 'Reply to this note', detail: 'Your answer travels back when you Copy.' },
      () => toggleReply(key)));
    actions.appendChild(miniBtn('Point at element',
      { label: 'Point at element', detail: 'Show awwdits where this moved to, and the note re-attaches.' },
      () => opts.onPointAtElement && opts.onPointAtElement(rec)));
    body.appendChild(actions);
    if (replyOpenKey === key) body.appendChild(replyBox(rec, key));
  }

  // Always reserve the slot, even for an edit-only record that never had a number, so
  // every row's icon lines up down the column.
  r.appendChild(numberTag((numbers && numbers.get(key)) || ''));
  r.appendChild(icon); r.appendChild(body);
  return r;
}

// Replies sent from this popover but not yet echoed back through CHANGES_SUMMARY. Without
// this the reply would vanish for a beat and reappear — the composer solves it the same way.
function pendingReplies(rec, key) {
  const local = replyOptimistic.get(key);
  if (!local || !local.length) return [];
  const landed = new Set(threadOf(rec).map(m => m.id));
  const live = local.filter(m => !landed.has(m.id));
  if (live.length !== local.length) replyOptimistic.set(key, live);
  return live.map(m => ({ kind: 'message', id: m.id, text: m.text, at: m.at }));
}

function miniBtn(label, tip, onClick) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'awd-mini'; b.textContent = label;
  attachTooltip(b, tip);
  b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
  return b;
}

function toggleReply(key) {
  replyOpenKey = replyOpenKey === key ? null : key;
  if (pop) { const r = latest; close(); open(r); }
}

// Deliberately inside the row rather than a floating card: the composer is element-bound
// at six points (highlight box, positioning, context capture), and the thread is already
// rendered right here. A detached variant would be a third overlay showing the same
// conversation twice.
function replyBox(rec, key) {
  const wrap = document.createElement('div');
  wrap.style.cssText = `display:flex;align-items:flex-end;gap:6px;background:${COLORS.active};border-radius:8px;` +
    'padding:4px 4px 4px 0;margin-top:6px';
  // The row's own click toggles the reply box; a click landing on the box itself must not
  // collapse the thing you just opened.
  wrap.addEventListener('click', (e) => e.stopPropagation());

  const ta = document.createElement('textarea');
  ta.value = replyDrafts.get(key) || '';
  ta.placeholder = 'Reply…';
  ta.style.cssText = 'display:block;flex:1;min-width:0;min-height:36px;max-height:110px;resize:none;border:none;' +
    `border-radius:8px;padding:9px 0 9px 11px;background:transparent;font:${SIZE.md}/17px ${FONT.sans};` +
    `color:${COLORS.fg};outline:none;box-sizing:border-box`;

  const send = document.createElement('button');
  send.type = 'button'; send.setAttribute('aria-label', 'Send reply');
  attachTooltip(send, { label: 'Send', keys: ['↵'] });
  send.innerHTML = SVG_SEND;
  send.style.cssText = 'width:26px;height:26px;flex:none;display:grid;place-items:center;border:none;border-radius:7px;' +
    `background:transparent;color:${COLORS.weak};cursor:pointer;transition:background .12s,color .12s`;

  const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(110, Math.max(36, ta.scrollHeight))}px`; };
  const paint = () => { send.style.color = ta.value.trim() ? COMMENT.solid : COLORS.weak; };

  const submit = () => {
    const text = ta.value.trim();
    if (!text) return;
    const id = newMessageId();
    const at = Date.now();
    const local = replyOptimistic.get(key) || [];
    local.push({ id, text, at });
    replyOptimistic.set(key, local);
    replyDrafts.delete(key);
    ta.value = '';
    // No context: there's no element to capture from, and addMessage only merges a truthy
    // fragment — so omitting it keeps the sender's locator, the only description this
    // note has left.
    opts.onReply && opts.onReply(rec, text, { id, at });
    const r = latest; close(); open(r);
  };

  ta.addEventListener('click', (e) => e.stopPropagation());
  ta.addEventListener('input', () => { replyDrafts.set(key, ta.value); grow(); paint(); });
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); toggleReply(key); }
  });
  // A summary that arrived mid-typing was held back rather than yanking the caret out.
  ta.addEventListener('blur', flushPending);
  send.addEventListener('click', (e) => { e.stopPropagation(); submit(); });

  wrap.appendChild(ta); wrap.appendChild(send);
  setTimeout(() => { if (ta.isConnected) { ta.focus(); grow(); paint(); } }, 0);
  return wrap;
}

// Place above the chip; flip below if there isn't room above (never covers the toolbar).
function place() {
  const anchor = opts.getAnchor && opts.getAnchor();
  if (!anchor || !pop) return;
  const a = anchor.getBoundingClientRect();
  const w = pop.offsetWidth || 340, h = pop.offsetHeight || 240;
  let left = a.left + a.width / 2 - w / 2;
  left = Math.max(12, Math.min(window.innerWidth - w - 12, left));
  let top = a.top - h - 10;                    // above the toolbar
  if (top < 12) top = a.bottom + 10;           // no room → below it
  top = Math.max(12, Math.min(top, window.innerHeight - h - 12));
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
}

function onDocDown(e) {
  const anchor = opts.getAnchor && opts.getAnchor();
  if (pop && !pop.contains(e.target) && !(anchor && anchor.contains(e.target))) close();
}
function close() { if (!pop) return; document.removeEventListener('mousedown', onDocDown, true); pop.remove(); pop = null; }
function toggle(records) { if (pop) close(); else open(records); }
