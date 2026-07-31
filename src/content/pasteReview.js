// Paste-a-review dialog (vanilla DOM, PAGE context, dark chrome) — the way a review
// copied from someone else's awwdits gets in.
//
// Why a paste BOX and not a clipboard read: reading the clipboard programmatically
// needs the `clipboardRead` permission, which forces a Chrome Web Store re-review and
// shows every existing user a "Read data you copy and paste" warning. A focused
// textarea costs one ⌘V and no permission at all.
//
// Rendering + wiring only. Every decision lives in pure, tested code:
// `decodeReview` / `summarize` (reviewPayload.js) parse and describe the payload,
// `mergeReview` (recordOps.js) merges it. This file must stay logic-free — vitest runs
// in `node`, so nothing here can be unit-tested.
import { COLORS, ACCENT, FONT, SIZE, SURFACE, ensureOverlayFonts } from './overlayTokens.js';
import { decodeReview, summarize } from '../sidebar/notes/reviewPayload.js';

const ROOT_ID = 'awwdits-paste-review';
const STYLE_ID = 'awwdits-paste-review-style';
const Z = 2147483647;

let root = null, opts = {}, lastResult = null;

export function initPasteReview(o = {}) {
  opts = o;
  return { open, close, isOpen: () => !!root };
}

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent =
    `#${ROOT_ID} .awd-btn{font:${SIZE.sm} ${FONT.mono};border:1px solid ${COLORS.border};border-radius:8px;` +
      `padding:8px 14px;background:transparent;color:${COLORS.label};cursor:pointer;` +
      'transition:background .12s,color .12s,opacity .12s}' +
    `#${ROOT_ID} .awd-btn:hover:not(:disabled){color:${COLORS.fg};background:${COLORS.hover}}` +
    `#${ROOT_ID} .awd-btn:disabled{opacity:.4;cursor:default}` +
    `#${ROOT_ID} .awd-btn-primary:not(:disabled){color:${COLORS.fg};background:${COLORS.active}}` +
    `#${ROOT_ID} textarea::placeholder{color:${COLORS.muted}}`;
  document.head.appendChild(s);
}

function open() {
  close();
  ensureStyle();
  ensureOverlayFonts();

  root = document.createElement('div');
  root.id = ROOT_ID;
  // The scrim pushes the host page back without hiding it — you should still see the
  // page you're about to annotate.
  root.style.cssText = `position:fixed;inset:0;z-index:${Z};background:${COLORS.scrim};` +
    `display:flex;align-items:center;justify-content:center;font:${SIZE.base} ${FONT.sans};color:${COLORS.fg}`;

  const card = document.createElement('div');
  card.style.cssText = `${SURFACE.card}width:440px;max-width:calc(100vw - 32px);padding:18px`;

  const title = document.createElement('div');
  title.textContent = 'Paste a review';
  title.style.cssText = `font:${SIZE.base} ${FONT.display};margin-bottom:6px`;
  card.appendChild(title);

  const hint = document.createElement('div');
  hint.textContent = 'Paste the whole message someone sent you — including its last line. Their comments and proposed edits land on this page.';
  hint.style.cssText = `font:${SIZE.md}/1.5 ${FONT.sans};color:${COLORS.label};margin-bottom:12px`;
  card.appendChild(hint);

  const ta = document.createElement('textarea');
  ta.placeholder = 'Paste here (⌘V)';
  ta.spellcheck = false;
  ta.style.cssText =
    'display:block;width:100%;height:128px;resize:vertical;border:none;border-radius:8px;padding:10px 12px;' +
    `background:${COLORS.active};font:${SIZE.sm}/1.5 ${FONT.mono};color:${COLORS.fg};outline:none;box-sizing:border-box`;
  card.appendChild(ta);

  const status = document.createElement('div');
  // pre-line: the ok-state can carry a second line (the quiet origin note).
  status.style.cssText = `font:${SIZE.md}/1.5 ${FONT.sans};color:${COLORS.label};margin-top:10px;min-height:18px;white-space:pre-line`;
  card.appendChild(status);

  // Reserved for the one warning worth interrupting for: a review for a DIFFERENT path.
  // A different origin (staging vs localhost) is the normal case and stays in `status`.
  const warn = document.createElement('div');
  warn.style.cssText = `display:none;font:${SIZE.md}/1.5 ${FONT.sans};color:${ACCENT.warning};` +
    `background:${ACCENT.warningMuted};border-radius:8px;padding:8px 10px;margin-top:8px`;
  card.appendChild(warn);

  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;margin-top:14px';
  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button'; cancelBtn.className = 'awd-btn'; cancelBtn.textContent = 'Cancel';
  const importBtn = document.createElement('button');
  importBtn.type = 'button'; importBtn.className = 'awd-btn awd-btn-primary'; importBtn.textContent = 'Import';
  importBtn.disabled = true;
  actions.append(cancelBtn, importBtn);
  card.appendChild(actions);

  root.appendChild(card);
  document.body.appendChild(root);

  // Async because decoding decompresses. Every keystroke re-parses, so a slow decode
  // could land out of order — `seq` makes sure only the newest result is rendered.
  let seq = 0;
  const parse = async () => {
    const text = ta.value;
    const mine = ++seq;
    lastResult = null;
    warn.style.display = 'none';
    if (!text.trim()) { status.textContent = ''; importBtn.disabled = true; return; }

    const res = await decodeReview(text);
    if (mine !== seq) return;   // a later keystroke already superseded this one
    if (!res.ok) {
      status.textContent = REASONS[res.reason] || REASONS.default;
      status.style.color = COLORS.label;
      importBtn.disabled = true;
      return;
    }

    const s = summarize(res.payload, opts.getUrl ? opts.getUrl() : '');
    lastResult = res.payload;
    status.style.color = COLORS.fg;
    status.textContent = s.notes
      ? `${count(s.notes, 'note')} · ${count(s.messages, 'comment')} · ${count(s.edits, 'style edit')} — from ${short(s.url)}`
      : 'That review is empty — there is nothing to import.';
    importBtn.disabled = !s.notes;

    if (s.mismatch === 'origin') {
      // Expected, not alarming: the designer reviewed staging, you're on localhost.
      status.textContent += `\nReviewed on ${short(s.url)} — importing onto ${short(s.currentUrl)}.`;
    } else if (s.mismatch === 'path') {
      warn.textContent = `This review is for ${path(s.url)} — you're on ${path(s.currentUrl)}. Pins may not line up.`;
      warn.style.display = 'block';
    }
  };

  const doImport = () => {
    if (!lastResult || importBtn.disabled) return;
    const payload = lastResult;
    close();
    if (opts.onImport) opts.onImport(payload);
  };

  ta.addEventListener('input', parse);
  // `paste` fires before the value updates, so read it on the next tick.
  ta.addEventListener('paste', () => setTimeout(parse, 0));
  cancelBtn.addEventListener('click', close);
  importBtn.addEventListener('click', doImport);
  // Enter must stay a newline — the payload is multi-line and gets pasted, not typed.
  root.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); doImport(); }
  }, true);
  root.addEventListener('mousedown', (e) => { if (e.target === root) close(); });

  ta.focus();
}

const REASONS = {
  'not-found': 'No awwdits review found in that text. Paste the whole message, including its last line.',
  // Covers both directions — a newer awwdits, and the older uncompressed format that
  // only ever existed in development builds. Either way the fix is the same.
  'bad-version': 'This review was made by a different version of awwdits. Ask for it to be copied again from the page.',
  default: 'That review looks damaged — it may have been cut short. Ask for the message again.',
};

function count(n, noun) { return `${n} ${noun}${n === 1 ? '' : 's'}`; }

// Hostname + path, without the scheme — the scheme is never the interesting part and
// eats width in a 440px card.
function short(url) {
  try { const u = new URL(url); return u.host + (u.pathname === '/' ? '' : u.pathname); }
  catch { return url || 'an unknown page'; }
}
function path(url) {
  try { return new URL(url).pathname; }
  catch { return url || '/'; }
}

function close() {
  if (!root) return;
  root.remove();
  root = null;
  lastResult = null;
}
