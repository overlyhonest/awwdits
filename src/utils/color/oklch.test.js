// Conversion-fidelity tests. If this file passes, the numbers in overlayTokens.js mean
// what they say. If it fails, do NOT adjust the expectations to match — the conversion
// is the thing under test.
import { describe, it, expect } from 'vitest';
import { oklch, oklchToRgb, oklchToHex, contrast, luminance, contrastOklch } from './oklch.js';

describe('oklch → sRGB', () => {
  // Anchors with known answers. White and black pin the ends of the L axis; the three
  // primaries pin hue and chroma. If the matrices are ever "tidied up", these break.
  it('round-trips the achromatic anchors', () => {
    expect(oklchToHex(1, 0, 0)).toBe('#ffffff');
    expect(oklchToHex(0, 0, 0)).toBe('#000000');
  });

  it('lands on sRGB primaries within one 8-bit step', () => {
    const near = (hex, want) => {
      const to = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      const [a, b] = [to(hex), to(want)];
      return a.every((c, i) => Math.abs(c - b[i]) <= 1);
    };
    expect(near(oklchToHex(0.6280, 0.2577, 29.23), '#ff0000')).toBe(true);
    expect(near(oklchToHex(0.8664, 0.2948, 142.50), '#00ff00')).toBe(true);
    expect(near(oklchToHex(0.4520, 0.3132, 264.05), '#0000ff')).toBe(true);
  });

  it('reports out-of-gamut colours instead of silently clamping them', () => {
    expect(oklchToRgb(0.298, 0.006, 286).inGamut).toBe(true);
    // Chroma far beyond what sRGB can hold at this lightness.
    expect(oklchToRgb(0.5, 0.4, 150).inGamut).toBe(false);
  });

  it('keeps lightness monotonic — a higher L is always a lighter colour', () => {
    const L = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
    const lums = L.map((l) => luminance(oklchToHex(l, 0.006, 286)));
    for (let i = 1; i < lums.length; i++) expect(lums[i]).toBeGreaterThan(lums[i - 1]);
  });
});

describe('css formatting', () => {
  it('omits alpha when opaque', () => {
    expect(oklch(0.298, 0.006, 286)).toBe('oklch(0.298 0.006 286)');
  });

  it('emits alpha with a slash when translucent', () => {
    expect(oklch(1, 0, 0, 0.1)).toBe('oklch(1 0 0 / 0.1)');
  });

  it('trims trailing zeros so tokens stay readable', () => {
    expect(oklch(0.4, 0.0060, 286.0)).toBe('oklch(0.4 0.006 286)');
  });
});

describe('contrast', () => {
  it('matches known WCAG ratios', () => {
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 1);
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 1);
  });

  it('is symmetric', () => {
    expect(contrast('#2d2d30', '#f1f1f3')).toBeCloseTo(contrast('#f1f1f3', '#2d2d30'), 6);
  });

  it('compares OKLCH triples directly', () => {
    const bar = [0.298, 0.006, 286];
    const fg = [0.959, 0.006, 286];
    expect(contrastOklch(fg, bar)).toBeGreaterThan(12);
  });
});
