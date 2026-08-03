// A plausible set of edits for any element, derived rather than typed.
//
// The changed state is half of what the Edit screen does, and looking at it used to mean
// hand-writing an edit list per specimen — a fixture, which is the one thing this page is
// not allowed to contain. Fixtures are how a specimen page starts lying: the moment a
// property is renamed, the hand-typed list still shows the old one, confidently.
//
// So the edits are read off the element's own shape: whatever the first numeric field is,
// whatever the first side is, whatever colour it actually has. The `before` is the value
// the page really holds; the `after` is that value moved. Nothing is invented except the
// direction of the change.
import { editShape } from '../src/sidebar/edit/editShape.js';
import { stepValue } from '../src/sidebar/edit/scrubStep.js';

// The panel keys an edit by the property name the page reports, which is kebab-case.
const kebab = (property) => property.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/**
 * @param {object|null} styles from extractElementStyles()
 * @returns {Array<{property: string, before: string, after: string}>}
 */
export function sampleEdits(styles) {
  const { sections } = editShape(styles);
  const edits = [];

  for (const section of sections) {
    for (const row of section.rows) {
      const edit = editFor(row);
      // One per section, so the changed state is visible everywhere without every field
      // wearing a strike — which would say nothing about which change mattered.
      if (edit) { edits.push(edit); break; }
    }
  }
  return edits;
}

function editFor(row) {
  switch (row.kind) {
    case 'numeric':
      return numeric(row.property, row.value, row.unit, row.step);

    // The first side only. Editing the shorthand would collapse a split row into a linked
    // one, which is a different specimen — and the split one is the harder drawing.
    case 'sides':
      return numeric(row.sides[0].property, row.sides[0].value, row.unit);

    case 'pair': {
      const field = row.fields.find((f) => f.kind === 'numeric');
      return field ? numeric(field.property, field.value, field.unit, field.step) : null;
    }

    // A hue rotation, not a fixed hex: the point is that the swatch and the value moved
    // together, and a hard-coded colour would look identical on every specimen.
    case 'colour':
      return /^#[0-9a-f]{6}$/i.test(row.value)
        ? { property: kebab(row.property), before: row.value, after: rotate(row.value) }
        : null;

    default:
      return null;
  }
}

function numeric(property, value, unit, step) {
  if (!Number.isFinite(parseFloat(value))) return null;
  const after = stepValue(value, 2, unit, false, step);
  return after === value ? null : { property: kebab(property), before: value, after };
}

// Each channel pushed a sixth of the way around, which reliably reads as a different colour
// without ever landing on black or white.
function rotate(hex) {
  const n = parseInt(hex.slice(1), 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const shifted = [channels[2], channels[0], channels[1]].map((c) => Math.round(c * 0.6 + 60));
  return '#' + shifted.map((c) => Math.min(255, c).toString(16).padStart(2, '0')).join('').toUpperCase();
}
