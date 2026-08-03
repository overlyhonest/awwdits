import { describe, it, expect } from 'vitest';
import { panelFitsAt, MIN_VIEWPORT, PANEL_WIDTH, PANEL_GUTTER, MIN_PAGE_WIDTH } from './panelFit.js';

describe('panelFitsAt', () => {
  it('withholds the panel on a phone', () => {
    expect(panelFitsAt(390)).toBe(false);  // iPhone
    expect(panelFitsAt(430)).toBe(false);  // large phone
  });

  it('withholds it on a portrait tablet', () => {
    expect(panelFitsAt(768)).toBe(false);  // iPad portrait
    expect(panelFitsAt(834)).toBe(false);  // iPad Air portrait
  });

  it('allows it on a landscape tablet and up', () => {
    expect(panelFitsAt(1024)).toBe(true);
    expect(panelFitsAt(1440)).toBe(true);
  });

  it('is exact at the boundary', () => {
    expect(panelFitsAt(MIN_VIEWPORT)).toBe(true);
    expect(panelFitsAt(MIN_VIEWPORT - 1)).toBe(false);
  });

  it('never withholds the panel on an unknown width', () => {
    // Failing open: a missing measurement should not silently remove the product's
    // main surface. A panel that appears when it should not is visible and fixable;
    // one that vanishes for no stated reason reads as the extension being broken.
    expect(panelFitsAt(undefined)).toBe(true);
    expect(panelFitsAt(NaN)).toBe(true);
    expect(panelFitsAt(null)).toBe(true);
  });
});

describe('the threshold', () => {
  it('is derived from the panel it describes, not picked', () => {
    // If the panel's width or gutter changes, this moves with it. That is the whole
    // point of deriving it — a hand-typed 860 would keep looking right afterwards.
    expect(MIN_VIEWPORT).toBe(PANEL_WIDTH + PANEL_GUTTER * 2 + MIN_PAGE_WIDTH);
  });

  it('leaves a page worth reviewing behind', () => {
    expect(MIN_VIEWPORT - PANEL_WIDTH - PANEL_GUTTER * 2).toBeGreaterThanOrEqual(MIN_PAGE_WIDTH);
  });
});
