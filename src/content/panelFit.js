// Whether the awwditing panel fits beside the page, or has to stand down.
//
// The panel is docked inside the viewport it is reviewing, so on a narrow screen it
// stops being a panel beside the page and becomes a panel *on top of* it. At 390px a
// 300px panel covers 83% of what you are trying to look at, which is worse than not
// having it — you would be closing it to see anything, on every selection.
//
// So below a width it does not open at all. The rest of awwdits keeps working:
// hovering still highlights, measure still measures, and comments still land. Those
// are the parts that read the page rather than sitting on it.
//
// The number is derived rather than chosen, so it moves when the panel's own geometry
// moves instead of drifting out of date silently.

export const PANEL_WIDTH = 300;   // matches the container in content-script.js
export const PANEL_GUTTER = 24;   // its right offset, mirrored as breathing room on the left

// What has to be left over for the page to still be worth reviewing. Narrower than this
// and you are looking at the panel with a page beside it, not the other way round.
export const MIN_PAGE_WIDTH = 512;

export const MIN_VIEWPORT = PANEL_WIDTH + PANEL_GUTTER * 2 + MIN_PAGE_WIDTH; // 860

// Phones and portrait tablets fall below this; a landscape tablet and every laptop
// clear it. That is the intended line — "mobile, and maybe small tablet".
export function panelFitsAt(viewportWidth) {
  // `null` has to be rejected before Number(), which turns it into a perfectly finite 0
  // and would read as the narrowest possible screen — failing closed on missing data,
  // which is the opposite of what this should do.
  if (viewportWidth == null) return true;
  const w = Number(viewportWidth);
  if (!Number.isFinite(w)) return true; // unknown width: never withhold the panel on a guess
  return w >= MIN_VIEWPORT;
}
