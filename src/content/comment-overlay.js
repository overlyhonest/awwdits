// On-page comment overlay (vanilla DOM, PAGE context — no token shim; explicit
// colors like the other overlays). Renders one pin per commented element into a
// fixed layer and reports pin clicks + composer sends back through callbacks.
//
// Pins are page annotations: they persist for the lifetime of the page load,
// independent of the panel. Closing the panel keeps the pins (and their
// scroll/resize tracking) so they stay anchored to their elements until reload.
// A pin click is the shortcut back into editing — the content script reopens the
// panel and opens the composer on that element. State lives in the panel; this
// module only renders + reports.
//
// The composer is a THREAD, not a single field: it shows every message on the
// element plus the style edits made to it (one merged timeline, see
// recordOps.timelineOf) above a reply box. Messages that arrived via a pasted
// review carry a magenta rail so you can tell your notes from someone else's.
import { positionPin, PIN_SIZE } from './commentOverlayGeometry.js';
import { buildSelector } from '../utils/extractors/styleExtractor.js';
import { buildPath, pathToSelector, resolveAnchor } from '../utils/helpers/domPath.js';
import { COLORS, COMMENT, FONT, SHADOW, SIZE, WEIGHT, SURFACE, ensureOverlayFonts } from './overlayTokens.js';
import { captureForComment } from '../utils/resolve/elementContext.js';
import { recordKey, threadOf, timelineOf, newMessageId } from '../sidebar/notes/recordOps.js';
import { relativeTime } from '../utils/helpers/relativeTime.js';
import { attachTooltip } from './tooltip.js';

const LAYER_ID = 'awwdits-comments';
const STYLE_ID = 'awwdits-comments-style';
const Z = 2147483646;
const CARD_WIDTH = 280;

const SVG_SEND = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M4.6 3.1 21 11a1.1 1.1 0 0 1 0 2L4.6 20.9a1 1 0 0 1-1.4-1.2L5.5 13H12a1 1 0 0 0 0-2H5.5L3.2 4.3a1 1 0 0 1 1.4-1.2z"/></svg>';
const SVG_PENCIL = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M4 20.5V16.6L15 5.6l3.9 3.9L7.9 20.5H4zM16.4 4.2 18 2.6a1.4 1.4 0 0 1 2 0l1.9 1.9a1.4 1.4 0 0 1 0 2l-1.6 1.6z"/></svg>';
const SVG_X = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

let layer = null;
let entries = [];   // [{ selector, path, thread, pinEl }]
let onSaveCb = null;
let onPinClickCb = null;
let onEditMessageCb = null;
let onDeleteMessageCb = null;
let onDeleteEditCb = null;
let getRecordCb = null;
let composer = null; // { root, target, key, ta, listEl, onDoc, hl, record, optimistic } | null
let bodyRO = null;
let rafPending = false;

// Unsent reply text, keyed by record. Click-away and Escape close the composer
// WITHOUT sending (a stray click must never post a half-typed reply that the other
// side will read), so the draft has to survive somewhere until you come back.
const drafts = new Map();

// ---- lifecycle ----

export function initCommentOverlay({ onSave, onPinClick, onEditMessage, onDeleteMessage, onDeleteEdit, getRecord } = {}) {
  onSaveCb = onSave || null;
  onPinClickCb = onPinClick || null;
  onEditMessageCb = onEditMessage || null;
  onDeleteMessageCb = onDeleteMessage || null;
  onDeleteEditCb = onDeleteEdit || null;
  getRecordCb = getRecord || null;
  ensureOverlayFonts();
  ensureStyle();
  if (!layer) {
    layer = document.createElement('div');
    layer.id = LAYER_ID;
    layer.style.cssText = `position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:${Z}`;
    document.body.appendChild(layer);
    window.addEventListener('scroll', scheduleReposition, true);
    window.addEventListener('resize', scheduleReposition);
    bodyRO = new ResizeObserver(scheduleReposition);
    bodyRO.observe(document.documentElement);
  }
}

// Hover-revealed per-message actions, matching the changes popover's `awd-del` pattern.
function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent =
    // Provenance is a named ground, not a magenta rail (D38). The rail lived here as well
    // as in the panel, so removing it from one surface and not the other would have left
    // the product saying "this came from the other side" two different ways. Same token,
    // same words, both places.
    `#${LAYER_ID} .awd-msg{display:flex;gap:6px;align-items:flex-start;padding:5px 9px;border-radius:8px}` +
    `#${LAYER_ID} .awd-msg[data-received]{background:${COLORS.received}}` +
    // The composer had no focus ring at all. Same recipe the panel uses.
    `#${LAYER_ID} :focus-visible{outline:2px solid ${COLORS.focusRing};outline-offset:2px}` +
    `#${LAYER_ID} button::-moz-focus-inner{border:0}` +
    `#${LAYER_ID} .awd-msg-acts{display:flex;gap:2px;opacity:0;transition:opacity .1s;flex:none}` +
    `#${LAYER_ID} .awd-msg:hover .awd-msg-acts{opacity:1}` +
    `#${LAYER_ID} .awd-msg-act{width:18px;height:18px;display:grid;place-items:center;padding:0;border:none;` +
      `background:none;border-radius:5px;cursor:pointer;color:${COLORS.weak}}` +
    `#${LAYER_ID} .awd-msg-act:hover{color:${COLORS.fg};background:${COLORS.hover}}` +
    `#${LAYER_ID} .awd-msg-act.awd-danger:hover{color:${COLORS.danger};background:${COLORS.dangerMuted}}`;
  document.head.appendChild(s);
}

// Close the composer but KEEP pins + tracking listeners alive, so pins persist on
// the page after the panel is dismissed (until reload). Called on panel close.
export function closeEditors() {
  closeComposer();
}

// Whether a comment composer is currently open — inspect overlays defer to it.
export function isComposerOpen() {
  return !!composer;
}

// ---- pins ----

export function setComments(list) {
  if (!layer) return; // overlay not initialized yet — ignore
  // Remove ALL pins in the layer (robust against any pin not tracked in `entries`,
  // so "clear all" never leaves an orphaned bubble behind).
  layer.querySelectorAll('.awwdits-pin').forEach(p => p.remove());
  entries = (list || []).map((c, i) => {
    // The number comes from the sidebar (noteNumbers), not this array's index, so a note
    // that can't be placed keeps its number rather than renumbering everything after it.
    const pinEl = makePin(c.number != null ? c.number : i + 1);
    pinEl.addEventListener('click', ev => {
      ev.stopPropagation();
      const en = entryFor(pinEl);
      // `received`/`snippet` ride along so the click re-finds the element by the same rule
      // that placed the pin. Without them the click falls back to a loose lookup and can
      // open the composer on a different element than the pin is drawn over.
      if (en && onPinClickCb) onPinClickCb({ selector: en.selector, path: en.path, received: en.received, snippet: en.snippet });
    });
    layer.appendChild(pinEl);
    return { selector: c.selector, path: c.path || [], thread: c.thread || [], received: !!c.received, snippet: c.snippet || '', number: c.number, pinEl };
  });
  reposition();
}

// Match by unique path (falls back to selector) so the right pin pulses even when a
// selector repeats across the page.
function entryKey(e) { return (Array.isArray(e.path) && e.path.length ? pathToSelector(e.path) : '') || e.selector || ''; }
export function pulsePin(selector, path) {
  const key = (Array.isArray(path) && path.length ? pathToSelector(path) : '') || selector;
  const entry = entries.find(e => entryKey(e) === key);
  if (!entry) return;
  entry.pinEl.style.transition = 'transform 0.15s ease';
  entry.pinEl.style.transform = 'scale(1.4)';
  setTimeout(() => { entry.pinEl.style.transform = 'scale(1)'; }, 200);
}

function entryFor(pinEl) { return entries.find(e => e.pinEl === pinEl) || null; }

// Figma-style comment pin (design node 2125:2452): a gradient teardrop bubble with
// a sharp bottom-right tail, a soft shadow, and its 1-based index in white. PIN_SIZE
// drives both the visual size and the geometry, so the two never drift.
function makePin(number) {
  const el = document.createElement('div');
  el.className = 'awwdits-pin';
  el.style.cssText =
    `position:fixed;width:${PIN_SIZE}px;height:${PIN_SIZE}px;box-sizing:border-box;` +
    'border-radius:50% 50% 2px 50%;' +
    `box-shadow:${SHADOW.pin};cursor:pointer;display:none;` +
    'align-items:center;justify-content:center;pointer-events:auto;' +
    `background:${COMMENT.gradient}`;
  const n = document.createElement('span');
  n.textContent = number;
  // 600 is loaded for JetBrains Mono in page context (overlayTokens), so this is a real
  // weight rather than the synthetic bold it used to render as.
  n.style.cssText = `color:${COMMENT.onPin};font:${WEIGHT.semibold} 14px/1 ${FONT.mono}`;
  el.appendChild(n);
  return el;
}

// An imported note is anchored strictly (no "first thing that matches" fallback) and
// then sanity-checked against the text snippet the sender captured. If neither holds,
// the pin stays hidden rather than landing on a plausible-looking wrong element — the
// changes list surfaces it under "Not on this page" instead. `entries` already carry
// anchorRef's shape, so the rule (domPath.resolveAnchor) applies unchanged.
function findTarget(entry) {
  return resolveAnchor(entry);
}

function describe(el) {
  const selector = buildSelector(el);
  return { selector, path: buildPath(el), label: selector };
}

// ---- positioning ----

function scheduleReposition() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => { rafPending = false; reposition(); });
}

export function reposition() {
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  for (const entry of entries) {
    const el = findTarget(entry);
    if (!el) { entry.pinEl.style.display = 'none'; continue; }
    const { left, top, visible } = positionPin(el.getBoundingClientRect(), viewport);
    entry.pinEl.style.left = `${left}px`;
    entry.pinEl.style.top = `${top}px`;
    entry.pinEl.style.display = visible ? 'flex' : 'none';
  }
  if (composer) positionCard(composer.root, composer.target);
}

// ---- composer ----

// A persistent highlight around the element a comment is open on, so it stays
// marked while the composer is up. Sits under the composer card, tracks scroll/resize.
function makeCommentHL() {
  const box = document.createElement('div');
  box.style.cssText =
    `position:fixed;pointer-events:none;box-sizing:border-box;border:2px solid ${COMMENT.solid};` +
    `border-radius:3px;background:${COMMENT.muted};display:none`;
  return box;
}
function positionCommentHL(box, el) {
  const r = el.getBoundingClientRect();
  box.style.left = `${r.left}px`;
  box.style.top = `${r.top}px`;
  box.style.width = `${r.width}px`;
  box.style.height = `${r.height}px`;
  box.style.display = 'block';
}

export function openComposerFor(element) {
  if (!element || !layer) return;
  closeComposer();

  const target = describe(element);
  const key = recordKey(target);

  // Highlight the commented element first (appended before the card so it sits under it).
  const hl = makeCommentHL();
  layer.appendChild(hl);
  positionCommentHL(hl, element);

  const root = document.createElement('div');
  root.style.cssText = `${SURFACE.card}position:fixed;width:${CARD_WIDTH}px;padding:14px;pointer-events:auto`;

  // Entity label (the commented element's selector), per the Figma comment card. A
  // selector is data, so it stays mono — but at COLORS.label, since 12px text needs AA.
  const label = document.createElement('div');
  label.textContent = target.selector;
  // The label ellipsizes; the tooltip is where the whole selector is readable.
  attachTooltip(label, { label: 'This element', detail: target.selector });
  label.style.cssText =
    `font:${SIZE.md}/1.4 ${FONT.mono};color:${COLORS.label};margin-bottom:8px;` +
    'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
  root.appendChild(label);

  // The thread. Capped so a long conversation scrolls inside the card instead of
  // growing it past the viewport — positionCard can flip a tall card, not an endless one.
  const listEl = document.createElement('div');
  listEl.style.cssText = 'max-height:220px;overflow-y:auto;margin-bottom:8px';
  root.appendChild(listEl);

  const replyRow = document.createElement('div');
  replyRow.style.cssText = `display:flex;align-items:flex-end;gap:6px;background:${COLORS.active};border-radius:8px;padding:4px 4px 4px 0`;

  // What you type here is prose, so it's set in the prose face — mono is for data.
  const ta = document.createElement('textarea');
  ta.value = drafts.get(key) || '';
  ta.style.cssText =
    'display:block;flex:1;min-width:0;min-height:40px;max-height:120px;resize:none;border:none;border-radius:8px;' +
    `padding:10px 0 10px 12px;background:transparent;font:${SIZE.base}/18px ${FONT.sans};color:${COLORS.fg};` +
    'outline:none;box-sizing:border-box';
  replyRow.appendChild(ta);

  const sendBtn = document.createElement('button');
  sendBtn.type = 'button';
  attachTooltip(sendBtn, { label: 'Send', keys: ['↵'] });
  sendBtn.setAttribute('aria-label', 'Send comment');
  sendBtn.innerHTML = SVG_SEND;
  sendBtn.style.cssText =
    `width:28px;height:28px;flex:none;display:grid;place-items:center;border:none;border-radius:7px;` +
    `background:transparent;color:${COLORS.weak};cursor:pointer;transition:background .12s,color .12s`;
  replyRow.appendChild(sendBtn);
  root.appendChild(replyRow);
  layer.appendChild(root);

  composer = {
    root, target: element, key, ref: target, ta, listEl, hl,
    record: getRecordCb ? getRecordCb(target) : null,
    optimistic: [],   // messages sent this session, shown before the panel echoes them back
    editing: null,    // id of the message being edited in place, if any
    onDoc: null,
  };

  const paintSend = () => {
    const on = !!ta.value.trim();
    sendBtn.style.color = on ? COMMENT.solid : COLORS.weak;
    sendBtn.style.cursor = on ? 'pointer' : 'default';
  };

  const send = () => {
    const text = ta.value.trim();
    if (!text || !composer) return;
    const context = captureForComment(element);
    const id = newMessageId();
    const at = Date.now();
    // Render it straight away. The panel echoes the same message back via
    // CHANGES_SUMMARY carrying this id, and refreshComposerThread drops the local
    // copy then — so the reply never flashes twice.
    composer.optimistic.push({ id, text, at });
    ta.value = '';
    drafts.delete(key);
    autoGrow(ta);   // a multi-line reply left the box tall; shrink it back
    paintSend();
    renderThread();
    if (onSaveCb) {
      onSaveCb({ selector: composer.ref.selector, path: composer.ref.path, label: composer.ref.label, text, context, id, at });
    }
  };

  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeComposer(); }
    else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };
  // Click-away CLOSES — it no longer sends. In a thread an accidental send is a
  // message someone else reads; the draft is stashed instead (see `drafts`).
  const onDoc = (e) => { if (!root.contains(e.target)) closeComposer(); };
  composer.onDoc = onDoc;

  ta.addEventListener('keydown', onKey);
  ta.addEventListener('input', () => { autoGrow(ta); paintSend(); });
  sendBtn.addEventListener('mouseenter', () => { if (ta.value.trim()) sendBtn.style.background = COLORS.hover; });
  sendBtn.addEventListener('mouseleave', () => { sendBtn.style.background = 'transparent'; });
  sendBtn.addEventListener('click', send);
  // Defer the doc listener a tick so the click that opened the composer
  // doesn't immediately count as a click-away.
  setTimeout(() => document.addEventListener('mousedown', onDoc, true), 0);

  renderThread();
  autoGrow(ta);
  paintSend();
  ta.focus();
}

function autoGrow(ta) {
  ta.style.height = 'auto';
  ta.style.height = `${Math.min(120, Math.max(40, ta.scrollHeight))}px`;
}

// The composer's live view of an element's thread: whatever the panel last told us,
// plus anything sent from this card that hasn't echoed back yet.
function composerTimeline() {
  const base = timelineOf(composer.record);
  const landed = new Set(threadOf(composer.record).map(m => m.id));
  const pending = composer.optimistic
    .filter(m => !landed.has(m.id))
    .map(m => ({ kind: 'message', ...m }));
  return [...base, ...pending];
}

function renderThread() {
  if (!composer || composer.editing) return;   // never rebuild over an in-progress edit
  const { listEl, ta } = composer;
  listEl.replaceChildren();
  const items = composerTimeline();
  for (const item of items) {
    listEl.appendChild(item.kind === 'edit' ? editRow(item) : messageRow(item));
  }
  listEl.style.display = items.length ? 'block' : 'none';
  ta.placeholder = items.some(i => i.kind === 'message') ? 'Reply…' : 'Comment…';
  listEl.scrollTop = listEl.scrollHeight;
  positionCard(composer.root, composer.target);
}

function actionBtn(svg, tip, danger, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'awd-msg-act' + (danger ? ' awd-danger' : '');
  const spec = typeof tip === 'string' ? { label: tip } : tip;
  b.setAttribute('aria-label', spec.label);
  attachTooltip(b, spec);
  b.innerHTML = svg;
  b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
  return b;
}

function metaLine(item) {
  const meta = document.createElement('div');
  const when = relativeTime(item.at);
  // The ground carries provenance and the word names it — neither alone is enough. The
  // word matches the panel's exactly: "their" is a side, not a person (D38).
  meta.textContent = [item.received ? 'Their reply' : '', when].filter(Boolean).join(' · ');
  meta.style.cssText = `font:${SIZE.sm}/1.4 ${FONT.mono};color:${COLORS.label};margin-top:2px`;
  return meta;
}

function messageRow(msg) {
  const row = document.createElement('div');
  row.className = 'awd-msg';
  if (msg.received) row.dataset.received = '1';

  const body = document.createElement('div');
  body.style.cssText = 'flex:1;min-width:0';

  const text = document.createElement('div');
  // textContent, never innerHTML — an imported message is untrusted text.
  text.textContent = msg.text;
  text.style.cssText = `font:${SIZE.base}/18px ${FONT.sans};color:${COLORS.fg};word-break:break-word;white-space:pre-wrap`;
  body.appendChild(text);
  body.appendChild(metaLine(msg));
  row.appendChild(body);

  const acts = document.createElement('div');
  acts.className = 'awd-msg-acts';
  // You can rewrite your own words; someone else's you can only hide locally.
  if (!msg.received) {
    acts.appendChild(actionBtn(SVG_PENCIL, { label: 'Edit', keys: ['↵'] }, false, () => startEdit(row, body, msg)));
  }
  acts.appendChild(actionBtn(SVG_X, {
    label: 'Delete',
    detail: msg.received ? 'Removes it here only — their copy is untouched.' : undefined,
  }, true, () => {
    if (!composer) return;
    composer.optimistic = composer.optimistic.filter(m => m.id !== msg.id);
    if (onDeleteMessageCb) onDeleteMessageCb({ ...composer.ref, messageId: msg.id });
    row.remove();
  }));
  row.appendChild(acts);
  return row;
}

function startEdit(row, body, msg) {
  // Held for the duration so a background refresh (the panel re-broadcasts on every
  // change, including someone else's) can't rebuild the list out from under the
  // half-rewritten message.
  composer.editing = msg.id;
  const ta = document.createElement('textarea');
  ta.value = msg.text;
  ta.style.cssText =
    `display:block;width:100%;min-height:44px;resize:vertical;border:none;border-radius:6px;padding:6px 8px;` +
    `background:${COLORS.active};font:${SIZE.base}/18px ${FONT.sans};color:${COLORS.fg};outline:none;box-sizing:border-box`;
  body.replaceChildren(ta);
  ta.focus();
  ta.setSelectionRange(ta.value.length, ta.value.length);

  const commit = () => {
    const text = ta.value.trim();
    if (!composer) return;
    composer.editing = null;
    if (text && text !== msg.text) {
      msg.text = text;
      const local = composer.optimistic.find(m => m.id === msg.id);
      if (local) local.text = text;
      if (onEditMessageCb) onEditMessageCb({ ...composer.ref, messageId: msg.id, text });
    }
    renderThread();
  };
  ta.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commit(); }
    else if (e.key === 'Escape') { e.preventDefault(); composer.editing = null; renderThread(); }
  });
}

function editRow(edit) {
  const row = document.createElement('div');
  row.className = 'awd-msg';
  if (edit.received) row.dataset.received = '1';

  const body = document.createElement('div');
  body.style.cssText = 'flex:1;min-width:0';

  // An edit is data, so mono. Built node-by-node rather than as a template string —
  // property/value come from the page (or a pasted review) and must never be markup.
  const line = document.createElement('div');
  line.style.cssText = `font:${SIZE.sm}/1.5 ${FONT.mono};color:${COLORS.fg};word-break:break-word`;
  const prop = document.createElement('span');
  prop.textContent = edit.property + ' ';
  const before = document.createElement('span');
  before.textContent = edit.before || '—';
  before.style.cssText = `color:${COLORS.label};text-decoration:line-through`;
  const arrow = document.createElement('span');
  arrow.textContent = ' → ';
  arrow.style.cssText = `color:${COLORS.muted}`;
  const after = document.createElement('span');
  after.textContent = edit.after;
  line.append(prop, before, arrow, after);

  body.appendChild(line);
  body.appendChild(metaLine(edit));
  row.appendChild(body);

  // An edit sits in the thread alongside the comments, so it needs the same handle on it.
  // Without this the only way to drop one was the changes popover — the thread would show
  // you a change you couldn't take back from where you were reading it.
  //
  // No Edit button to match messageRow's: an edit's value is changed by editing the
  // element, not by retyping the record. Deleting is the one thing that belongs here.
  const acts = document.createElement('div');
  acts.className = 'awd-msg-acts';
  acts.appendChild(actionBtn(SVG_X, {
    label: 'Delete this change',
    detail: 'Drops the proposed value — the page itself is not touched.',
  }, true, () => {
    if (!composer) return;
    if (onDeleteEditCb) onDeleteEditCb({ ...composer.ref, property: edit.property });
    row.remove();
  }));
  row.appendChild(acts);
  return row;
}

// The panel is the source of truth: whenever it re-broadcasts the records, refresh an
// open composer so replies from elsewhere (and freshly-imported messages) appear, and
// so optimistic copies of landed messages drop out.
export function refreshComposerThread(records) {
  if (!composer) return;
  composer.record = (records || []).find(r => recordKey(r) === composer.key) || null;
  const landed = new Set(threadOf(composer.record).map(m => m.id));
  composer.optimistic = composer.optimistic.filter(m => !landed.has(m.id));
  renderThread();
}

function closeComposer() {
  if (!composer) return;
  // Stash whatever wasn't sent, so closing never loses typing.
  const draft = composer.ta ? composer.ta.value : '';
  if (draft.trim()) drafts.set(composer.key, draft);
  else drafts.delete(composer.key);
  if (composer.onDoc) document.removeEventListener('mousedown', composer.onDoc, true);
  if (composer.hl) composer.hl.remove();
  composer.root.remove();
  composer = null;
}

// ---- shared bits ----

function positionCard(root, element) {
  const r = element.getBoundingClientRect();
  const cw = root.offsetWidth || CARD_WIDTH;
  const ch = root.offsetHeight || 100;
  let left = r.right + 8;
  let top = r.top;
  if (left + cw > window.innerWidth) left = Math.max(8, r.left - cw - 8);
  if (top + ch > window.innerHeight) top = Math.max(8, window.innerHeight - ch - 8);
  if (top < 8) top = 8;
  root.style.left = `${left}px`;
  root.style.top = `${top}px`;
}
