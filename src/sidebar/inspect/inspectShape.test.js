import { describe, it, expect } from 'vitest';
import { inspectShape, sectionItemCount, borderLine, formatShadow } from './inspectShape.js';

// A minimal extractor output. Every fixture starts from a plain container with nothing
// set, so a test that adds one property is testing exactly that property.
const styles = (over = {}) => ({
  element: { tag: 'div', selector: 'div.x' },
  layout: { display: 'block', position: 'static', flexDirection: null, alignItems: null, gap: null },
  dimensions: { width: '149px', height: '40px' },
  spacing: {
    padding: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
    margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
  },
  typography: null,
  colors: { backgroundColorHex: null, colorHex: '#F1F1F3', borderColorHex: null },
  border: {
    radius: '0px',
    topWidth: '0px', rightWidth: '0px', bottomWidth: '0px', leftWidth: '0px',
    topStyle: 'none', rightStyle: 'none', bottomStyle: 'none', leftStyle: 'none',
    colorHex: null,
  },
  effects: { boxShadow: null, opacity: null, transform: null, overflow: null },
  image: null,
  background: { backgroundColorHex: null, backgroundImage: null },
  ...over,
});

const typography = (over = {}) => ({
  text: 'Buy now', fontFamily: 'Inter', fontSize: '15px', fontWeight: '600',
  lineHeight: '20px', letterSpacing: 'normal', colorHex: '#F1F1F3',
  textAlign: 'left', textDecoration: 'none', textTransform: null, ...over,
});

const ids = (shape) => shape.sections.map((s) => s.id);
const section = (shape, id) => shape.sections.find((s) => s.id === id);
const rowKeys = (s) => (s?.rows ?? []).map((r) => r.key);
const cellKeys = (s) => (s?.cells ?? []).map((c) => c.key);

// ── The rule the whole file exists to enforce ───────────────────────────────────────

describe('inspectShape — a section on screen is never empty (D52)', () => {
  // Effects appeared *because* overflow or transform was set and then rendered neither:
  // the visibility condition and the content were derived separately and drifted apart.
  // Asserting the invariant — rather than the one instance — is what closes the class.
  it('never reports a section with nothing in it, on any fixture', () => {
    const fixtures = [
      styles(),
      styles({ typography: typography() }),
      styles({ effects: { boxShadow: null, opacity: null, transform: null, overflow: 'hidden' } }),
      styles({ image: { type: 'img', src: 'a.png', alt: '', naturalWidth: 512, naturalHeight: 512, renderedWidth: '40px', renderedHeight: '40px' } }),
      styles({ image: { type: 'svg', markup: '<svg/>', renderedWidth: '24px', renderedHeight: '24px' } }),
      styles({ colors: { backgroundColorHex: '#000000', colorHex: null } }),
    ];
    for (const fixture of fixtures) {
      for (const s of inspectShape(fixture).sections) {
        expect(sectionItemCount(s), `${s.id} is on screen holding nothing`).toBeGreaterThan(0);
      }
    }
  });

  it('gives an element with only overflow set a Surface section that contains an overflow row', () => {
    const shape = inspectShape(styles({
      effects: { boxShadow: null, opacity: null, transform: null, overflow: 'hidden' },
    }));
    expect(ids(shape)).toContain('surface');
    expect(rowKeys(section(shape, 'surface'))).toEqual(['overflow']);
  });

  it('drops Surface entirely when nothing is drawn on the box', () => {
    expect(ids(inspectShape(styles()))).not.toContain('surface');
  });

  it('returns nothing at all without styles', () => {
    expect(inspectShape(null)).toEqual({ ownsText: false, sections: [] });
  });
});

// ── Owning text: one check, three consequences (D54) ────────────────────────────────

describe('inspectShape — owning text governs typography, the swatch and the verdict', () => {
  const contrast = { ratio: 3.12, ratioLabel: '3.12:1', textColor: '#F1F1F3', bgColor: '#E6208C', grade: 'Fail', isLargeText: false };

  it('gives a container no Typography section and no text swatch', () => {
    const shape = inspectShape(styles({ colors: { backgroundColorHex: '#3A3A3D', colorHex: '#F1F1F3' } }), contrast);
    expect(shape.ownsText).toBe(false);
    expect(ids(shape)).not.toContain('typography');
    expect(section(shape, 'color').swatches.map((s) => s.key)).toEqual(['background']);
  });

  // `getComputedStyle().color` always resolves, so a card used to draw an inherited
  // colour labelled *text* — with no verdict beside it, because the verdict was gated.
  it('withholds the contrast verdict from a container even when one was computed', () => {
    const shape = inspectShape(styles({ colors: { backgroundColorHex: '#3A3A3D', colorHex: '#F1F1F3' } }), contrast);
    expect(section(shape, 'color').contrast).toBeNull();
  });

  // An <input> has no child text node but its whole job is displaying text (D54). The
  // extractor decides that; the shape must carry it through to all three places.
  it('gives an input both, once the extractor says it owns its text', () => {
    const shape = inspectShape(styles({
      element: { tag: 'input', selector: 'input.email' },
      typography: typography({ text: '', colorHex: '#8E8E9C' }),
      colors: { backgroundColorHex: '#FFFFFF', colorHex: '#8E8E9C' },
    }), contrast);
    expect(shape.ownsText).toBe(true);
    expect(ids(shape)).toContain('typography');
    expect(section(shape, 'color').swatches.map((s) => s.key)).toEqual(['text', 'background']);
    expect(section(shape, 'color').contrast.grade).toBe('Fail');
  });

  // An icon owns no text, but its fill resolves from currentColor — the one value you
  // would comment on. Selecting an SVG used to suppress Color wholesale.
  it('shows an icon its colour, and still no verdict', () => {
    const shape = inspectShape(styles({
      element: { tag: 'svg', selector: 'svg.icon-search' },
      image: { type: 'svg', markup: '<svg/>', renderedWidth: '24px', renderedHeight: '24px' },
      colors: { backgroundColorHex: null, colorHex: '#5A5A69' },
    }));
    const color = section(shape, 'color');
    expect(color.swatches.map((s) => s.key)).toEqual(['text']);
    expect(color.swatches[0].role).toBe('icon');
    expect(color.contrast).toBeNull();
  });

  it('takes the verdict from the computed grade, never from the bare ratio', () => {
    const shape = inspectShape(styles({ typography: typography() }), contrast);
    // 3.12:1 at 15px/600 is not large text, so it fails — the old re-derivation from the
    // ratio alone called it "AA Large" and coloured it amber.
    expect(section(shape, 'color').contrast).toMatchObject({ grade: 'Fail', isLargeText: false });
  });
});

// ── Defaults are not information (D52) ──────────────────────────────────────────────

describe('inspectShape — Layout', () => {
  it('drops a zero gap and keeps a real one', () => {
    const flex = (gap) => styles({ layout: { display: 'flex', gap, position: 'static' } });
    expect(cellKeys(section(inspectShape(flex('0px')), 'layout'))).toEqual(['display']);
    expect(cellKeys(section(inspectShape(flex('7px')), 'layout'))).toEqual(['display', 'gap']);
  });

  // The one spacing value with no box-model number to carry the flag for it. Radius sits
  // in the next cell and is deliberately never checked — it is shape, not spacing.
  it('flags an off-grid gap and leaves radius alone', () => {
    const shape = inspectShape(styles({
      layout: { display: 'grid', gap: '18px', position: 'static' },
      border: { ...styles().border, radius: '10px' },
    }));
    const cells = section(shape, 'layout').cells;
    expect(cells.find((c) => c.key === 'gap').stray).toBe(true);
    expect(cells.find((c) => c.key === 'radius').stray).toBeUndefined();
  });

  it('does not flag a gap that is on the grid', () => {
    const shape = inspectShape(styles({ layout: { display: 'grid', gap: '16px', position: 'static' } }));
    expect(section(shape, 'layout').cells.find((c) => c.key === 'gap').stray).toBe(false);
  });

  it('offers no gap cell on a container that cannot have one', () => {
    const shape = inspectShape(styles({ layout: { display: 'block', gap: '7px', position: 'static' } }));
    expect(cellKeys(section(shape, 'layout'))).toEqual(['display']);
  });

  // Direction and Align are visible on the page, so they do not get a cell.
  it('keeps Display, Gap and Radius and nothing else', () => {
    const shape = inspectShape(styles({
      layout: { display: 'inline-flex', gap: '7px', flexDirection: 'column', alignItems: 'center', position: 'static' },
      border: { ...styles().border, radius: '10px' },
    }));
    expect(cellKeys(section(shape, 'layout'))).toEqual(['display', 'gap', 'radius']);
  });

  it('always draws the box model for an ordinary element', () => {
    expect(section(inspectShape(styles()), 'layout').boxModel).toBeTruthy();
  });

  // The preview already answers "how big", so the box model would restate it. Radius and
  // margin are the two things it cannot show — a round avatar used to read as square.
  it('swaps the box model for radius and margin cells on an image', () => {
    const shape = inspectShape(styles({
      image: { type: 'img', src: 'a.png', alt: 'Priya Raman', naturalWidth: 512, naturalHeight: 512, renderedWidth: '40px', renderedHeight: '40px' },
      border: { ...styles().border, radius: '9999px' },
      spacing: { padding: styles().spacing.padding, margin: { top: '0px', right: '12px', bottom: '0px', left: '0px' } },
    }));
    const layout = section(shape, 'layout');
    expect(layout.boxModel).toBeNull();
    expect(layout.cells).toEqual([
      { key: 'radius', label: 'Radius', value: '9999px' },
      { key: 'margin', label: 'Margin', value: '0 12 0 0' },
    ]);
  });

  // An inline icon has neither, so Layout has nothing to say and does not appear.
  it('drops Layout for an image with no radius and no margin', () => {
    const shape = inspectShape(styles({
      image: { type: 'svg', markup: '<svg/>', renderedWidth: '24px', renderedHeight: '24px' },
    }));
    expect(ids(shape)).not.toContain('layout');
  });
});

describe('inspectShape — Typography', () => {
  it('keeps three metrics: size, line height and tracking', () => {
    const shape = inspectShape(styles({ typography: typography({ letterSpacing: '0.15px' }) }));
    const type = section(shape, 'typography');
    expect(type.metrics.map((m) => m.key)).toEqual(['size', 'lineHeight', 'tracking']);
    expect(type.metrics[1]).toMatchObject({ value: '20px', suffix: '1.3×' });
    expect(type.metrics[2].value).toBe('0.01em');
  });

  // The specimen already says "Semi Bold · 600", so the grid does not repeat it — which
  // also frees the cell that was stranding Align alone on a third row.
  it('states the weight once, on the specimen', () => {
    const type = section(inspectShape(styles({ typography: typography() })), 'typography');
    expect(type.metrics.map((m) => m.key)).not.toContain('weight');
    expect(type.specimen).toEqual({ family: 'Inter', weight: '600', weightLabel: 'Semi Bold' });
  });

  it('drops tracking when it is the default', () => {
    const keys = (letterSpacing) =>
      section(inspectShape(styles({ typography: typography({ letterSpacing }) })), 'typography').metrics.map((m) => m.key);
    expect(keys('normal')).not.toContain('tracking');
    expect(keys('0px')).not.toContain('tracking');
  });

  it('resolves a unitless line height to px and keeps the ratio', () => {
    const type = section(inspectShape(styles({ typography: typography({ lineHeight: '1.5' }) })), 'typography');
    expect(type.metrics[1]).toMatchObject({ value: '23px', suffix: '1.5×' });
  });
});

// ── The three conditional rows: the only additions in the whole redesign ────────────

describe('inspectShape — rows that appear only when they are true', () => {
  it('names position only when it is not static', () => {
    const at = (position) => cellKeys(section(inspectShape(styles({ layout: { display: 'block', position } })), 'layout'));
    expect(at('static')).not.toContain('position');
    expect(at('fixed')).toContain('position');
  });

  // A declared `max-width` the element never reaches is not information (D52). Only a
  // constraint sitting on the used size earns the row — which is what makes Edit's
  // blocked-size notice predictable instead of a surprise.
  it('names a constraint only when it is actually clamping', () => {
    const held = (dimensions) => (section(inspectShape(styles({ dimensions })), 'layout').cells.find((c) => c.key === 'held'));

    // `wide` because even one constraint overruns a half-width cell — it is a phrase, not
    // a number, and a clipped constraint is worse than a second line.
    expect(held({ width: '149px', height: '64px', minHeight: '64px' }))
      .toMatchObject({ label: 'Held by', value: 'min-height 64px', wide: true });
    // Declared, but the element is taller than it — nothing is being held.
    expect(held({ width: '149px', height: '120px', minHeight: '64px' })).toBeUndefined();
    expect(held({ width: '149px', height: '40px' })).toBeUndefined();
  });

  it('states both constraints when both are holding', () => {
    const cell = section(inspectShape(styles({
      dimensions: { width: '320px', height: '64px', minHeight: '64px', maxWidth: '320px' },
    })), 'layout').cells.find((c) => c.key === 'held');
    expect(cell.value).toBe('min-height 64px · max-width 320px');
  });

  // You can see the caps. You cannot see whether they were typed or transformed.
  it('names text-transform only when it is set', () => {
    const keys = (textTransform) =>
      section(inspectShape(styles({ typography: typography({ textTransform }) })), 'typography').metrics.map((m) => m.key);
    expect(keys(null)).not.toContain('transform');
    expect(keys('uppercase')).toContain('transform');
  });

  // Extracted, and deliberately refused: it is visible on the page, so D52 does not let it
  // in. The rule has to hold when it is inconvenient or it is not a rule.
  it('gives a link underline no row', () => {
    const shape = inspectShape(styles({ typography: typography({ textDecoration: 'underline solid rgb(26, 115, 232)' }) }));
    const metrics = section(shape, 'typography').metrics.map((m) => m.key);
    expect(metrics).not.toContain('textDecoration');
    expect(metrics).not.toContain('underline');
  });
});

describe('inspectShape — Color', () => {
  // ColorSection excluded #000000 by name, so a black background showed nothing.
  it('does not drop a pure-black background', () => {
    const shape = inspectShape(styles({ colors: { backgroundColorHex: '#000000', colorHex: null } }));
    expect(section(shape, 'color').swatches).toEqual([{ key: 'background', hex: '#000000', role: 'background' }]);
  });

  it('drops Color entirely when the element has no colour of its own', () => {
    const shape = inspectShape(styles({ colors: { backgroundColorHex: null, colorHex: '#F1F1F3' } }));
    expect(ids(shape)).not.toContain('color');
  });

  // The swatch is the element's own background. `checkContrast` walks up the tree to find
  // an effective one, and an inherited colour is not this element's to show.
  it('never borrows the resolved background for the swatch', () => {
    const shape = inspectShape(
      styles({ typography: typography(), colors: { backgroundColorHex: null, colorHex: '#1A73E8' } }),
      { ratio: 3.68, ratioLabel: '3.68:1', textColor: '#1A73E8', bgColor: '#FFFFFF', grade: 'Fail', isLargeText: false },
    );
    expect(section(shape, 'color').swatches.map((s) => s.key)).toEqual(['text']);
  });

  it('carries the token under the value when one is known', () => {
    const shape = inspectShape(styles({
      colors: { backgroundColorHex: '#E6208C', colorHex: null, backgroundToken: '--brand-500' },
    }));
    expect(section(shape, 'color').swatches[0].role).toBe('brand-500');
  });
});

describe('inspectShape — Image', () => {
  const img = (over = {}) => styles({
    image: { type: 'img', src: 'a.png', alt: 'Priya Raman', naturalWidth: 512, naturalHeight: 512, renderedWidth: '40px', renderedHeight: '40px', ...over },
  });

  // The panel printed the source file's size as if it were the element's.
  it('leads with the rendered size and states the source second', () => {
    const image = section(inspectShape(img()), 'image');
    expect(image.rows).toEqual([
      { key: 'rendered', label: 'Rendered', value: '40 × 40' },
      { key: 'source', label: 'Source', value: '512 × 512' },
      { key: 'alt', label: 'Alt', value: '“Priya Raman”' },
    ]);
  });

  it('says nothing twice when the source is the rendered size', () => {
    const image = section(inspectShape(img({ naturalWidth: 40, naturalHeight: 40 })), 'image');
    expect(rowKeys(image)).toEqual(['rendered', 'alt']);
  });

  it('drops the alt row when there is no alt text', () => {
    expect(rowKeys(section(inspectShape(img({ alt: '' })), 'image'))).not.toContain('alt');
  });

  // `isImage` used to turn Layout, Border, Background and Color off wholesale — one gate,
  // three symptoms: a round avatar read as square, and an icon showed no colour at all.
  it('no longer suppresses the rest of the panel for an image', () => {
    const shape = inspectShape(styles({
      image: img().image,
      border: { ...styles().border, radius: '9999px', topWidth: '2px', rightWidth: '2px', bottomWidth: '2px', leftWidth: '2px', topStyle: 'solid', rightStyle: 'solid', bottomStyle: 'solid', leftStyle: 'solid', colorHex: '#C4187A' },
      colors: { backgroundColorHex: '#3A3A3D', colorHex: null },
    }));
    expect(ids(shape)).toEqual(['image', 'layout', 'color', 'surface']);
  });
});

describe('inspectShape — Surface', () => {
  const bordered = {
    radius: '0px',
    topWidth: '1px', rightWidth: '1px', bottomWidth: '1px', leftWidth: '1px',
    topStyle: 'solid', rightStyle: 'solid', bottomStyle: 'solid', leftStyle: 'solid',
    colorHex: '#C4187A',
  };

  it('collapses border width, style and colour into one line', () => {
    const shape = inspectShape(styles({ border: bordered }));
    expect(section(shape, 'surface').rows).toEqual([
      { key: 'border', label: 'Border', value: '1px solid #C4187A' },
    ]);
  });

  it('leaves radius to Layout and the box corners, never a third statement', () => {
    const shape = inspectShape(styles({ border: { ...bordered, radius: '10px' } }));
    expect(rowKeys(section(shape, 'surface'))).not.toContain('radius');
    expect(cellKeys(section(shape, 'layout'))).toContain('radius');
  });

  it('keeps every colour stop of a gradient', () => {
    const gradient = 'linear-gradient(90deg, rgb(230, 32, 140) 0%, rgb(196, 24, 122) 33%, rgb(140, 20, 100) 66%, rgb(90, 10, 60) 100%)';
    const shape = inspectShape(styles({ background: { backgroundColorHex: null, backgroundImage: gradient } }));
    const value = section(shape, 'surface').rows[0].value;
    expect(value).toContain('#5a0a3c');
    expect(value).not.toContain('...');
  });

  it('does not restate a background image the Image section is already previewing', () => {
    const shape = inspectShape(styles({
      background: { backgroundColorHex: null, backgroundImage: 'url("hero.jpg")' },
      image: { type: 'background-image', url: 'hero.jpg', renderedWidth: '320px', renderedHeight: '200px' },
    }));
    expect(ids(shape)).not.toContain('surface');
  });

  it('renders opacity and transform only when they are set', () => {
    const shape = inspectShape(styles({
      effects: { boxShadow: null, opacity: '0.5', transform: 'scale(1.02)', overflow: null },
    }));
    expect(rowKeys(section(shape, 'surface'))).toEqual(['transform', 'opacity']);
  });
});

// ── The two pure formatters ─────────────────────────────────────────────────────────

describe('borderLine', () => {
  it('answers nothing when there is no border', () => {
    expect(borderLine(styles().border)).toBeNull();
  });

  it('spells out four sides when they differ', () => {
    expect(borderLine({
      topWidth: '1px', rightWidth: '0px', bottomWidth: '0px', leftWidth: '0px',
      topStyle: 'solid', rightStyle: 'solid', bottomStyle: 'solid', leftStyle: 'solid',
      colorHex: '#C4187A',
    })).toBe('1px 0px 0px 0px solid #C4187A');
  });
});

describe('formatShadow', () => {
  // The old truncation kept the colour and threw away the geometry — the half a designer
  // inspects a shadow for. Reordering keeps both inside 320px.
  it('moves the colour last and drops a zero spread', () => {
    expect(formatShadow('rgba(230, 32, 140, 0.35) 0px 2px 8px 0px')).toBe('0 2px 8px #E6208C59');
  });

  it('keeps a spread that is not zero', () => {
    expect(formatShadow('rgba(0, 0, 0, 0.5) 0px 2px 8px 4px')).toBe('0 2px 8px 4px #00000080');
  });

  it('keeps inset in front', () => {
    expect(formatShadow('rgb(0, 0, 0) 0px 1px 2px 0px inset')).toBe('inset 0 1px 2px #000000');
  });

  it('keeps every shadow in a stack', () => {
    expect(formatShadow('rgba(0, 0, 0, 0.1) 0px 1px 2px 0px, rgba(0, 0, 0, 0.1) 0px 2px 4px 0px'))
      .toBe('0 1px 2px #0000001A, 0 2px 4px #0000001A');
  });

  it('answers nothing for no shadow', () => {
    expect(formatShadow(null)).toBeNull();
  });
});
