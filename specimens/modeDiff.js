// What the two modes say about the same element, and where they disagree.
//
// Inspect and Edit are built from separate shapes, on purpose — one reads, one changes, and
// a row that earns its rent in one does not automatically earn it in the other. The cost of
// that is drift nobody notices: a property quietly reachable in Edit and invisible in
// Inspect, or the reverse, because the two decisions were made in different weeks.
//
// This puts the two lists side by side and names the difference. It is a review instrument,
// not product code — nothing in `src/` imports it. But it is pure, so it is tested, and it
// runs over the same shapes the panels render rather than over a description of them.
//
// A difference is NOT a bug. Inspect draws a box model where Edit draws Size, Padding and
// Margin as fields; that is [D-box-model] working, not drift. The point is that every
// difference should be one somebody chose.
import { inspectShape } from '../src/sidebar/inspect/inspectShape.js';
import { editShape } from '../src/sidebar/edit/editShape.js';

/**
 * @param {object|null} styles    from extractElementStyles()
 * @param {object|null} [contrast] from checkContrast()
 * @returns {{ sections: Array<object>, counts: { inspect: number, edit: number } }}
 */
export function modeDiff(styles, contrast) {
  const inspect = index(inspectShape(styles, contrast).sections, inspectLabels);
  const edit = index(editShape(styles, contrast).sections, editLabels);

  const ids = [...new Set([...inspect.keys(), ...edit.keys()])];
  const sections = ids.map((id) => {
    const a = inspect.get(id);
    const b = edit.get(id);
    const inLabels = a?.labels ?? [];
    const edLabels = b?.labels ?? [];
    return {
      id,
      // Each mode's own word for it. When they differ that IS the finding — Inspect says
      // Color and Edit says Colour, which nothing caught until the two were on one screen.
      inspectLabel: a?.label ?? null,
      editLabel: b?.label ?? null,
      renamed: !!(a && b && a.label !== b.label),
      both: inLabels.filter((l) => edLabels.includes(l)),
      inspectOnly: inLabels.filter((l) => !edLabels.includes(l)),
      editOnly: edLabels.filter((l) => !inLabels.includes(l)),
    };
  });

  return {
    sections,
    counts: {
      inspect: sections.reduce((n, s) => n + s.both.length + s.inspectOnly.length, 0),
      edit: sections.reduce((n, s) => n + s.both.length + s.editOnly.length, 0),
    },
  };
}

// `color` and `colour` are the same section wearing two spellings, so they are compared as
// one and the disagreement is reported rather than hidden as two missing sections.
function normalise(id) {
  return id === 'colour' ? 'color' : id;
}

function index(sections, labelsOf) {
  const map = new Map();
  for (const section of sections) {
    map.set(normalise(section.id), { label: section.label, labels: labelsOf(section) });
  }
  return map;
}

/**
 * Everything Inspect draws in a section, named the way it appears on screen.
 *
 * Inspect has five vocabularies — rows, cells, metrics, swatches, and the three singletons
 * — because five different shapes of information genuinely read differently. Flattening
 * them to labels is what makes the comparison possible at all.
 */
function inspectLabels(section) {
  const out = [
    ...(section.rows ?? []).map((r) => r.label),
    ...(section.cells ?? []).map((c) => c.label),
    ...(section.metrics ?? []).map((m) => m.label),
    ...(section.swatches ?? []).map((s) => titleCase(s.key)),
  ];
  if (section.boxModel) out.push('Box model');
  if (section.specimen) out.push('Specimen');
  if (section.hasPreview) out.push('Preview');
  if (section.contrast) out.push('Contrast');
  return out;
}

/** Edit has one vocabulary, because every one of its entries is a control. */
function editLabels(section) {
  const out = section.rows.map((r) => r.label);
  if (section.contrast) out.push('Contrast');
  return out;
}

function titleCase(key) {
  return String(key).charAt(0).toUpperCase() + String(key).slice(1);
}
