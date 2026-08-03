// The element as it is NOW, not as it was when it was selected.
//
// Applying a style posts a message to the page and does not re-extract the element, so
// `data.styles` is frozen at the moment of selection. Everything downstream read that
// frozen copy, and three things went wrong at once:
//
//   1. **The link toggle did nothing.** `linked` is derived from whether the four sides
//      match. Linking a split padding wrote `padding: 10px` and then re-derived `linked`
//      from sides that still said `10px 18px 10px 18px` — so the row stayed split, and the
//      only visible result of the click was a change appearing in the log. That is the bug
//      that reads as *"link is broken"* and as *"unlinking registers a change"*: one click,
//      two symptoms.
//   2. Every field had to defend itself against its own stale prop.
//   3. The contrast verdict never moved, so changing a colour to fix a Fail still said Fail.
//
// Re-extracting on every keystroke is the other way to fix it, and it is worse: it would
// remount the panel and take the caret with it. Patching the snapshot with the edits that
// have already been applied is the same answer, purely, in a place a test can reach (D19).
import { getContrastRatio, hexToRgb } from '../../utils/helpers/colorHelpers.js';
import { WCAG } from '../../utils/constants.js';

/**
 * @param {object|null} styles  from extractElementStyles()
 * @param {Array} edits         the record's edits — `{ property, before, after }`, property
 *                              in kebab-case, which is how the page reports them
 * @returns {object|null} a patched copy. `styles` is never mutated.
 */
export function applyEdits(styles, edits) {
  if (!styles || !edits?.length) return styles;

  const next = {
    ...styles,
    layout: { ...styles.layout },
    dimensions: { ...styles.dimensions },
    spacing: {
      padding: { ...styles.spacing?.padding },
      margin: { ...styles.spacing?.margin },
    },
    typography: styles.typography ? { ...styles.typography } : null,
    colors: { ...styles.colors },
    border: { ...styles.border },
    effects: { ...styles.effects },
    background: { ...styles.background },
  };

  for (const edit of edits) patch(next, edit.property, edit.after);
  return next;
}

function patch(s, property, value) {
  if (value == null) return;

  switch (property) {
    case 'width': case 'height':
      s.dimensions[property] = value; return;

    case 'padding': case 'margin':
      Object.assign(s.spacing[property], expandBox(value)); return;

    case 'gap':
      s.layout.gap = value; return;

    case 'border-radius':
      s.border.radius = expandRadius(value); return;

    case 'border-width':
      // `borderLine` in Inspect reads the four side widths, so writing only the shorthand
      // would leave the two halves of the same fact disagreeing.
      s.border.width = value;
      s.border.topWidth = s.border.rightWidth = s.border.bottomWidth = s.border.leftWidth = value;
      return;

    case 'border-color':
      s.border.colorHex = value; return;

    case 'box-shadow':
      s.effects.boxShadow = value; return;

    case 'color':
      // Two homes for one value: `colors` is the element's palette, `typography` is what
      // the text is painted with. They are the same colour and must not drift.
      s.colors.colorHex = value;
      if (s.typography) s.typography.colorHex = value;
      return;

    case 'background-color':
      s.colors.backgroundColorHex = value;
      s.background.backgroundColorHex = value;
      return;

    case 'font-family': case 'font-size': case 'font-weight':
    case 'line-height': case 'letter-spacing':
      if (s.typography) s.typography[camel(property)] = value;
      return;

    case 'text': case 'placeholder':
      if (s.typography) s.typography[property] = value;
      return;

    default:
      if (SIDE_OF[property]) {
        const [box, side] = SIDE_OF[property];
        s.spacing[box][side] = value;
      } else if (CORNER_OF[property]) {
        s.border.radius = setCorner(s.border.radius, CORNER_OF[property], value);
      }
  }
}

const SIDE_OF = {
  'padding-top': ['padding', 'top'], 'padding-right': ['padding', 'right'],
  'padding-bottom': ['padding', 'bottom'], 'padding-left': ['padding', 'left'],
  'margin-top': ['margin', 'top'], 'margin-right': ['margin', 'right'],
  'margin-bottom': ['margin', 'bottom'], 'margin-left': ['margin', 'left'],
};

// `border.radius` is carried as either one value or `tl tr br bl` — the order
// `getComputedStyle` would have answered in, so one parser serves both origins.
const CORNER_OF = {
  'border-top-left-radius': 0, 'border-top-right-radius': 1,
  'border-bottom-right-radius': 2, 'border-bottom-left-radius': 3,
};

const camel = (property) => property.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

/** A CSS box shorthand, 1–4 values, to its four sides. */
export function expandBox(value) {
  const p = String(value).trim().split(/\s+/);
  const [top, right = top, bottom = top, left = right] = p;
  return { top, right, bottom, left };
}

/** The same, in `getComputedStyle`'s radius order — one value stays one value. */
export function expandRadius(value) {
  const p = String(value).trim().split(/\s+/);
  return p.length === 1 ? p[0] : cornersOf(value).join(' ');
}

function cornersOf(radius) {
  const p = String(radius || '0px').trim().split(/\s+/);
  const tl = p[0] || '0px';
  const tr = p[1] || tl;
  const br = p[2] || tl;
  const bl = p[3] || tr;
  return [tl, tr, br, bl];
}

function setCorner(radius, index, value) {
  const corners = cornersOf(radius);
  corners[index] = value;
  return corners.every((c) => c === corners[0]) ? corners[0] : corners.join(' ');
}

/**
 * The verdict, re-measured against the colours as they now are.
 *
 * WCAG is the one standard the panel judges against (D53), and a judgement that is one
 * edit out of date is worse than none — you change a colour precisely to move this row.
 *
 * Two things are kept from the original measurement rather than recomputed: the resolved
 * background, when the element has none of its own (only `checkContrast` can walk the tree
 * for it), and the text colour when the element has no typography. Size and weight ARE
 * recomputed, because raising a font size can legitimately earn the large-text exemption.
 */
export function recheckContrast(contrast, styles) {
  if (!contrast || !styles) return contrast;

  const textHex = styles.typography?.colorHex || contrast.textColor;
  const ownBackground = isPaint(styles.colors?.backgroundColorHex) ? styles.colors.backgroundColorHex : null;
  const bgHex = ownBackground || contrast.bgColor;

  const text = hexToRgb(textHex);
  const background = hexToRgb(bgHex);
  if (!text || !background) return contrast;

  const size = parseFloat(styles.typography?.fontSize);
  const weight = parseInt(styles.typography?.fontWeight, 10);
  const isLargeText = Number.isFinite(size)
    ? size >= WCAG.LARGE_TEXT_SIZE || (size >= WCAG.LARGE_TEXT_BOLD_SIZE && weight >= WCAG.LARGE_TEXT_BOLD_WEIGHT)
    : contrast.isLargeText;

  const ratio = getContrastRatio(text, background);
  const aa = isLargeText ? WCAG.AA_LARGE : WCAG.AA_NORMAL;
  const aaa = isLargeText ? WCAG.AAA_LARGE : WCAG.AAA_NORMAL;

  return {
    ...contrast,
    textColor: textHex,
    bgColor: bgHex,
    ratio: parseFloat(ratio.toFixed(2)),
    ratioLabel: `${ratio.toFixed(2)}:1`,
    isLargeText,
    grade: ratio >= aaa ? 'AAA' : ratio >= aa ? 'AA' : 'Fail',
  };
}

function isPaint(hex) {
  return !!hex && hex !== 'transparent' && !String(hex).includes('rgba(0, 0, 0, 0)');
}
