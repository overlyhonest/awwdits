import { describe, it, expect } from 'vitest';
import { applyEdits, recheckContrast, expandBox, expandRadius } from './applyEdits.js';
import { editShape } from './editShape.js';

const styles = (over = {}) => ({
  element: { tag: 'div', selector: 'div.x' },
  layout: { display: 'flex', position: 'static', gap: '4px' },
  dimensions: { width: '149px', height: '40px' },
  spacing: {
    padding: { top: '10px', right: '18px', bottom: '10px', left: '18px' },
    margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
  },
  typography: {
    text: 'Start free trial', placeholder: null, fontFamily: 'Inter', fontSize: '15px',
    fontWeight: '600', lineHeight: '20px', letterSpacing: 'normal', colorHex: '#8A8A8A',
  },
  colors: { backgroundColorHex: '#E6208C', colorHex: '#8A8A8A' },
  border: { width: '0px', radius: '0px', colorHex: null },
  effects: { boxShadow: null, overflow: null },
  image: null,
  background: { backgroundColorHex: '#E6208C', backgroundImage: null },
  ...over,
});

const edit = (property, after) => ({ property, before: 'x', after });
const row = (shape, id, key) => shape.sections.find((s) => s.id === id)?.rows.find((r) => r.key === key);

describe('applyEdits — the bug it exists for', () => {
  // Linking a split padding wrote `padding: 10px` and then re-derived `linked` from sides
  // that had not moved, so the row stayed split. One click, two symptoms: the link looked
  // broken AND a change appeared for something that visibly did nothing.
  it('links a split padding the moment the shorthand is written', () => {
    const before = editShape(styles());
    expect(row(before, 'layout', 'padding').linked).toBe(false);

    const after = editShape(applyEdits(styles(), [edit('padding', '10px')]));
    const padding = row(after, 'layout', 'padding');
    expect(padding.linked).toBe(true);
    expect(padding.sides.map((s) => s.value)).toEqual(['10px', '10px', '10px', '10px']);
  });

  it('splits again the moment one side is written', () => {
    const shape = editShape(applyEdits(styles(), [edit('padding', '10px'), edit('padding-right', '18px')]));
    expect(row(shape, 'layout', 'padding').linked).toBe(false);
  });

  it('never mutates the snapshot it was handed', () => {
    const original = styles();
    applyEdits(original, [edit('padding', '10px'), edit('color', '#FFFFFF')]);
    expect(original.spacing.padding.right).toBe('18px');
    expect(original.typography.colorHex).toBe('#8A8A8A');
  });

  it('is a pass-through when there is nothing to apply', () => {
    const original = styles();
    expect(applyEdits(original, [])).toBe(original);
    expect(applyEdits(null, [edit('width', '1px')])).toBe(null);
  });
});

describe('applyEdits — each property finds its home', () => {
  const shaped = (edits) => editShape(applyEdits(styles(), edits));

  it('width, height and gap', () => {
    const s = shaped([edit('width', '200px'), edit('height', '48px'), edit('gap', '7px')]);
    expect(row(s, 'layout', 'size').fields.map((f) => f.value)).toEqual(['200px', '48px']);
    expect(row(s, 'layout', 'gap').value).toBe('7px');
  });

  it('a single side, and a shorthand that expands', () => {
    const s = shaped([edit('margin-top', '24px'), edit('padding', '8px 12px')]);
    expect(row(s, 'layout', 'margin').sides[0].value).toBe('24px');
    expect(row(s, 'layout', 'padding').sides.map((x) => x.value)).toEqual(['8px', '12px', '8px', '12px']);
  });

  it('one corner of a radius, leaving the other three', () => {
    const s = shaped([edit('border-radius', '10px'), edit('border-top-right-radius', '18px')]);
    expect(row(s, 'layout', 'radius').sides.map((x) => [x.label, x.value]))
      .toEqual([['TL', '10px'], ['TR', '18px'], ['BL', '10px'], ['BR', '10px']]);
  });

  // `borderLine` reads the four side widths, so writing only the shorthand would leave the
  // two halves of one fact disagreeing.
  it('border width on every side, and border colour', () => {
    const patched = applyEdits(styles(), [edit('border-width', '2px'), edit('border-color', '#C4187A')]);
    expect(patched.border.topWidth).toBe('2px');
    expect(patched.border.leftWidth).toBe('2px');
    const s = editShape(patched);
    expect(row(s, 'surface', 'border').fields.map((f) => f.value)).toEqual(['2px', '#C4187A']);
  });

  it('typography, including the text itself', () => {
    const s = shaped([
      edit('font-size', '18px'), edit('font-weight', '700'),
      edit('line-height', '1.4'), edit('font-family', 'Lora'), edit('text', 'Get started'),
    ]);
    const value = (key) => row(s, 'typography', key).value;
    expect([value('fontSize'), value('weight'), value('lineHeight'), value('family'), value('text')])
      .toEqual(['18px', '700', '1.4', 'Lora', 'Get started']);
  });

  // The field writes em, so it reads back em. Dividing by the font size a second time made
  // a typed 0.02em shrink to 0.0013em every time it was touched.
  it('tracking survives a round trip in em', () => {
    expect(row(shaped([edit('letter-spacing', '0.02em')]), 'typography', 'tracking').value).toBe('0.02em');
  });

  it('a colour written once shows in both places that hold it', () => {
    const patched = applyEdits(styles(), [edit('color', '#FFFFFF')]);
    expect(patched.colors.colorHex).toBe('#FFFFFF');
    expect(patched.typography.colorHex).toBe('#FFFFFF');
  });

  it('ignores a property it does not draw', () => {
    expect(() => applyEdits(styles(), [edit('z-index', '10')])).not.toThrow();
  });
});

describe('recheckContrast', () => {
  const contrast = {
    ratio: 2.35, ratioLabel: '2.35:1', textColor: '#8A8A8A', bgColor: '#E6208C',
    grade: 'Fail', isLargeText: false,
  };

  // You change a colour precisely to move this row. A verdict one edit out of date is
  // worse than none (D53).
  it('moves the verdict when the text colour is changed', () => {
    const patched = applyEdits(styles(), [edit('color', '#FFFFFF')]);
    const out = recheckContrast(contrast, patched);
    expect(out.textColor).toBe('#FFFFFF');
    expect(out.ratio).toBeGreaterThan(contrast.ratio);
  });

  it('measures against the new background too', () => {
    const patched = applyEdits(styles(), [edit('background-color', '#14141A')]);
    expect(recheckContrast(contrast, patched).bgColor).toBe('#14141A');
  });

  // Only checkContrast can walk the tree, so a resolved ancestor background is kept.
  it('keeps the resolved background when the element has none of its own', () => {
    const s = styles({ colors: { backgroundColorHex: 'transparent', colorHex: '#8A8A8A' } });
    expect(recheckContrast(contrast, s).bgColor).toBe('#E6208C');
  });

  // Raising a font size can legitimately earn the exemption, so size and weight are
  // recomputed rather than carried over.
  it('re-earns the large-text exemption when the size is raised', () => {
    const patched = applyEdits(styles(), [edit('font-size', '28px')]);
    expect(recheckContrast(contrast, patched).isLargeText).toBe(true);
  });

  it('is a pass-through with nothing to measure', () => {
    expect(recheckContrast(null, styles())).toBe(null);
    expect(recheckContrast(contrast, null)).toBe(contrast);
  });
});

describe('expandBox / expandRadius', () => {
  it('expands one, two, three and four values', () => {
    expect(expandBox('8px')).toEqual({ top: '8px', right: '8px', bottom: '8px', left: '8px' });
    expect(expandBox('8px 12px')).toEqual({ top: '8px', right: '12px', bottom: '8px', left: '12px' });
    expect(expandBox('1px 2px 3px')).toEqual({ top: '1px', right: '2px', bottom: '3px', left: '2px' });
    expect(expandBox('1px 2px 3px 4px')).toEqual({ top: '1px', right: '2px', bottom: '3px', left: '4px' });
  });

  it('leaves a single radius single', () => {
    expect(expandRadius('10px')).toBe('10px');
    expect(expandRadius('10px 18px')).toBe('10px 18px 10px 18px');
  });
});
