// The one modal in page context.
//
// Two surfaces need the same card — taking a review in (pasteReview.js) and confirming the
// one irreversible thing the panel does (confirmDialog.js) — and in Figma they ARE the same
// card: 440px and 360px wide, everything else identical down to the 2px lift on the actions
// row. Drawing it twice is how the overlays reached 43 colours the first time, so it is
// drawn here once and both callers fill it in.
//
// What this owns: the scrim, the card, the head, the actions row, the three button ranks,
// Escape, the backdrop click, and where focus lands. What it does NOT own is any content —
// callers append into `body` and add their own buttons.
//
// Rendering only. Nothing here decides anything, which is the rule for every file under
// src/content/ (vitest runs in node, so none of it can be unit-tested).
import { COLORS, FONT, SIZE, SURFACE, ensureOverlayFonts } from './overlayTokens.js';

const STYLE_ID = 'awwdits-dialog-style';
const Z = 2147483647;

// Every dialog carries this class. The changes panel watches for it: a mousedown on a
// dialog is not a click "outside the panel", even though it lands outside the panel's box.
export const DIALOG_CLASS = 'awd-dlg';

function ensureStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent =
    `.${DIALOG_CLASS} .awd-dbtn{font:${SIZE.sm} ${FONT.mono};border:1px solid ${COLORS.border};` +
      `border-radius:8px;padding:8px 14px;background:transparent;color:${COLORS.label};` +
      'cursor:pointer;transition:background .12s,color .12s,opacity .12s}' +
    `.${DIALOG_CLASS} .awd-dbtn:hover:not(:disabled){color:${COLORS.fg};background:${COLORS.hover}}` +
    // Disabled keeps its box so the actions row never reflows as a paste is parsed.
    `.${DIALOG_CLASS} .awd-dbtn:disabled{opacity:.4;cursor:default}` +
    `.${DIALOG_CLASS} .awd-dbtn-primary:not(:disabled){color:${COLORS.fg};background:${COLORS.active}}` +
    // The destructive rank deliberately does NOT get the primary fill. Cancel should be the
    // easy one — the danger ground is a warning, not an invitation.
    `.${DIALOG_CLASS} .awd-dbtn-danger{color:${COLORS.danger};background:${COLORS.dangerMuted}}` +
    `.${DIALOG_CLASS} .awd-dbtn-danger:hover:not(:disabled){color:${COLORS.danger};background:${COLORS.dangerMuted};` +
      `border-color:${COLORS.danger}}` +
    // Same ring as the panel and the toolbar (D30, D44).
    `.${DIALOG_CLASS} :focus-visible{outline:2px solid ${COLORS.focusRing};outline-offset:2px}` +
    `.${DIALOG_CLASS} button::-moz-focus-inner{border:0}`;
  document.head.appendChild(s);
}

/**
 * Build a dialog. Nothing is in the document until `mount()`.
 *
 * @param {object} spec
 * @param {number} spec.width      440 for import, 360 for confirm — the only difference
 * @param {string} spec.title      13px display
 * @param {string} spec.body       12px prose, the quieter second line
 * @param {Function} [spec.onClose] called once, however the dialog goes away
 * @returns {{root, card, content, actions, button, mount, close}}
 */
export function createDialog({ width = 440, title, body, onClose }) {
  ensureStyle();
  ensureOverlayFonts();

  const root = document.createElement('div');
  root.className = DIALOG_CLASS;
  // The scrim pushes the host page back without hiding it — you should still see the page
  // you are about to annotate.
  root.style.cssText = `position:fixed;inset:0;z-index:${Z};background:${COLORS.scrim};` +
    `display:flex;align-items:center;justify-content:center;font:${SIZE.base} ${FONT.sans};color:${COLORS.fg}`;

  const card = document.createElement('div');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.style.cssText = `${SURFACE.card}width:${width}px;max-width:calc(100vw - 32px);padding:18px;` +
    'display:flex;flex-direction:column;gap:12px';

  const head = document.createElement('div');
  head.style.cssText = 'display:flex;flex-direction:column;gap:6px';
  const h = document.createElement('div');
  h.textContent = title;
  h.style.cssText = `font:${SIZE.base} ${FONT.display}`;
  const p = document.createElement('div');
  p.textContent = body;
  p.style.cssText = `font:${SIZE.md}/1.5 ${FONT.sans};color:${COLORS.label}`;
  head.append(h, p);
  card.appendChild(head);

  // Where callers put whatever is between the head and the buttons.
  const content = document.createElement('div');
  content.style.cssText = 'display:flex;flex-direction:column;gap:12px';
  card.appendChild(content);

  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;padding-top:2px';
  card.appendChild(actions);
  root.appendChild(card);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    root.remove();
    if (onClose) onClose();
  };

  // Escape closes, a click on the scrim closes, a click on the card does not. Keydown is
  // captured and stopped so the host page's own shortcuts never see it.
  root.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  }, true);
  root.addEventListener('mousedown', (e) => { if (e.target === root) close(); });

  /** @param {'quiet'|'primary'|'danger'} kind */
  const button = (label, kind, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.className = 'awd-dbtn' + (kind === 'quiet' ? '' : ` awd-dbtn-${kind}`);
    b.addEventListener('click', onClick);
    actions.appendChild(b);
    return b;
  };

  const mount = (focusTarget) => {
    document.body.appendChild(root);
    if (focusTarget) focusTarget.focus();
  };

  return { root, card, content, actions, button, mount, close };
}
