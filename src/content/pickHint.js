// A transient pill telling you the page is waiting for a click, shown while re-anchoring
// a note whose element is gone ("Point at element" in the changes popover).
//
// It exists because that gesture has no other affordance: the popover has to close to get
// out of the way, so without this the page would just start highlighting on hover with no
// explanation and no visible way out. Rendering only — the content script owns the mode.
//
// Top-centred rather than near the cursor: the thing you're about to click could be
// anywhere, and a pill that follows the pointer would sit on top of the target.
import { COLORS, FONT, SIZE, SURFACE, ensureOverlayFonts } from './overlayTokens.js';

const HINT_ID = 'awwdits-pick-hint';
const Z = 2147483646;

export function showPickHint(text) {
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

  const esc = document.createElement('span');
  esc.textContent = 'Esc to cancel';
  esc.style.cssText = `font:${SIZE.sm} ${FONT.mono};color:${COLORS.label};` +
    `border-left:1px solid ${COLORS.divider};padding-left:8px`;
  el.appendChild(esc);

  document.body.appendChild(el);
}

export function hidePickHint() {
  const el = document.getElementById(HINT_ID);
  if (el) el.remove();
}
