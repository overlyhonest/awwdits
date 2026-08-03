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
import { rowShape } from '../sidebar/notes/panelRow.js';
import { describeNote } from '../sidebar/notes/describeNote.js';
import { anchorRef, resolveAnchor } from '../utils/helpers/domPath.js';
import { attachTooltip } from './tooltip.js';
import { confirmAction } from './confirmDialog.js';
import { DIALOG_CLASS } from './dialog.js';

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
const SVG_TRASH = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M20 6a1 1 0 0 1 .117 1.993l-.117 .007h-.081l-.919 11a3 3 0 0 1 -2.824 2.995l-.176 .005h-8c-1.598 0 -2.904 -1.249 -2.992 -2.75l-.005 -.167l-.923 -11.083h-.08a1 1 0 0 1 -.117 -1.993l.117 -.007zm-6 -4a2 2 0 0 1 2 2a1 1 0 0 1 -1.993 .117l-.007 -.117h-4l-.007 .117a1 1 0 0 1 -1.993 -.117a2 2 0 0 1 1.85 -1.995l.15 -.005z"/></svg>';
const SVG_X = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const SVG_SEND = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M4.6 3.1 21 11a1.1 1.1 0 0 1 0 2L4.6 20.9a1 1 0 0 1-1.4-1.2L5.5 13H12a1 1 0 0 0 0-2H5.5L3.2 4.3a1 1 0 0 1 1.4-1.2z"/></svg>';

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent =
    `#${POP_ID} .awd-rec{border-radius:9px;padding:9px 10px;display:flex;gap:10px;align-items:flex-start;` +
      'position:relative;cursor:pointer}' +
    `#${POP_ID} .awd-rec:hover{background:${COLORS.hover}}` +

    // Every focusable thing in the panel draws the same ring: 2px of white, held 2px off
    // the control so a hovered row's fill still shows through the gap. `outline`, not the
    // toolbar's layered box-shadow — see the note above FOCUS_RING.
    `#${POP_ID} :focus-visible{${FOCUS_RING}}` +
    `#${POP_ID} button::-moz-focus-inner{border:0}` +

    // The delete controls hold their space at rest and appear on hover, so nothing in the
    // row shifts under the pointer. `label`, not `weak`: an icon-only control carries a
    // button label's whole meaning and is held to a label's contrast (D25).
    `#${POP_ID} .awd-del{opacity:0;transition:opacity .1s;color:${COLORS.label};background:none;border:none;` +
      'cursor:pointer;display:grid;place-items:center;flex:none;border-radius:5px;padding:0}' +
    `#${POP_ID} .awd-rec:hover .awd-del,#${POP_ID} .awd-del:focus-visible{opacity:1}` +
    `#${POP_ID} .awd-del:hover{color:${COLORS.danger};background:${COLORS.dangerMuted}}` +

    // No magenta rail: provenance is a named ground now (D38). The rail read as decoration
    // to everyone who saw it, including the person who drew it.
    `#${POP_ID} .awd-line{display:flex;align-items:flex-start;gap:6px}` +
    `#${POP_ID} .awd-line .awd-del{width:16px;height:16px;margin-top:1px}` +
    `#${POP_ID} .awd-grp{width:20px;height:20px}` +

    // Two ranks of button, one step apart, with no fill on either — Copy outranks Import
    // by keeping a stronger border and stepping to `fg` (audit I3).
    `#${POP_ID} .awd-ghost{font:${SIZE.sm} ${FONT.mono};color:${COLORS.fg};border:1px solid ${COLORS.borderStrong};` +
      'border-radius:7px;padding:5px 12px;background:transparent;cursor:pointer;transition:background .12s,color .12s}' +
    `#${POP_ID} .awd-ghost:hover{background:${COLORS.hover}}` +
    `#${POP_ID} .awd-plain{font:${SIZE.sm} ${FONT.mono};color:${COLORS.label};border:none;border-radius:6px;` +
      'padding:5px 4px;background:transparent;cursor:pointer;transition:color .12s}' +
    `#${POP_ID} .awd-plain:hover{color:${COLORS.fg}}` +

    `#${POP_ID} .awd-mini{font:${SIZE.sm} ${FONT.mono};color:${COLORS.label};border:none;background:transparent;` +
      'cursor:pointer;padding:3px 0;transition:color .12s}' +
    `#${POP_ID} .awd-mini:hover{color:${COLORS.fg};text-decoration:underline;text-underline-offset:3px}` +

    // Sticky, so a count is always on screen while the list scrolls under it (audit I4).
    // The backdrop has to be opaque or rows read straight through the words; inside the
    // unplaced group it is the bar with that group's ground painted back over it, so the
    // header does not cut a lighter notch out of the ground it sits on.
    `#${POP_ID} .awd-sec{font:${SIZE.sm} ${FONT.mono};color:${COLORS.label};padding:12px 10px 7px;` +
      `position:sticky;top:0;z-index:1;background:${COLORS.bg}}` +
    `#${POP_ID} .awd-group{background:${COLORS.group};border-radius:11px;padding:2px 0 4px}` +
    `#${POP_ID} .awd-group .awd-sec{background:linear-gradient(${COLORS.group},${COLORS.group}),${COLORS.bg}}` +

    // A list you can count. Between records only — a divider after the last one would be
    // drawing a boundary with nothing on the far side of it.
    `#${POP_ID} .awd-hair{height:1px;background:${COLORS.divider};opacity:.55;flex:none}`;
  document.head.appendChild(s);
}

// The panel's focus ring. Same white 2px stroke the toolbar uses (D30), drawn with
// `outline` rather than the toolbar's layered box-shadow for one reason: the toolbar's
// inner layer is bar-coloured, which is correct on a bar and wrong on a row, where it
// would cut a dark line through the hover fill. `outline-offset` leaves that gap
// transparent instead. A stroke, never a fill — a fill is eaten by the hover surface.
const FOCUS_RING = `outline:2px solid ${COLORS.focusRing};outline-offset:2px`;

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
    // Plain text, no border: Copy is the outbox's whole point — it is why you were made to
    // open this panel at all (D27) — so it takes the border and Import steps back to text.
    // Rank without a fill; a filled control here would outshout the review itself.
    const importBtn = document.createElement('button');
    importBtn.type = 'button'; importBtn.textContent = 'Import'; importBtn.className = 'awd-plain';
    attachTooltip(importBtn, {
      label: 'Import edits',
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
    // Past a hairline, and unbordered. The separator is the point: clearing the whole
    // review is destructive and irreversible, so it sits outside the pair of ordinary
    // actions and a click on it needs a deliberate reach.
    const sep = document.createElement('div');
    sep.style.cssText = `width:1px;height:18px;flex:none;background:${COLORS.divider}`;
    head.appendChild(sep);

    const clearBtn = document.createElement('button'); clearBtn.type = 'button';
    clearBtn.setAttribute('aria-label', 'Clear all');
    attachTooltip(clearBtn, { label: 'Clear all', detail: 'Deletes every note and edit on this page.' });
    clearBtn.innerHTML = SVG_TRASH;
    clearBtn.style.cssText = 'width:20px;height:20px;flex:none;display:grid;place-items:center;border:none;' +
      `border-radius:6px;background:transparent;color:${COLORS.label};cursor:pointer;transition:background .12s,color .12s`;
    clearBtn.addEventListener('mouseenter', () => { clearBtn.style.color = COLORS.danger; clearBtn.style.background = COLORS.dangerMuted; });
    clearBtn.addEventListener('mouseleave', () => { clearBtn.style.color = COLORS.label; clearBtn.style.background = 'transparent'; });
    // Was `window.confirm` — a browser chrome bar erupting out of the top of the screen,
    // in the OS's typeface, while the surface that asked for it sits in dark chrome 300px
    // below. The body says what D10 promises: this is recoverable by re-importing.
    clearBtn.addEventListener('click', async () => {
      const yes = await confirmAction({
        title: 'Clear this review?',
        body: 'Deletes every note and edit on this page. Importing the same review again will bring them back.',
        confirmLabel: 'Clear all',
      });
      if (yes) { opts.onClearAll && opts.onClearAll(); close(); }
    });
    head.appendChild(clearBtn);
  }
  pop.appendChild(head);

  // list
  const list = document.createElement('div');
  list.style.cssText = 'overflow:auto;padding:0 6px 6px;flex:1;min-height:0';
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

    // The header renders whenever there is anything under it, split or no split. It used
    // to appear only when something was missing, which gave the same panel two structures
    // and made the ordinary case the unlabelled one (audit C2).
    if (placed.length) {
      list.appendChild(section('On this page', placed.length));
      appendRows(list, placed, rec => row(rec, { numbers }));
    }
    if (unplaced.length) {
      // The whole group sits on its own ground and says it once, instead of every row
      // repeating the fact in a 340px column (D38).
      const group = document.createElement('div');
      group.className = 'awd-group';
      group.appendChild(section('Not on this page', unplaced.length));
      appendRows(group, unplaced, rec => row(rec, { numbers, unplaced: true }));
      list.appendChild(group);
    }
  }
  pop.appendChild(list);
  pop.appendChild(footFade(list));

  document.body.appendChild(pop);
  place();
  setTimeout(() => document.addEventListener('mousedown', onDocDown, true), 0);
}

// Rows with a hairline between them and none after the last — a divider past the final
// record draws a boundary with nothing on the other side of it.
function appendRows(parent, records, render) {
  records.forEach((rec, i) => {
    if (i) { const hr = document.createElement('div'); hr.className = 'awd-hair'; parent.appendChild(hr); }
    parent.appendChild(render(rec));
  });
}

// Six records make 648px of content in a 307px viewport, and nothing used to say the list
// continued — the last row simply stopped at the panel's edge, which reads as the end
// (audit I4). Only shown while there is actually more below: a fade over the true last row
// would be saying the same untrue thing in the opposite direction.
function footFade(list) {
  const fade = document.createElement('div');
  fade.style.cssText = 'position:absolute;left:0;right:0;bottom:0;height:28px;pointer-events:none;' +
    `opacity:0;transition:opacity .15s;background:linear-gradient(${COLORS.fade},${COLORS.bg})`;
  const sync = () => {
    const more = list.scrollHeight - list.clientHeight - list.scrollTop > 1;
    fade.style.opacity = more ? '1' : '0';
  };
  list.addEventListener('scroll', sync, { passive: true });
  // After layout — scrollHeight is 0 until the panel is in the document.
  requestAnimationFrame(sync);
  return fade;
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
    'padding:26px 20px 24px;display:flex;flex-direction:column;align-items:center;gap:17px;text-align:center';

  empty.appendChild(pageMiniature());

  // Import leads. The receiver lands here with someone else's review in the clipboard and
  // has no other route in; the reviewer's instruction is the quieter second line.
  const copy = document.createElement('div');
  copy.style.cssText = `font:${SIZE.md} ${FONT.sans};color:${COLORS.label};width:206px;` +
    'display:flex;flex-direction:column;gap:2px';
  const lead = document.createElement('div');
  lead.textContent = 'Nothing here yet.';
  const sub = document.createElement('div');
  sub.textContent = 'Comment on the page, or paste a review someone sent you.';
  sub.style.opacity = '.72';
  copy.append(lead, sub);
  empty.appendChild(copy);

  const importBtn = document.createElement('button');
  importBtn.type = 'button';
  importBtn.textContent = 'Import edits';
  importBtn.className = 'awd-ghost';
  importBtn.style.padding = '8px 16px';
  attachTooltip(importBtn, {
    label: 'Import edits',
    detail: 'Paste a review someone copied out of awwdits.',
  });
  importBtn.addEventListener('click', () => { if (opts.onPaste) opts.onPaste(); });
  empty.appendChild(importBtn);

  return empty;
}

// A page in miniature with one element picked, drawn in awwdits' own selection language —
// a box with a fill and a mono badge naming the selector, which is what content-highlight
// puts on a real page (D40). Not a skeleton of rows: what a note is attached to is the
// thing both people have to understand, and that is the gesture worth previewing.
//
// Entirely monochrome, and everything but the badge stays below `fg` — an earlier pass at
// full foreground read as harsh. The badge is 9px, a named exception to the 11/12/13
// scale (D42): it is a drawing of text at miniature scale, never real UI text.
function pageMiniature() {
  const bar = (w, h, r, bg) => {
    const el = document.createElement('div');
    el.style.cssText = `width:${w};height:${h}px;border-radius:${r}px;flex:none;background:${bg}`;
    return el;
  };

  const scene = document.createElement('div');
  scene.style.cssText = `width:148px;box-sizing:border-box;background:${COLORS.recess};` +
    `border:1px solid ${COLORS.border};border-radius:10px;padding:13px 13px 14px;` +
    'display:flex;flex-direction:column;align-items:flex-start;gap:9px';

  scene.appendChild(bar('49px', 6, 99, COLORS.border));

  const picked = document.createElement('div');
  picked.style.cssText = 'width:100%;display:flex;flex-direction:column;align-items:flex-start;gap:4px';

  const badge = document.createElement('div');
  badge.textContent = 'h1.hero';
  badge.style.cssText = `font:9px ${FONT.mono};letter-spacing:.09px;line-height:1.4;color:${COLORS.fg};` +
    `background:${COLORS.badge};border-radius:4px;padding:2px 6px;white-space:nowrap`;
  picked.appendChild(badge);

  const selection = document.createElement('div');
  selection.style.cssText = `width:100%;box-sizing:border-box;background:${COLORS.received};` +
    `border:1px solid ${COLORS.edge};border-radius:3px;padding:4px 5px`;
  selection.appendChild(bar('100%', 8, 99, COLORS.raised));
  picked.appendChild(selection);
  scene.appendChild(picked);

  scene.appendChild(bar('105px', 6, 99, COLORS.border));
  scene.appendChild(bar('76px', 6, 99, COLORS.border));
  scene.appendChild(bar('46px', 11, 3, COLORS.hover));
  return scene;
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
  scope.style.cssText = `font:${SIZE.sm} ${FONT.mono};border-radius:6px;` +
    'padding:1px 7px;cursor:pointer;flex:none;white-space:nowrap;transition:background .12s,color .12s,border-color .12s';
  // Bordered, never filled. The fill it used to carry made the least important thing in
  // the row the brightest mark in the panel (audit V2) — and it was `COLORS.active`, which
  // is the "a tool is ON" signal and belongs to the toolbar. 'all similar' earns the rank
  // it needs from the stronger border and `fg` instead.
  //
  // Hover lifts the surface rather than changing the text. Without that, 'all similar' had
  // NO visible hover at all: its resting state already uses `fg`, so there was nothing left
  // for the pointer to change.
  const paintScope = () => {
    const active = cur === 'similar';
    scope.style.color = active ? COLORS.fg : COLORS.label;
    scope.style.border = `1px solid ${active ? COLORS.borderStrong : COLORS.border}`;
    scope.style.background = hovering ? COLORS.hover : 'transparent';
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
// Sentence case; uppercase letterspaced mono was proposed for these and rejected (D41).
function section(title, count) {
  const h = document.createElement('div');
  h.className = 'awd-sec';
  h.textContent = `${title} · ${count}`;
  return h;
}

// The row's leading slot, always 19px and always occupied, so every row's body starts on
// the same column. What goes in it is decided by `rowShape` — see panelRow.js for the
// rule. The three pictures:
//
//   pin     the comment gradient and the note's number — there IS a pin to travel to
//   sunken  the same number and shape on a ground darker than the bar — there is not (D39)
//   pencil  a bordered glyph, for a record that only ever held edits and never had a
//           number to show (audit C3)
//
// The number reads at the same weight in all cases: on an unplaced row it is the answer to
// "the page shows 1, 2, 4 — where's 3?", which dimming it would undo.
function gutter(kind, n) {
  const el = document.createElement('span');
  const base = 'width:19px;height:19px;flex:none;display:grid;place-items:center;box-sizing:border-box;';
  if (kind === 'pencil') {
    el.style.cssText = base + `border-radius:6px;border:1px solid ${COLORS.border};color:${COLORS.label}`;
    el.innerHTML = SVG_PENCIL;
    return el;
  }
  const placed = kind === 'pin';
  el.style.cssText = base + `border-radius:99px;font:${SIZE.sm} ${FONT.mono};` +
    (placed ? `background:${COMMENT.gradient};color:${COMMENT.onPin}` : `background:${COLORS.sunken};color:${COLORS.label}`);
  el.textContent = n || '';
  return el;
}

function row(rec, { numbers, unplaced = false } = {}) {
  const r = document.createElement('div'); r.className = 'awd-rec';
  // A row is the thing you tab through to reach a note, so it is the panel's most
  // important focus target — and until now the panel had none at all (D30).
  r.tabIndex = 0;
  r.setAttribute('role', 'button');
  r.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target !== r) return;                 // a control inside the row handles its own
    e.preventDefault();
    r.click();
  });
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

  const key = recordKey(rec);
  const pending = pendingReplies(rec, key);
  const timeline = timelineOf(rec).concat(pending);
  const shape = rowShape(rec, { placed: !unplaced, pendingMessages: pending.length });

  const body = document.createElement('div');
  body.style.cssText = 'min-width:0;flex:1;display:flex;flex-direction:column;gap:3px';

  // The address is a quiet header on top, where it has always been — the note below it is
  // what steps up (D37). Change weight, not order: the address and the scope control are a
  // header, and headers belong on top.
  const selLine = document.createElement('div'); selLine.style.cssText = 'display:flex;align-items:center;gap:6px';
  const sel = document.createElement('div');
  sel.style.cssText = `font:${SIZE.sm} ${FONT.mono};color:${COLORS.label};flex:1;min-width:0;` +
    'white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
  const desc = unplaced ? describeNote(rec) : null;
  if (desc && desc.known) {
    // A selector describes where the element WAS in a DOM that no longer has it — no help
    // at all for recognizing the thing. The tag and the text it carried are.
    sel.appendChild(descLine(desc));
    attachTooltip(sel, { label: 'This note was on', detail: descTitle(desc, rec.selector) });
  } else {
    // Truncate from the LEFT. `body > div:nth-child(3) > … > a.price-label` cut from the
    // right leaves you with the part every row on the page shares; the leaf is the only
    // token that says WHICH element this is (audit I5).
    //
    // The mechanism is two halves and both are load-bearing. `direction:rtl` on the box is
    // what moves the ellipsis to the start — the ellipsis is placed at the end of the
    // block's inline direction, and nothing else in CSS relocates it. But an rtl box also
    // reorders the selector's own neutral characters: the leading `.` of `.card .lede` is
    // a neutral between the paragraph edge and a letter, so it resolves to the paragraph
    // direction and renders on the far side as `card .lede.`. The `<bdi>` isolates the
    // text as its own ltr run, so it reads correctly inside an rtl box.
    //
    // `unicode-bidi:plaintext` on the box was the obvious answer and is the wrong one:
    // it resolves the BOX's direction from the content, so the box becomes ltr again and
    // the ellipsis goes straight back to the right. Verified in the browser, not reasoned.
    const bdi = document.createElement('bdi');
    bdi.textContent = rec.selector;
    bdi.style.direction = 'ltr';
    sel.appendChild(bdi);
    sel.style.direction = 'rtl';
    sel.style.textAlign = 'left';
    attachTooltip(sel, { label: 'This element', detail: rec.selector });
  }
  selLine.appendChild(sel);

  // Scope governs an EDIT — exportNotes prints it under "the change to make" — so a
  // comment-only row would be showing a control that cannot act (D17). And with no element
  // on the page there is nothing to apply it to. The stored value is untouched either way:
  // it still travels in the payload and still prints in the export.
  if (shape.showScope) selLine.appendChild(scopePill(rec));

  // No "not on this page" pill here any more: the section header says it once, for the
  // whole group, instead of every row repeating it in a 340px column.
  const del = delBtn('awd-grp', SVG_TRASH, unplaced
    ? { label: 'Delete this note', detail: 'Importing the same review again will bring it back.' }
    : { label: 'Delete all for this element' }, () => opts.onDeleteRecord && opts.onDeleteRecord(rec));
  selLine.appendChild(del);
  body.appendChild(selLine);

  // One merged conversation per element: comments and the edits made to it, in the order
  // they happened. Anything that arrived in someone else's review sits on a named ground
  // and says so in words — the magenta rail that used to mark it read as decoration to
  // everyone who saw it, including the person who drew it (D38). "Their" is a side, not a
  // person; the no-names rule still holds.
  timeline.forEach(item => {
    const line = document.createElement('div'); line.className = 'awd-line';

    if (item.kind === 'message') {
      // The note is the largest text in the panel. The panel is an index, and what you
      // steer by is what you wrote — not the selector you have never read (D37).
      // A comment is prose, not data: sans, not mono, and curly quotes.
      const c = document.createElement('div');
      c.style.cssText = `font:${SIZE.base} ${FONT.sans};color:${COLORS.fg};flex:1;min-width:0;word-break:break-word`;
      c.textContent = '“' + (item.text || '').trim() + '”';
      if (item.received) {
        const bubble = document.createElement('div');
        bubble.style.cssText = `flex:1;min-width:0;display:flex;align-items:flex-start;gap:6px;` +
          `background:${COLORS.received};border-radius:8px;padding:4px 8px 5px`;
        const from = document.createElement('span');
        from.textContent = 'Their reply';
        from.style.cssText = `font:${SIZE.sm} ${FONT.mono};color:${COLORS.label};flex:none;white-space:nowrap`;
        bubble.append(from, c);
        line.appendChild(bubble);
      } else {
        line.appendChild(c);
      }
      line.appendChild(delBtn('', SVG_X, 'Delete comment', () => opts.onDeleteMessage && opts.onDeleteMessage(rec, item.id)));
    } else {
      line.appendChild(editLine(item));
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

  r.appendChild(gutter(shape.gutter, numbers && numbers.get(key)));
  r.appendChild(body);
  return r;
}

// `padding  10px 18px → 12px 20px` — the property in one column, the whole before/after
// pair in the other.
//
// The pair is one unbreakable run: it used to wrap, which put `10px` at the end of a line
// and `18px` at the start of the next, reading as two values rather than one (audit V5).
// So it truncates instead, and the full text goes in the tooltip.
//
// No strike-through on `before`. The arrow already carries the direction, and a line
// through a value that is being ellipsized is noise on top of a truncation. The arrow
// itself is `label`, not `muted` — muted is 3.15:1 and icons-only, and this is an 11px
// glyph carrying the whole meaning of the line.
function editLine(item) {
  const wrap = document.createElement('div');
  wrap.style.cssText = `font:${SIZE.sm} ${FONT.mono};flex:1;min-width:0;display:flex;gap:8px;align-items:baseline`;

  const prop = document.createElement('span');
  prop.textContent = item.property;
  prop.style.cssText = `color:${COLORS.label};flex:none`;

  const pair = document.createElement('span');
  pair.style.cssText = `color:${COLORS.fg};flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis`;
  const was = document.createElement('span');
  was.textContent = (item.before || '—') + ' → ';
  was.style.color = COLORS.label;
  pair.append(was, item.after == null ? '' : String(item.after));

  attachTooltip(pair, {
    label: item.property,
    detail: `${item.before || '—'} → ${item.after}`,
  });

  wrap.append(prop, pair);
  return wrap;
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
    `background:transparent;color:${COLORS.label};cursor:pointer;transition:background .12s,color .12s`;

  const grow = () => { ta.style.height = 'auto'; ta.style.height = `${Math.min(110, Math.max(36, ta.scrollHeight))}px`; };
  const paint = () => { send.style.color = ta.value.trim() ? COMMENT.solid : COLORS.label; };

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
  // A mousedown on a dialog this panel opened lands outside the panel's box but is not a
  // click "outside" it. Without this, opening Import or Clear-all would dismiss the panel
  // underneath — and cancelling would leave you with nothing, having changed nothing.
  if (e.target.closest && e.target.closest('.' + DIALOG_CLASS)) return;
  const anchor = opts.getAnchor && opts.getAnchor();
  if (pop && !pop.contains(e.target) && !(anchor && anchor.contains(e.target))) close();
}
function close() { if (!pop) return; document.removeEventListener('mousedown', onDocDown, true); pop.remove(); pop = null; }
function toggle(records) { if (pop) close(); else open(records); }
