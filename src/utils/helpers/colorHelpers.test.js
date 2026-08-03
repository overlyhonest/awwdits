import { describe, it, expect } from 'vitest';
import { compactColors } from './colorHelpers.js';

// Why this exists: every edit's `before` comes from getComputedStyle, which always answers
// in rgb(). `rgb(85, 85, 85)` is three times the width of `#555555` in a 279px column.
describe('compactColors', () => {
  it('rewrites a computed rgb() as hex', () => {
    expect(compactColors('rgb(85, 85, 85)')).toBe('#555555');
  });

  it('pads single-digit channels', () => {
    expect(compactColors('rgb(0, 10, 255)')).toBe('#000aff');
  });

  it('keeps alpha as a fourth pair', () => {
    expect(compactColors('rgba(0, 0, 0, 0.5)')).toBe('#00000080');
  });

  it('drops a fully opaque alpha rather than writing ff', () => {
    expect(compactColors('rgba(255, 255, 255, 1)')).toBe('#ffffff');
  });

  it('reads the space/slash syntax too', () => {
    expect(compactColors('rgb(17 34 51 / 0.5)')).toBe('#11223380');
    expect(compactColors('rgb(17 34 51)')).toBe('#112233');
  });

  // A shorthand carries a colour among other tokens; only the colour should move.
  it('rewrites a colour inside a longer value and leaves the rest', () => {
    expect(compactColors('1px solid rgb(0, 0, 0)')).toBe('1px solid #000000');
    expect(compactColors('rgb(255, 0, 0) 0%, rgb(0, 0, 255) 100%'))
      .toBe('#ff0000 0%, #0000ff 100%');
  });

  it('leaves a value with no colour untouched', () => {
    expect(compactColors('12px 20px')).toBe('12px 20px');
    expect(compactColors('')).toBe('');
  });

  // A wrong colour is worse than a wide one, so anything unconvertible is left verbatim.
  it('leaves fractional and out-of-range channels alone', () => {
    expect(compactColors('rgb(85.5, 0, 0)')).toBe('rgb(85.5, 0, 0)');
    expect(compactColors('rgb(300, 0, 0)')).toBe('rgb(300, 0, 0)');
    expect(compactColors('rgba(0, 0, 0, 2)')).toBe('rgba(0, 0, 0, 2)');
  });

  it('passes non-strings straight through', () => {
    expect(compactColors(undefined)).toBe(undefined);
    expect(compactColors(null)).toBe(null);
  });
});
