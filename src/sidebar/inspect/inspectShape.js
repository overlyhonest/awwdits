// What the awwditing panel is shaped like, decided in one place.
//
// The panel's advantage over DevTools is that it is easier to read, not that it shows
// more (D51). That makes "which rows exist" a design decision rather than a rendering
// detail — so it lives here, in a pure function, instead of being re-derived inline by
// five components that vitest cannot reach (D19).
//
// Three questions, answered once each:
//
//   1. WHICH SECTIONS EXIST. Image · Layout · Typography · Color · Surface, each only
//      when it has something in it. A section's visibility and its contents are derived
//      from the SAME list — `sectionItemCount` decides both — so the Effects bug cannot
//      come back: today Effects appears *because* overflow or transform is set and then
//      renders neither (D52).
//
//   2. WHICH ROWS ARE IN THEM. A property renders only when it has a value, and a value
//      already visible on the page or already stated elsewhere in the panel does not get
//      a row at all. `none`, `auto`, `0% 0%`, `Gap: 0px` and `Tracking: 0em` are
//      defaults, not information (D52). A link's underline is extracted and deliberately
//      gets no row — it is visible on the page. The rule holds when it is inconvenient.
//
//   3. WHETHER THE ELEMENT OWNS TEXT. It governs Typography, the contrast verdict and
//      the text swatch — one check instead of three, which is the whole of D54. The
//      answer rides in on `styles.typography`, which the extractor already gates on
//      `hasOwnText`, so there is exactly one definition of it in the product.
import { isGapContainer } from '../../utils/helpers/layoutHelpers.js';
import { compactColors } from '../../utils/helpers/colorHelpers.js';
import { isStray } from '../../utils/analyzers/strayDetector.js';
import { holdingConstraints } from '../../utils/helpers/sizeClamp.js';

/**
 * @param {object|null} styles    from extractElementStyles()
 * @param {object|null} [contrast] from checkContrast() — already gated on own text
 * @returns {{ ownsText: boolean, sections: Array<object> }}
 */
export function inspectShape(styles, contrast) {
  if (!styles) return { ownsText: false, sections: [] };

  const ownsText = !!styles.typography;

  const sections = [
    imageSection(styles),
    layoutSection(styles),
    typographySection(styles),
    colorSection(styles, contrast, ownsText),
    surfaceSection(styles),
  ].filter((section) => section && sectionItemCount(section) > 0);

  return { ownsText, sections };
}

/**
 * How many things a section would actually draw. The include/exclude decision above is
 * this function, which is why a section can never be on screen holding nothing — the
 * condition IS the content. Assert it in a test and the class of bug is closed, not the
 * instance.
 */
export function sectionItemCount(section) {
  if (!section) return 0;
  return (section.rows?.length ?? 0)
    + (section.cells?.length ?? 0)
    + (section.metrics?.length ?? 0)
    + (section.swatches?.length ?? 0)
    + (section.boxModel ? 1 : 0)
    + (section.specimen ? 1 : 0)
    + (section.hasPreview ? 1 : 0)
    + (section.contrast ? 1 : 0);
}

// ── Image ───────────────────────────────────────────────────────────────────────────
// The one panel that GREW: it was hiding the rendered size, the alt text, the radius and
// the margin behind a single dimension row that printed the source file's size as if it
// were the element's.
function imageSection(styles) {
  const image = styles.image;
  if (!image) return null;

  const rendered = sizePair(image.renderedWidth, image.renderedHeight);
  const source = sizePair(image.naturalWidth, image.naturalHeight);

  const rows = [];
  // Rendered leads: it is a fact about THIS element. The source file's size is a second
  // fact, and the panel draws no conclusion from the two — a 2× asset is correct on a
  // retina screen, so there is no external standard to judge it against (D53).
  if (rendered) rows.push({ key: 'rendered', label: 'Rendered', value: rendered });
  if (source && source !== rendered) rows.push({ key: 'source', label: 'Source', value: source });

  const alt = typeof image.alt === 'string' ? image.alt.trim() : '';
  if (alt) rows.push({ key: 'alt', label: 'Alt', value: `“${alt}”` });

  return {
    id: 'image',
    label: 'Image',
    rows,
    hasPreview: !!(image.src || image.url || image.dataUrl || image.poster || image.markup),
    image,
  };
}

// ── Layout ──────────────────────────────────────────────────────────────────────────
function layoutSection(styles) {
  const { layout, spacing, dimensions, border } = styles;
  const radius = hasRadius(border?.radius) ? border.radius : null;
  const cells = [];

  // An image is a leaf visual and the preview above it has already answered "how big",
  // so a box model would restate it. Radius and margin are the two things the preview
  // cannot show — which is why a round avatar used to read as square (audit, Phase 2.5).
  if (styles.image) {
    if (radius) cells.push({ key: 'radius', label: 'Radius', value: radius });
    const margin = edgeList(spacing?.margin);
    if (margin) cells.push({ key: 'margin', label: 'Margin', value: margin });
    return { id: 'layout', label: 'Layout', boxModel: null, cells };
  }

  // Direction and Align are gone: you can see both on the page (D52).
  if (layout?.display) cells.push({ key: 'display', label: 'Display', value: layout.display });
  // Position earns a cell when it is not static, because it changes how you read every
  // other number on the screen.
  if (layout?.position && layout.position !== 'static') {
    cells.push({ key: 'position', label: 'Position', value: layout.position });
  }
  if (isGapContainer(layout?.display) && isPositiveLength(layout?.gap)) {
    // Gap is spacing, so it can be off the grid — and it is the one spacing value with no
    // number on the box model to carry the flag for it. Radius sits in the very next cell
    // and is NOT checked: it is shape, and a 10px radius is a normal system value.
    cells.push({ key: 'gap', label: 'Gap', value: layout.gap, stray: isStray(layout.gap) });
  }
  // Radius is stated twice on purpose — spatially on the box corners and once here — and
  // never a third time in Surface (audit B1, withdrawn).
  if (radius) cells.push({ key: 'radius', label: 'Radius', value: radius });

  // A constraint only appears when it is ACTUALLY clamping — a declared `max-width` the
  // element never reaches is not information. Naming it here is what makes Edit's
  // blocked-size notice predictable rather than a surprise.
  const held = holdingConstraints(dimensions);
  if (held.length) {
    cells.push({
      key: 'held',
      label: 'Held by',
      // Wider than the other cells, and allowed to wrap: `min-height 64px` alone already
      // overruns a half-width cell, and both constraints can hold at once.
      wide: true,
      value: held.map((h) => `${h.property} ${h.value}`).join(' · '),
    });
  }

  return {
    id: 'layout',
    label: 'Layout',
    boxModel: { spacing: spacing ?? null, dimensions: dimensions ?? null, radius: border?.radius ?? null },
    cells,
  };
}

// ── Typography ──────────────────────────────────────────────────────────────────────
function typographySection(styles) {
  const type = styles.typography;
  if (!type) return null;

  const metrics = [];
  if (type.fontSize) metrics.push({ key: 'size', label: 'Size', value: type.fontSize });

  const line = lineHeightOf(type);
  if (line) metrics.push({ key: 'lineHeight', label: 'Line height', value: line.value, suffix: line.suffix });

  // Weight is gone from the grid — the specimen already says "Semi Bold · 600" (audit B7).
  // Align is gone: you can see it on the page. Tracking earns a cell only when it is set.
  const tracking = trackingOf(type);
  if (tracking) metrics.push({ key: 'tracking', label: 'Tracking', value: tracking });

  // You can see the caps on the page. You cannot see whether they were typed or
  // transformed — and that decides whether the note says *change the copy* or *remove the
  // transform*, which is a different job for a different person.
  if (type.textTransform) metrics.push({ key: 'transform', label: 'Transform', value: type.textTransform });

  return { id: 'typography', label: 'Typography', specimen: specimenOf(type), metrics };
}

function specimenOf(type) {
  const weight = type.fontWeight === 'bold' ? '700' : type.fontWeight === 'normal' ? '400' : (type.fontWeight || '400');
  return {
    family: (type.fontFamily || '').split(',')[0].replace(/['"]/g, '').trim(),
    weight,
    weightLabel: WEIGHT_NAMES[weight] || weight,
  };
}

const WEIGHT_NAMES = {
  100: 'Thin', 200: 'Extra Light', 300: 'Light', 400: 'Regular', 500: 'Medium',
  600: 'Semi Bold', 700: 'Bold', 800: 'Extra Bold', 900: 'Black',
};

// A line height is worth a ratio beside it; a font size is not. Computed values arrive
// either as px or as a unitless multiple, so normalise to px and derive the ratio.
function lineHeightOf(type) {
  const raw = type.lineHeight;
  if (!raw || raw === 'normal') return null;
  const size = parseFloat(type.fontSize);
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return null;
  if (raw.includes('px')) {
    return { value: raw, suffix: size > 0 ? `${(n / size).toFixed(1)}×` : '' };
  }
  return { value: `${Math.round(n * size)}px`, suffix: `${n.toFixed(1)}×` };
}

// Tracking is stated in em, because em is what a designer types and what a token holds —
// `getComputedStyle` only ever answers in px. `0em` is a default, so it gets no cell.
function trackingOf(type) {
  const raw = type.letterSpacing;
  if (!raw || raw === 'normal') return null;
  const px = parseFloat(raw);
  const size = parseFloat(type.fontSize);
  if (!Number.isFinite(px) || !(size > 0)) return null;
  const em = px / size;
  const label = `${em.toFixed(2)}em`;
  return label === '0.00em' || label === '-0.00em' ? null : label;
}

// ── Color ───────────────────────────────────────────────────────────────────────────
function colorSection(styles, contrast, ownsText) {
  const colors = styles.colors;
  const swatches = [];

  // `getComputedStyle().color` always resolves, so gating only on "is it a colour" drew a
  // swatch labelled *text* on a card, a modal and an input (D54). Two things genuinely
  // paint with it: an element that owns text, and an SVG, whose fill resolves from
  // currentColor — which is the one value you would comment on for an icon.
  const paintsWithColor = ownsText || styles.image?.type === 'svg';
  if (paintsWithColor && isRelevantColor(colors?.colorHex)) {
    swatches.push({
      key: 'text',
      hex: colors.colorHex,
      role: roleOf(contrast?.textToken, colors?.colorToken, ownsText ? 'text' : 'icon'),
    });
  }

  // The element's OWN background, not the one `checkContrast` resolved by walking up the
  // tree — an inherited colour is not this element's. Pure black is a real background;
  // it used to be excluded by name.
  if (isRelevantColor(colors?.backgroundColorHex)) {
    swatches.push({
      key: 'background',
      hex: colors.backgroundColorHex,
      role: roleOf(contrast?.bgToken, colors?.backgroundToken, 'background'),
    });
  }

  // The only judgement the panel makes, because WCAG is a standard outside the product
  // (D53) — and it comes from the grade the checker already computed, which is the one
  // thing that knows the font was 15px semibold and so never large text.
  const verdict = ownsText && contrast
    ? { ratio: contrast.ratio, ratioLabel: contrast.ratioLabel, textColor: contrast.textColor, bgColor: contrast.bgColor, grade: contrast.grade, isLargeText: contrast.isLargeText }
    : null;

  return { id: 'color', label: 'Color', swatches, contrast: verdict };
}

// A value with no token under it is the finding — absence does the work, which is why the
// CSS-variable list could be deleted rather than rehoused (Phase 4).
function roleOf(...candidates) {
  for (const candidate of candidates) {
    if (candidate) return String(candidate).replace(/^--/, '');
  }
  return null;
}

// ── Surface ─────────────────────────────────────────────────────────────────────────
// Background, Border and Effects were three headers spending thirteen rows to carry four
// real values on an ordinary button. They are one idea — what is drawn on the box.
function surfaceSection(styles) {
  const rows = [];

  const border = borderLine(styles.border);
  if (border) rows.push({ key: 'border', label: 'Border', value: border });

  const backgroundImage = styles.background?.backgroundImage;
  if (backgroundImage) {
    if (!backgroundImage.includes('url(')) {
      // Full value. It was cut at 50 characters, which dropped two of four colour stops —
      // and Copy took the truncated string.
      rows.push({ key: 'gradient', label: 'Gradient', value: compactColors(backgroundImage) });
    } else if (styles.image?.type !== 'background-image') {
      // When the URL resolved, the Image section is already showing it, preview and all.
      rows.push({ key: 'image', label: 'Image', value: backgroundImage });
    }
  }

  // Size and Position live in the Image section, where the preview is. `auto` and
  // `0% 0%` are defaults and appear nowhere (audit C4, reversed).
  const effects = styles.effects ?? {};
  if (effects.boxShadow) rows.push({ key: 'shadow', label: 'Shadow', value: formatShadow(effects.boxShadow) });
  if (effects.overflow) rows.push({ key: 'overflow', label: 'Overflow', value: effects.overflow });
  if (effects.transform) rows.push({ key: 'transform', label: 'Transform', value: effects.transform });
  if (effects.opacity) rows.push({ key: 'opacity', label: 'Opacity', value: effects.opacity });

  return { id: 'surface', label: 'Surface', rows };
}

// Width, style and colour are one sentence — "1px solid #C4187A" — not three rows.
export function borderLine(border) {
  if (!border) return null;
  const widths = [border.topWidth, border.rightWidth, border.bottomWidth, border.leftWidth];
  if (!widths.some((w) => w && parseFloat(w) > 0)) return null;

  const width = uniform(widths) ?? widths.map((w) => w || '0').join(' ');
  const style = uniform([border.topStyle, border.rightStyle, border.bottomStyle, border.leftStyle]);
  const color = border.colorHex && border.colorHex !== 'transparent' ? border.colorHex : null;

  return [width, style, color].filter(Boolean).join(' ');
}

/**
 * A shadow the way it would be typed, not the way `getComputedStyle` answers.
 *
 * The panel used to cut at the first `)` — `rgba(230, 32, 140, 0.35) 0px 2px 8px 0px`
 * rendered as the colour alone, so the offsets, blur and spread (the half a designer
 * inspects a shadow FOR) were gone, and Copy took the truncated string. Keeping the raw
 * value instead overflows a 320px panel, so it is reordered rather than trimmed: colour
 * last as hex, a zero spread dropped, a zero offset unitless. Nothing is lost.
 */
export function formatShadow(value) {
  if (!value) return null;
  return splitList(value).map(formatOneShadow).filter(Boolean).join(', ');
}

function formatOneShadow(shadow) {
  const tokens = compactColors(shadow).trim().split(/\s+/).filter(Boolean);
  const inset = tokens.some((t) => t === 'inset');
  const rest = tokens.filter((t) => t !== 'inset');

  const colorIndex = rest.findIndex((t) => t.startsWith('#') || !/^-?[\d.]/.test(t));
  const color = colorIndex === -1 ? null : rest[colorIndex].toUpperCase();
  const lengths = rest.filter((_, i) => i !== colorIndex);

  // A fourth length is the spread; zero is the default and says nothing.
  if (lengths.length === 4 && parseFloat(lengths[3]) === 0) lengths.pop();

  const parts = lengths.map((l) => (parseFloat(l) === 0 ? '0' : l));
  if (inset) parts.unshift('inset');
  if (color) parts.push(color);
  return parts.join(' ');
}

// Split on top-level commas only — `rgba(0, 0, 0, .3) 0 1px 2px` has commas of its own.
function splitList(value) {
  const out = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (ch === ',' && depth === 0) { out.push(value.slice(start, i)); start = i + 1; }
  }
  out.push(value.slice(start));
  return out.map((s) => s.trim()).filter(Boolean);
}

// ── Small shared predicates ─────────────────────────────────────────────────────────

function isRelevantColor(hex) {
  return !!hex && hex !== 'transparent' && !hex.includes('rgba(0, 0, 0, 0)');
}

function isPositiveLength(value) {
  return !!value && parseFloat(value) > 0;
}

export function hasRadius(value) {
  if (!value) return false;
  return value.split(/\s+/).some((part) => parseFloat(part) > 0 || part.includes('%'));
}

function uniform(values) {
  return values.every((v) => v && v === values[0]) ? values[0] : null;
}

// "40 × 40" — both facts, no unit. Rendered arrives as "40px" strings, source as numbers.
function sizePair(width, height) {
  const w = round(width);
  const h = round(height);
  return w != null && h != null ? `${w} × ${h}` : null;
}

function round(value) {
  const n = parseFloat(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

// "0 12 0 0", top-right-bottom-left, or null when every side is zero.
function edgeList(edges) {
  if (!edges) return null;
  const sides = ['top', 'right', 'bottom', 'left'].map((side) => {
    const n = parseFloat(edges[side]);
    return Number.isFinite(n) ? Math.round(n) : 0;
  });
  return sides.some((n) => n !== 0) ? sides.join(' ') : null;
}
