import { describe, it, expect } from 'vitest';
import { isStray, spacingStrays, strayCount } from './strayDetector.js';

// The detector was already right. The panel called it on the wrong things: `LayoutCell`
// ran `isStray` on whatever it was handed, including **Radius** — flagging a 10px radius
// as an off-grid spacing value — while the box model, where the genuinely off-grid padding
// and margin numbers live, never checked at all. Both directions of failure on one screen.
//
// These tests pin the boundary, so the next caller can see what the function is for.

const styles = (over = {}) => ({
  spacing: {
    padding: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
    margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
  },
  layout: { gap: null },
  ...over,
});

describe('isStray — spacing off the 4px base grid', () => {
  it('flags a number that is not a multiple of the base', () => {
    expect(isStray('18px')).toBe(true);
    expect(isStray('10px')).toBe(true);
  });

  it('passes a number on the grid, zero included', () => {
    expect(isStray('16px')).toBe(false);
    expect(isStray('0px')).toBe(false);
  });

  // A percentage, `auto` or `none` has no relationship to a pixel grid, so flagging it
  // would be a judgement rather than a fact — and the panel may say *off the 4px grid*
  // but never *wrong* (D53).
  it('never flags a value that is not a length', () => {
    expect(isStray('auto')).toBe(false);
    expect(isStray('50%')).toBe(false);
    expect(isStray(null)).toBe(false);
    expect(isStray(undefined)).toBe(false);
  });
});

describe('spacingStrays — padding, margin and gap, and nothing else', () => {
  it('reports each off-grid side where it appears', () => {
    const found = spacingStrays(styles({
      spacing: {
        padding: { top: '10px', right: '18px', bottom: '10px', left: '18px' },
        margin: { top: '0px', right: '0px', bottom: '24px', left: '0px' },
      },
      layout: { gap: null },
    }));
    expect(found).toEqual([
      { area: 'padding', side: 'top', value: '10px' },
      { area: 'padding', side: 'right', value: '18px' },
      { area: 'padding', side: 'bottom', value: '10px' },
      { area: 'padding', side: 'left', value: '18px' },
    ]);
  });

  it('reads both axes of a gap', () => {
    const found = spacingStrays(styles({ layout: { gap: '7px 16px' } }));
    expect(found).toEqual([{ area: 'gap', side: 'row', value: '7px' }]);
  });

  // Radius is shape, not spacing — the same distinction D56 makes when it keeps the
  // corner numbers neutral while the padding and margin numbers carry their box's colour.
  it('does not look at radius at all', () => {
    const found = spacingStrays({ ...styles(), border: { radius: '10px' } });
    expect(found).toEqual([]);
  });

  it('survives a degraded element with no spacing', () => {
    expect(spacingStrays({})).toEqual([]);
    expect(spacingStrays(null)).toEqual([]);
  });
});

describe('strayCount — a symmetric off-grid padding is one problem, not four', () => {
  it('collapses to distinct area and value pairs', () => {
    expect(strayCount(styles({
      spacing: {
        padding: { top: '10px', right: '10px', bottom: '10px', left: '10px' },
        margin: { top: '0px', right: '0px', bottom: '24px', left: '0px' },
      },
      layout: { gap: null },
    }))).toBe(1);
  });
});
