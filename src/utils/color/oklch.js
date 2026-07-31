// OKLCH → sRGB, and the CSS formatter every design token goes through.
//
// Why this file exists: the palette is authored in OKLCH so that a ramp is a ramp —
// lock hue and chroma, move L, and the steps are perceptually even. Hand-picked hex
// can't do that. The old chrome ramp held hue steady at ~286 but let chroma wander
// 0.0034 → 0.0087 with no pattern, which is exactly the kind of drift you cannot see
// but can measure.
//
// The danger of authoring in OKLCH is that a typo produces a valid colour. `0.393` and
// `0.939` are both legal and only one is right, and no reviewer catches that by eye.
// So every token's converted sRGB is locked by a test (see overlayTokens.test.js) —
// change a number and the suite tells you the exact hex you moved from and to.
//
// Pure: no DOM, no CSS parsing. Runs in the vitest node environment.

const clamp01 = (n) => (n < 0 ? 0 : n > 1 ? 1 : n);

/** Linear-light channel → sRGB gamma-encoded, 0–1. */
function encode(c) {
  return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

/** sRGB gamma-encoded 0–255 → linear-light 0–1. */
function decode(c8) {
  const c = c8 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/**
 * OKLCH → sRGB. Returns channels 0–255 plus whether the colour actually fits in sRGB.
 * `inGamut` is false when any channel needed clamping — a token that reports false is
 * not the colour it claims to be, so the token test treats it as a failure.
 */
export function oklchToRgb(L, C, H) {
  const h = (H * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const raw = [
    +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];

  const inGamut = raw.every((c) => c >= -1e-4 && c <= 1 + 1e-4);
  const [r, g, bl] = raw.map((c) => Math.round(encode(clamp01(c)) * 255));
  return { r, g, b: bl, inGamut };
}

/** OKLCH → `#rrggbb`. Used by tests to lock a token's rendered value. */
export function oklchToHex(L, C, H) {
  const { r, g, b } = oklchToRgb(L, C, H);
  return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('');
}

/**
 * The CSS string a token becomes. Alpha is omitted when opaque so the common case
 * stays readable: `oklch(0.298 0.006 286)`.
 *
 * Needs Chrome 111+ — see `minimum_chrome_version` in manifest.json.
 */
export function oklch(L, C, H, alpha = 1) {
  const base = `${+L.toFixed(4)} ${+C.toFixed(4)} ${+H.toFixed(2)}`;
  return alpha >= 1 ? `oklch(${base})` : `oklch(${base} / ${+alpha.toFixed(3)})`;
}

/** Relative luminance of a `#rrggbb` string, per WCAG 2.x. */
export function luminance(hex) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => decode(parseInt(h.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two `#rrggbb` strings. */
export function contrast(hexA, hexB) {
  const a = luminance(hexA);
  const b = luminance(hexB);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** Contrast between two OKLCH triples, without going via hex by hand. */
export function contrastOklch(tripleA, tripleB) {
  return contrast(oklchToHex(...tripleA), oklchToHex(...tripleB));
}
