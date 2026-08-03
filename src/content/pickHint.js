// The one transient pill, top-centre. Two things use it, and they are the same shape of
// message: the page has entered a state you did not open a surface for.
//
//   `showPickHint` — the page is waiting for a click, while re-anchoring a note whose
//   element is gone ("Point at element"). It exists because that gesture has no other
//   affordance: the popover has to close to get out of the way, so without this the page
//   would just start highlighting on hover with no explanation and no visible way out.
//
//   `showNotice` — something already happened, and the surface that would have said so is
//   not the one you are looking at. An import that rewrites eleven properties across the
//   page cannot announce itself with a bumped chip count.
//
// Rendering only — the content script owns the mode. Top-centred rather than near the
// cursor: the thing you're about to click could be anywhere, and a pill that follows the
// pointer would sit on top of the target.
import { COLORS, FONT, SIZE, SURFACE, ensureOverlayFonts } from './overlayTokens.js';

const HINT_ID = 'awwdits-pick-hint';
const Z = 2147483646;

export function showPickHint(text) {
  return pill(text, 'Esc to cancel');
}

/**
 * The same pill, reporting rather than asking.
 *
 * `dismissAfter` because there is nothing to cancel and nothing to click: a report that
 * needs dismissing is a dialog, and this is not one.
 */
export function showNotice(text, { detail = null, dismissAfter = 4200 } = {}) {
  const el = pill(text, detail);
  if (dismissAfter) setTimeout(() => { if (el.isConnected) el.remove(); }, dismissAfter);
  return el;
}

function pill(text, trailing) {
  hidePickHint();
  ensureOverlayFonts();
  const el = document.createElement('div');
  el.id = HINT_ID;
  el.style.cssText = `${SURFACE.card}position:fixed;z-index:${Z + 2};top:18px;left:50%;transform:translateX(-50%);` +
    `padding:9px 14px;border-radius:10px;display:flex;align-items:center;gap:8px;pointer-events:none;` +
    `font:${SIZE.md} ${FONT.sans};color:${COLORS.fg};white-space:nowrap`;

  const main = document.createElement('span');
  main.textContent = text;
  el.appendChild(main);

  if (trailing) {
    const aside = document.createElement('span');
    aside.textContent = trailing;
    aside.style.cssText = `font:${SIZE.sm} ${FONT.mono};color:${COLORS.label};` +
      `border-left:1px solid ${COLORS.divider};padding-left:8px`;
    el.appendChild(aside);
  }

  document.body.appendChild(el);
  return el;
}

export function hidePickHint() {
  const el = document.getElementById(HINT_ID);
  if (el) el.remove();
}
