// What the Edit screen is shaped like, decided in one place.
//
// The twin of `inspectShape.js`, and for the same reason: vitest runs in `node` with no
// jsdom, so a decision made inside a component is a decision no test can reach (D19).
// Every question Edit has to answer — which sections exist, which rows are in them, what
// unit a field carries, whether a four-sided value is linked, how many rows a collapsed
// header should say it is hiding — is answered here, and the panel renders the answer.
//
// Where it deliberately differs from Inspect:
//
//   D52 DOES NOT APPLY. Inspect drops a row whose value is a default, because a row that
//   says `0px` is a row spent saying nothing. Edit's rows are controls, and a control is
//   how you *add* a value — so Padding appears at `0px` and Border appears at `0`. The
//   gate is "does this property apply to this element", never "does it have a value".
//
//   A four-sided value is ONE row. Padding, margin and radius are the same shape of
//   problem, so they get the same control (`kind: 'sides'`) and `linked` is derived from
//   whether the four sides currently match — never stored. An element that already has
//   mismatched corners therefore opens split, and touching one field can never flatten a
//   deliberate asymmetry.
import { isGapContainer } from '../../utils/helpers/layoutHelpers.js';
import { formatShadow } from '../inspect/inspectShape.js';

// Google Fonts, unchanged from the shipped editor — the font question is still open (see
// the Blocked section of edit-screen-implementation-plan.md), so the list and the request
// behind it are left exactly as they are and only the row's drawing changes.
export const FONT_FAMILIES = [
  // Sans-serif
  'Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins',
  'Source Sans 3', 'Raleway', 'Nunito', 'Oswald', 'Ubuntu', 'Noto Sans',
  'PT Sans', 'Mulish', 'Quicksand', 'DM Sans', 'Plus Jakarta Sans',
  'Outfit', 'Figtree', 'Lexend', 'Barlow', 'Work Sans',
  'Rubik', 'Karla', 'Manrope', 'IBM Plex Sans', 'Cabin',
  // Serif
  'Playfair Display', 'Merriweather', 'PT Serif', 'Lora',
  'Libre Baskerville', 'EB Garamond', 'Cormorant', 'Crimson Text',
  'Source Serif 4', 'Fraunces',
  // Monospace
  'Fira Code', 'JetBrains Mono', 'Source Code Pro', 'Roboto Mono',
  'IBM Plex Mono', 'Inconsolata', 'Space Mono',
  // Display
  'Bebas Neue', 'Abril Fatface', 'Pacifico', 'Dancing Script',
  'Lobster', 'Righteous', 'Permanent Marker', 'Satisfy',
];

export const FONT_WEIGHTS = [
  { value: '100', label: '100 — Thin' },
  { value: '200', label: '200 — Extra Light' },
  { value: '300', label: '300 — Light' },
  { value: '400', label: '400 — Regular' },
  { value: '500', label: '500 — Medium' },
  { value: '600', label: '600 — Semi Bold' },
  { value: '700', label: '700 — Bold' },
  { value: '800', label: '800 — Extra Bold' },
  { value: '900', label: '900 — Black' },
];

/**
 * @param {object|null} styles     from extractElementStyles()
 * @param {object|null} [contrast] from checkContrast() — already gated on own text
 * @returns {{ ownsText: boolean, sections: Array<object> }}
 */
export function editShape(styles, contrast) {
  if (!styles) return { ownsText: false, sections: [] };

  const ownsText = !!styles.typography;

  const sections = [
    layoutSection(styles),
    typographySection(styles),
    colourSection(styles, contrast, ownsText),
    surfaceSection(styles),
  ].filter((section) => section && sectionRowCount(section) > 0);

  return { ownsText, sections: sections.map((s) => ({ ...s, count: sectionRowCount(s) })) };
}

/**
 * How many rows a section holds — the number a collapsed header shows, and the same
 * number that decides whether the section exists at all. One function for both, so a
 * header can never promise rows the body does not draw (the Effects bug, D52).
 *
 * The contrast verdict and the read-only note are NOT rows: neither is a control, and
 * counting them would say "4" over a section holding two fields.
 */
export function sectionRowCount(section) {
  return section?.rows?.length ?? 0;
}

// ── Layout ──────────────────────────────────────────────────────────────────────────
function layoutSection(styles) {
  const { layout, spacing, dimensions, border } = styles;
  const rows = [];

  // Width and height share one row, two fields wide. In Inspect these are drawn on the
  // box model; here they are hit, and the box model is not repeated (the drawing belongs
  // to the screen where it is read).
  rows.push({
    key: 'size',
    label: 'Size',
    kind: 'pair',
    fields: [
      { key: 'width', kind: 'numeric', label: 'W', value: whole(dimensions?.width), unit: 'px', property: 'width' },
      { key: 'height', kind: 'numeric', label: 'H', value: whole(dimensions?.height), unit: 'px', property: 'height' },
    ],
  });

  rows.push(sidesRow('padding', 'Padding', edges(spacing?.padding), EDGE_LABELS, 'padding'));

  // An SVG has no box to space or round: margin collapses against nothing useful on an
  // inline replaced element and a radius clips a vector that already has its own shape.
  // One gate, three symptoms — it also removes the Colour section below (audit D3).
  if (!isSvg(styles)) {
    rows.push(sidesRow('margin', 'Margin', edges(spacing?.margin), EDGE_LABELS, 'margin'));
    rows.push(sidesRow('radius', 'Radius', corners(border?.radius), CORNER_LABELS, 'borderRadius'));
  }

  // Gap is keyed off the display type, not off the current gap — keying it off the value
  // hid the control on every container that did not already have one, which is exactly
  // the case you open the panel to fix.
  if (isGapContainer(layout?.display)) {
    rows.push({ key: 'gap', label: 'Gap', kind: 'numeric', value: tidy(layout?.gap) || '0px', unit: 'px', property: 'gap' });
  }

  return { id: 'layout', label: 'Layout', rows };
}

const EDGE_LABELS = { keys: ['top', 'right', 'bottom', 'left'], labels: ['T', 'R', 'B', 'L'] };
const CORNER_LABELS = { keys: ['tl', 'tr', 'bl', 'br'], labels: ['TL', 'TR', 'BL', 'BR'] };

/**
 * One row for a quantity with four sides.
 *
 * `linked` is derived from the values and never stored — the same rule as placeability
 * (D2). Uniform is the common case, so the common case is a single field that writes the
 * shorthand, which also keeps the change log to one entry instead of four.
 *
 * The side order IS the render order: two rows of two, so edges read `T R / B L` and
 * corners read `TL TR / BL BR`. Four across does not fit a 320px column at Data/13.
 */
function sidesRow(key, label, values, { keys, labels }, shorthand) {
  const sides = keys.map((sideKey, i) => ({
    key: sideKey,
    label: labels[i],
    value: values[i],
    property: sidePropertyOf(shorthand, sideKey),
  }));
  return {
    key,
    label,
    kind: 'sides',
    unit: 'px',
    shorthand,
    linked: isUniform(values),
    // What a link collapses to: the first side, so linking mismatched sides adopts a value
    // the user can see rather than an average nobody typed.
    value: values[0],
    sides,
  };
}

const SIDE_PROPERTIES = {
  padding: { top: 'paddingTop', right: 'paddingRight', bottom: 'paddingBottom', left: 'paddingLeft' },
  margin: { top: 'marginTop', right: 'marginRight', bottom: 'marginBottom', left: 'marginLeft' },
  borderRadius: {
    tl: 'borderTopLeftRadius', tr: 'borderTopRightRadius',
    bl: 'borderBottomLeftRadius', br: 'borderBottomRightRadius',
  },
};

function sidePropertyOf(shorthand, sideKey) {
  return SIDE_PROPERTIES[shorthand][sideKey];
}

function edges(box) {
  return ['top', 'right', 'bottom', 'left'].map((side) => normaliseLength(box?.[side]));
}

// `getComputedStyle().borderRadius` is '' whenever the corners differ, so the extractor
// hands over either one value or all four, space-separated in `tl tr br bl` order. The
// grid wants `tl tr bl br`, which is why the order is rebuilt rather than passed through.
function corners(radius) {
  const parts = String(radius || '0px').trim().split(/\s+/);
  const tl = parts[0] || '0px';
  const tr = parts[1] || tl;
  const br = parts[2] || tl;
  const bl = parts[3] || tr;
  return [tl, tr, bl, br].map(normaliseLength);
}

function normaliseLength(value) {
  const v = tidy(value);
  return v || '0px';
}

/**
 * A length the way a designer would type it.
 *
 * `getComputedStyle` answers in device pixels, so a percentage width comes back as
 * `115.234375px` — eight characters of precision nobody asked for, in a 90px field, where
 * it renders as `115.…`. Two decimals keeps a real `137.5px` and drops the noise; anything
 * that is not a plain length (`auto`, `calc(…)`, a four-value shorthand) passes through
 * untouched.
 */
export function tidy(value) {
  const raw = String(value ?? '').trim();
  const match = raw.match(/^(-?(?:\d+\.?\d*|\.\d+))([a-z%]*)$/i);
  if (!match) return raw;
  return `${parseFloat(parseFloat(match[1]).toFixed(2))}${match[2]}`;
}

// Width and height are rounded whole, matching the number Inspect prints in the middle of
// its box model. The two modes are read side by side; they cannot disagree about the size
// of the same element.
export function whole(value) {
  const n = parseFloat(value);
  if (!Number.isFinite(n)) return String(value ?? '').trim();
  return `${Math.round(n)}px`;
}

function isUniform(values) {
  return values.every((v) => v === values[0]);
}

// ── Typography ──────────────────────────────────────────────────────────────────────
function typographySection(styles) {
  const type = styles.typography;
  if (!type) return null;

  const rows = [];

  // `text` is null when the element has children — writing textContent there would delete
  // them. A form control has no children at all and its text lives in `value`, which is
  // the case a designer opens the panel for (audit D2).
  if (type.text != null) {
    rows.push({ key: 'text', label: 'Text', kind: 'text', value: type.text, property: 'text' });
  }
  if (type.placeholder != null) {
    rows.push({ key: 'placeholder', label: 'Placeholder', kind: 'text', value: type.placeholder, property: 'placeholder' });
  }

  rows.push({
    key: 'family',
    label: 'Family',
    kind: 'select',
    value: familyOf(type),
    options: FONT_FAMILIES.map((f) => ({ value: f, label: f })),
    property: 'fontFamily',
  });
  rows.push({ key: 'fontSize', label: 'Size', kind: 'numeric', value: tidy(type.fontSize), unit: 'px', property: 'fontSize' });
  rows.push({
    key: 'weight',
    label: 'Weight',
    kind: 'select',
    value: normaliseWeight(type.fontWeight),
    options: FONT_WEIGHTS,
    property: 'fontWeight',
  });
  // A unitless line-height is a ratio, not a length — appending px would change what it
  // means, so this is the one numeric field with no unit of its own.
  rows.push({ key: 'lineHeight', label: 'Line height', kind: 'numeric', value: tidy(type.lineHeight), unit: null, property: 'lineHeight' });
  // Tracking is stated and written in em, because em is what a designer types and what a
  // token holds; `getComputedStyle` only ever answers in px.
  rows.push({ key: 'tracking', label: 'Tracking', kind: 'numeric', value: trackingEm(type), unit: 'em', step: 0.01, property: 'letterSpacing' });

  return { id: 'typography', label: 'Typography', rows };
}

export function familyOf(type) {
  return (type?.fontFamily || '').split(',')[0].replace(/['"]/g, '').trim();
}

export function normaliseWeight(weight) {
  if (!weight) return '400';
  if (weight === 'bold') return '700';
  if (weight === 'normal') return '400';
  const n = parseFloat(weight);
  if (!Number.isFinite(n)) return '400';
  return String(Math.min(900, Math.max(100, Math.round(n / 100) * 100)));
}

// `normal` and an unmeasurable font size both mean "nothing set" — the field shows 0em,
// which is the value you would be starting from anyway.
export function trackingEm(type) {
  const raw = String(type?.letterSpacing ?? '').trim();
  // The field writes em, so once it has been edited the value comes back in em. Dividing
  // it by the font size a second time turned a typed `0.02em` into `0.0013em` — a value
  // shrinking every time you touched it.
  if (/em$/i.test(raw)) {
    const em = parseFloat(raw);
    return Number.isFinite(em) ? `${parseFloat(em.toFixed(3)) || 0}em` : '0em';
  }
  const px = parseFloat(type?.letterSpacing);
  const size = parseFloat(type?.fontSize);
  if (!Number.isFinite(px) || !(size > 0)) return '0em';
  const em = px / size;
  const label = `${parseFloat(em.toFixed(3))}em`;
  return label === '-0em' ? '0em' : label;
}

// ── Colour ──────────────────────────────────────────────────────────────────────────
function colourSection(styles, contrast, ownsText) {
  // A leaf visual paints itself: an <img>, a <canvas>, a <video> and an <svg> all ignore
  // `color` and `background-color` in the way the row would imply. One gate here rather
  // than three symptoms scattered down the file (audit D3).
  if (isLeafVisual(styles)) return null;

  const rows = [];

  // `getComputedStyle().color` always resolves, so a swatch gated only on "is it a colour"
  // drew a *text* colour on a card, a modal and an input that render no text of their own
  // (audit D1). The gate is the one the contrast verdict already uses.
  if (ownsText) {
    rows.push({ key: 'colour', label: 'Text', kind: 'colour', value: styles.typography?.colorHex || '', placeholder: 'transparent', property: 'color' });
  }
  // An element with no background of its own gets an empty field, not no field — that is
  // how you give it one. The placeholder is what stops an empty control reading as broken.
  rows.push({ key: 'background', label: 'Background', kind: 'colour', value: styles.colors?.backgroundColorHex || '', placeholder: 'transparent', property: 'backgroundColor' });

  // The one judgement the panel makes, because WCAG is a standard outside the product
  // (D53) — and it reports and stops. No auto-fix: the panel shows what is wrong and the
  // user decides if and how to address it (D63).
  const verdict = ownsText && contrast ? contrast : null;

  return { id: 'colour', label: 'Colour', rows, contrast: verdict };
}

// ── Surface ─────────────────────────────────────────────────────────────────────────
function surfaceSection(styles) {
  const rows = [];

  // Width sits on the same row as colour. Editable colour beside a read-only width meant
  // that on an element with no border, setting a colour did nothing and the panel said
  // nothing — the exact silent no-op `BlockedNotice` exists to prevent.
  rows.push({
    key: 'border',
    label: 'Border',
    kind: 'pair',
    fields: [
      { key: 'borderWidth', kind: 'numeric', value: tidy(styles.border?.width) || '0px', unit: 'px', property: 'borderWidth', fixed: 76 },
      { key: 'borderColor', kind: 'colour', value: styles.border?.colorHex || '', placeholder: 'transparent', property: 'borderColor' },
    ],
  });

  // The full shadow, reordered rather than trimmed. It used to be cut at the first `)`,
  // which dropped the offsets and blur — the half a designer inspects a shadow FOR — and
  // Copy took the truncated string with it. The field ellipsises in CSS; the value behind
  // it stays whole, which is the same bug fixed once for display and for copy (B5/D4).
  rows.push({
    key: 'shadow',
    label: 'Shadow',
    kind: 'text',
    value: formatShadow(styles.effects?.boxShadow) || '',
    placeholder: 'none',
    property: 'boxShadow',
  });

  // Named, not hard-coded into JSX: what is unreachable here is a fact about the shape,
  // and the sentence has to change when only one of the two applies.
  const readOnly = [];
  if (styles.background?.backgroundImage && !styles.background.backgroundImage.includes('url(')) readOnly.push('Gradient');
  if (styles.effects?.overflow) readOnly.push('Overflow');

  return { id: 'surface', label: 'Surface', rows, readOnly, note: readOnlyNote(readOnly) };
}

/** "Gradient and overflow are read-only — view them in Inspect." */
export function readOnlyNote(names) {
  if (!names?.length) return null;
  const subject = names.map((n, i) => (i === 0 ? n : n.toLowerCase())).join(' and ');
  return names.length === 1
    ? `${subject} is read-only — view it in Inspect.`
    : `${subject} are read-only — view them in Inspect.`;
}

// ── Shared predicates ───────────────────────────────────────────────────────────────

function isSvg(styles) {
  return styles.image?.type === 'svg';
}

// An element whose pixels come from its own content rather than from CSS paint. A
// `background-image` div is NOT one of these: it is an ordinary box that happens to have
// a picture on it, and every colour and border row still applies.
function isLeafVisual(styles) {
  const type = styles.image?.type;
  return !!type && type !== 'background-image';
}
