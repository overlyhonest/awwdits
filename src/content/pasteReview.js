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
import { COLORS, ACCENT, FONT, SIZE } from './overlayTokens.js';
import { createDialog } from './dialog.js';
import { decodeReview, summarize } from '../sidebar/notes/reviewPayload.js';

const STYLE_ID = 'awwdits-paste-review-style';

let dialog = null, opts = {}, lastResult = null;

export function initPasteReview(o = {}) {
  opts = o;
  return { open, close, isOpen: () => !!dialog };
}

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  // `label`, not `muted`, against the Figma paint. The placeholder is 11px text and the
  // rule for text under ~14px has no exception for placeholders (D25) — on the raised
  // input surface `muted` measures 2.19:1, under even the 3:1 non-text floor. `label`
  // reaches 4.01:1 there, which is the best available without inventing a token.
  s.textContent = `#awwdits-paste-field::placeholder{color:${COLORS.label}}`;
  document.head.appendChild(s);
}

function open() {
  close();
  ensureStyle();

  dialog = createDialog({
    width: 440,
    title: 'Paste a review',
    body: 'Paste the whole message someone sent you — including its last line. Their comments and proposed edits land on this page.',
    onClose: () => { dialog = null; lastResult = null; },
  });
  const { content } = dialog;

  const ta = document.createElement('textarea');
  ta.id = 'awwdits-paste-field';
  ta.placeholder = 'Paste here (⌘V)';
  ta.spellcheck = false;
  ta.style.cssText =
    'display:block;width:100%;height:128px;resize:vertical;border:none;border-radius:8px;padding:10px 12px;' +
    `background:${COLORS.active};font:${SIZE.sm}/1.5 ${FONT.mono};color:${COLORS.fg};outline:none;box-sizing:border-box`;
  content.appendChild(ta);

  const status = document.createElement('div');
  // The line holds its height when empty, so the card does not resize on the first
  // keystroke. pre-line: the ok-state can carry a second line (the quiet origin note).
  status.style.cssText = `font:${SIZE.md}/1.5 ${FONT.sans};color:${COLORS.label};min-height:18px;white-space:pre-line`;
  content.appendChild(status);

  // Reserved for the one warning worth interrupting for: a review for a DIFFERENT path.
  // A different origin (staging vs localhost) is the normal case and stays in `status`.
  const warn = document.createElement('div');
  warn.style.cssText = `display:none;font:${SIZE.md}/1.5 ${FONT.sans};color:${ACCENT.warning};` +
    `background:${ACCENT.warningMuted};border-radius:8px;padding:8px 10px`;
  content.appendChild(warn);

  dialog.button('Cancel', 'quiet', () => close());
  const importBtn = dialog.button('Import', 'primary', () => doImport());
  // Disabled but present from the start: it keeps its box, so the actions row never
  // reflows as a paste is parsed.
  importBtn.disabled = true;
  const root = dialog.root;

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
  // Escape and the scrim are the dialog's own. Enter must stay a newline here — the
  // payload is multi-line and gets pasted, not typed — so only ⌘↵ submits.
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); doImport(); }
  }, true);

  // Focus the field, not a button: the whole dialog exists for one ⌘V.
  dialog.mount(ta);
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
  if (dialog) dialog.close();   // onClose clears `dialog` and `lastResult`
}
