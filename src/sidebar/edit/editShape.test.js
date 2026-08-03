import { describe, it, expect } from 'vitest';
import { editShape, sectionRowCount, readOnlyNote, trackingEm, normaliseWeight, tidy, whole } from './editShape.js';

// A minimal extractor output — a plain container with nothing set, so a test that adds one
// property is testing exactly that property.
const styles = (over = {}) => ({
  element: { tag: 'div', selector: 'div.x' },
  layout: { display: 'block', position: 'static', gap: null },
  dimensions: { width: '149px', height: '40px' },
  spacing: {
    padding: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
    margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
  },
  typography: null,
  colors: { backgroundColorHex: '#E6208C', colorHex: '#F1F1F3' },
  border: { width: '0px', radius: '0px', colorHex: null },
  effects: { boxShadow: null, opacity: null, transform: null, overflow: null },
  image: null,
  background: { backgroundColorHex: '#E6208C', backgroundImage: null },
  ...over,
});

const typography = (over = {}) => ({
  text: 'Start free trial', fontFamily: 'Inter, sans-serif', fontSize: '15px', fontWeight: '600',
  lineHeight: '20px', letterSpacing: 'normal', colorHex: '#F1F1F3', placeholder: null, ...over,
});

const ids = (shape) => shape.sections.map((s) => s.id);
const section = (shape, id) => shape.sections.find((s) => s.id === id);
const keys = (s) => (s?.rows ?? []).map((r) => r.key);
const row = (shape, id, key) => section(shape, id)?.rows.find((r) => r.key === key);

// ── The invariant ───────────────────────────────────────────────────────────────────

describe('editShape — the header never promises rows the body does not draw', () => {
  it('reports a count equal to the rows it hands over, on every fixture', () => {
    const fixtures = [
      styles(),
      styles({ typography: typography() }),
      styles({ layout: { display: 'flex', gap: '7px' } }),
      styles({ image: { type: 'svg', markup: '<svg/>' } }),
      styles({ image: { type: 'img', src: 'a.png' } }),
      styles({ effects: { boxShadow: '0px 2px 8px rgba(230,32,140,0.35)', overflow: 'hidden' } }),
    ];
    for (const fixture of fixtures) {
      for (const s of editShape(fixture).sections) {
        expect(s.count, `${s.id} counts wrong`).toBe(s.rows.length);
        expect(sectionRowCount(s), `${s.id} is on screen holding nothing`).toBeGreaterThan(0);
      }
    }
  });

  it('is empty for a missing element rather than throwing', () => {
    expect(editShape(null)).toEqual({ ownsText: false, sections: [] });
  });
});

// ── Which sections exist ────────────────────────────────────────────────────────────

describe('editShape — which sections exist', () => {
  it('drops Typography for an element that owns no text', () => {
    expect(ids(editShape(styles()))).toEqual(['layout', 'colour', 'surface']);
  });

  it('adds Typography for an element that does', () => {
    expect(ids(editShape(styles({ typography: typography() })))).toEqual(['layout', 'typography', 'colour', 'surface']);
  });

  // One gate, three symptoms — Colour, radius and margin all go together (audit D3).
  it('drops Colour, radius and margin for an SVG', () => {
    const shape = editShape(styles({ image: { type: 'svg', markup: '<svg/>' } }));
    expect(ids(shape)).toEqual(['layout', 'surface']);
    expect(keys(section(shape, 'layout'))).toEqual(['size', 'padding']);
  });

  // An <img> paints its own pixels, so `color` and `background-color` say nothing about
  // it — but a radius and a margin still apply, and the preview cannot show either.
  it('drops Colour but keeps radius and margin for an image', () => {
    const shape = editShape(styles({ image: { type: 'img', src: 'a.png' } }));
    expect(ids(shape)).toEqual(['layout', 'surface']);
    expect(keys(section(shape, 'layout'))).toEqual(['size', 'padding', 'margin', 'radius']);
  });

  // A div with a background image is an ordinary box that happens to have a picture on it.
  it('keeps Colour for a background-image element', () => {
    const shape = editShape(styles({ image: { type: 'background-image', url: 'a.png' } }));
    expect(ids(shape)).toContain('colour');
  });
});

// ── Which rows are in them ──────────────────────────────────────────────────────────

describe('editShape — Layout', () => {
  it('shows Size, Padding, Margin and Radius on an ordinary block', () => {
    expect(keys(section(editShape(styles()), 'layout'))).toEqual(['size', 'padding', 'margin', 'radius']);
  });

  // Keyed off the display type, not off the value — keying it off the value hid the
  // control on every container that did not already have a gap.
  it('adds Gap for a flex container with no gap set', () => {
    const shape = editShape(styles({ layout: { display: 'flex', gap: null } }));
    expect(keys(section(shape, 'layout'))).toContain('gap');
    expect(row(shape, 'layout', 'gap').value).toBe('0px');
  });

  it('leaves Gap off a block', () => {
    expect(keys(section(editShape(styles()), 'layout'))).not.toContain('gap');
  });

  // D52 does not apply here: a control at 0px is how you add a value.
  it('keeps Padding at 0px, which Inspect would drop', () => {
    expect(row(editShape(styles()), 'layout', 'padding')).toBeTruthy();
  });

  it('puts width and height on one row, two fields wide', () => {
    const size = row(editShape(styles()), 'layout', 'size');
    expect(size.kind).toBe('pair');
    expect(size.fields.map((f) => [f.label, f.value, f.property]))
      .toEqual([['W', '149px', 'width'], ['H', '40px', 'height']]);
  });
});

describe('editShape — Sides', () => {
  const padded = (box) => editShape(styles({ spacing: { padding: box, margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' } } }));

  it('is linked when all four sides match', () => {
    const p = row(padded({ top: '10px', right: '10px', bottom: '10px', left: '10px' }), 'layout', 'padding');
    expect(p.linked).toBe(true);
    expect(p.value).toBe('10px');
  });

  // Derived, never stored — an element that already has mismatched sides opens split, so
  // touching one field can never flatten a deliberate asymmetry.
  it('is split when they do not', () => {
    const p = row(padded({ top: '10px', right: '18px', bottom: '10px', left: '18px' }), 'layout', 'padding');
    expect(p.linked).toBe(false);
  });

  it('orders edges T R / B L and writes the long-hand property for each', () => {
    const p = row(padded({ top: '1px', right: '2px', bottom: '3px', left: '4px' }), 'layout', 'padding');
    expect(p.sides.map((s) => [s.label, s.value, s.property])).toEqual([
      ['T', '1px', 'paddingTop'],
      ['R', '2px', 'paddingRight'],
      ['B', '3px', 'paddingBottom'],
      ['L', '4px', 'paddingLeft'],
    ]);
    expect(p.shorthand).toBe('padding');
  });

  // `getComputedStyle` answers `tl tr br bl`; the 2×2 grid reads `TL TR / BL BR`. The
  // reorder is the whole reason corners get their own label set.
  it('reorders radius corners for the grid', () => {
    const r = row(editShape(styles({ border: { radius: '1px 2px 3px 4px', width: '0px', colorHex: null } })), 'layout', 'radius');
    expect(r.sides.map((s) => [s.label, s.value])).toEqual([
      ['TL', '1px'], ['TR', '2px'], ['BL', '4px'], ['BR', '3px'],
    ]);
    expect(r.linked).toBe(false);
    expect(r.shorthand).toBe('borderRadius');
  });

  it('expands a one-value radius to four equal corners', () => {
    const r = row(editShape(styles({ border: { radius: '10px', width: '0px', colorHex: null } })), 'layout', 'radius');
    expect(r.linked).toBe(true);
    expect(r.sides.every((s) => s.value === '10px')).toBe(true);
  });
});

describe('editShape — Typography', () => {
  const shape = () => editShape(styles({ typography: typography() }));

  it('draws six rows for a leaf text element', () => {
    expect(keys(section(shape(), 'typography')))
      .toEqual(['text', 'family', 'fontSize', 'weight', 'lineHeight', 'tracking']);
    expect(section(shape(), 'typography').count).toBe(6);
  });

  // Writing textContent on an element with children would delete them.
  it('drops the Text row when the text is not safely editable', () => {
    const s = editShape(styles({ typography: typography({ text: null }) }));
    expect(keys(section(s, 'typography'))).not.toContain('text');
  });

  // A form control's text lives in a value and a placeholder (audit D2, D25a).
  it('brings an input placeholder into reach', () => {
    const s = editShape(styles({
      element: { tag: 'input' },
      typography: typography({ text: '', placeholder: 'you@example.com' }),
    }));
    expect(keys(section(s, 'typography'))).toContain('placeholder');
    expect(row(s, 'typography', 'placeholder').value).toBe('you@example.com');
  });

  it('takes the first family only, unquoted', () => {
    expect(row(shape(), 'typography', 'family').value).toBe('Inter');
  });

  // A unitless line-height is a ratio; appending px would change what it means.
  it('gives line height no unit of its own', () => {
    expect(row(shape(), 'typography', 'lineHeight').unit).toBe(null);
    expect(row(shape(), 'typography', 'fontSize').unit).toBe('px');
  });

  it('states tracking in em, which is what a designer types', () => {
    const s = editShape(styles({ typography: typography({ letterSpacing: '0.15px', fontSize: '15px' }) }));
    expect(row(s, 'typography', 'tracking').value).toBe('0.01em');
    expect(row(s, 'typography', 'tracking').unit).toBe('em');
  });
});

describe('trackingEm', () => {
  it('reads normal as 0em rather than as nothing', () => {
    expect(trackingEm({ letterSpacing: 'normal', fontSize: '16px' })).toBe('0em');
  });
  it('never renders negative zero', () => {
    expect(trackingEm({ letterSpacing: '-0.0001px', fontSize: '16px' })).toBe('0em');
  });
  it('keeps a real negative', () => {
    expect(trackingEm({ letterSpacing: '-0.32px', fontSize: '16px' })).toBe('-0.02em');
  });
});

describe('normaliseWeight', () => {
  it('maps the keywords', () => {
    expect(normaliseWeight('bold')).toBe('700');
    expect(normaliseWeight('normal')).toBe('400');
  });
  it('snaps to the nearest hundred and clamps to the ramp', () => {
    expect(normaliseWeight('550')).toBe('600');
    expect(normaliseWeight('1000')).toBe('900');
    expect(normaliseWeight('50')).toBe('100');
  });
  it('falls back to 400 for anything unreadable', () => {
    expect(normaliseWeight(undefined)).toBe('400');
    expect(normaliseWeight('lighter')).toBe('400');
  });
});

describe('editShape — Colour', () => {
  it('offers a text colour only to an element that owns text (audit D1)', () => {
    expect(keys(section(editShape(styles()), 'colour'))).toEqual(['background']);
    expect(keys(section(editShape(styles({ typography: typography() })), 'colour')))
      .toEqual(['colour', 'background']);
  });

  it('carries the computed contrast verdict, and only when the element owns text', () => {
    const contrast = { ratio: 3.12, ratioLabel: '3.12:1', grade: 'Fail', isLargeText: false };
    expect(section(editShape(styles({ typography: typography() }), contrast), 'colour').contrast).toBe(contrast);
    expect(section(editShape(styles(), contrast), 'colour').contrast).toBe(null);
  });
});

describe('editShape — Surface', () => {
  it('puts border width on the same row as border colour', () => {
    const b = row(editShape(styles({ border: { width: '1px', radius: '0px', colorHex: '#C4187A' } })), 'surface', 'border');
    expect(b.kind).toBe('pair');
    expect(b.fields.map((f) => [f.property, f.value])).toEqual([['borderWidth', '1px'], ['borderColor', '#C4187A']]);
  });

  // The shadow used to be cut at the first `)`, which dropped the offsets and blur — and
  // Copy took the truncated string. Nothing is trimmed here; the field ellipsises in CSS.
  it('hands over the whole shadow, offsets and all (B5/D4)', () => {
    const s = editShape(styles({ effects: { boxShadow: 'rgba(230, 32, 140, 0.35) 0px 2px 8px 0px', overflow: null } }));
    expect(row(s, 'surface', 'shadow').value).toBe('0 2px 8px #E6208C59');
  });

  it('names what is read-only instead of hard-coding a sentence', () => {
    const both = editShape(styles({
      effects: { boxShadow: null, overflow: 'hidden' },
      background: { backgroundImage: 'linear-gradient(90deg, #000, #fff)' },
    }));
    expect(section(both, 'surface').readOnly).toEqual(['Gradient', 'Overflow']);
    expect(section(both, 'surface').note).toBe('Gradient and overflow are read-only — view them in Inspect.');
  });

  it('says nothing when nothing is read-only', () => {
    expect(section(editShape(styles()), 'surface').note).toBe(null);
  });

  // A background-image URL is shown in Inspect's Image section, not called a gradient.
  it('does not call a background image a gradient', () => {
    const s = editShape(styles({ background: { backgroundImage: 'url("a.png")' } }));
    expect(section(s, 'surface').readOnly).toEqual([]);
  });
});

describe('readOnlyNote', () => {
  it('agrees its verb with one name', () => {
    expect(readOnlyNote(['Gradient'])).toBe('Gradient is read-only — view it in Inspect.');
  });
  it('is silent for none', () => {
    expect(readOnlyNote([])).toBe(null);
  });
});

describe('tidy / whole — a length the way a designer would type it', () => {
  // A percentage width comes back from getComputedStyle as 115.234375px: eight characters
  // of precision nobody asked for, in a 90px field.
  it('drops computed precision but keeps a real fraction', () => {
    expect(tidy('115.234375px')).toBe('115.23px');
    expect(tidy('137.5px')).toBe('137.5px');
    expect(tidy('16px')).toBe('16px');
  });

  it('leaves anything that is not a plain length alone', () => {
    expect(tidy('auto')).toBe('auto');
    expect(tidy('calc(100% - 4px)')).toBe('calc(100% - 4px)');
    expect(tidy('10px 18px')).toBe('10px 18px');
  });

  // The two modes are read side by side and cannot disagree about the size of the same
  // element, so Size rounds the way Inspect's box model does.
  it('rounds width and height whole', () => {
    expect(whole('115.234375px')).toBe('115px');
    expect(whole('137.5px')).toBe('138px');
    expect(whole('auto')).toBe('auto');
  });

  it('reaches the Size row and the sides', () => {
    const s = editShape(styles({
      dimensions: { width: '115.234375px', height: '41.6px' },
      spacing: {
        padding: { top: '10.6666px', right: '10.6666px', bottom: '10.6666px', left: '10.6666px' },
        margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
      },
    }));
    expect(row(s, 'layout', 'size').fields.map((f) => f.value)).toEqual(['115px', '42px']);
    expect(row(s, 'layout', 'padding').value).toBe('10.67px');
  });
});
