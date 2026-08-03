import { describe, it, expect } from 'vitest';
import { modeDiff } from './modeDiff.js';
import { sampleEdits } from './sampleEdits.js';

const styles = (over = {}) => ({
  element: { tag: 'button', selector: 'button.btn' },
  layout: { display: 'flex', position: 'static', gap: '7px' },
  dimensions: { width: '149px', height: '40px' },
  spacing: {
    padding: { top: '10px', right: '18px', bottom: '10px', left: '18px' },
    margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' },
  },
  typography: {
    text: 'Start free trial', placeholder: null, fontFamily: 'Inter', fontSize: '15px',
    fontWeight: '600', lineHeight: '20px', letterSpacing: 'normal', colorHex: '#F1F1F3',
  },
  colors: { backgroundColorHex: '#E6208C', colorHex: '#F1F1F3' },
  border: {
    width: '1px', radius: '10px', colorHex: '#C4187A',
    topWidth: '1px', rightWidth: '1px', bottomWidth: '1px', leftWidth: '1px',
    topStyle: 'solid', rightStyle: 'solid', bottomStyle: 'solid', leftStyle: 'solid',
  },
  effects: { boxShadow: null, opacity: null, transform: null, overflow: 'hidden' },
  image: null,
  background: { backgroundColorHex: '#E6208C', backgroundImage: null },
  ...over,
});

const contrast = { ratio: 3.12, ratioLabel: '3.12:1', textColor: '#F1F1F3', bgColor: '#E6208C', grade: 'Fail', isLargeText: false };
const section = (diff, id) => diff.sections.find((s) => s.id === id);

describe('modeDiff', () => {
  it('counts what each mode puts on screen', () => {
    const diff = modeDiff(styles(), contrast);
    expect(diff.counts.inspect).toBeGreaterThan(0);
    expect(diff.counts.edit).toBeGreaterThan(0);
  });

  // The drawing belongs to the mode where it is read; the fields belong to the mode where
  // values are hit. That difference is a decision, and the diff is how it stays one.
  it('names the box model as read-only and the size fields as editable-only', () => {
    const layout = section(modeDiff(styles(), contrast), 'layout');
    expect(layout.inspectOnly).toContain('Box model');
    expect(layout.editOnly).toEqual(expect.arrayContaining(['Size', 'Padding', 'Margin']));
  });

  it('finds the rows both modes agree on', () => {
    const layout = section(modeDiff(styles(), contrast), 'layout');
    expect(layout.both).toEqual(expect.arrayContaining(['Radius', 'Gap']));
  });

  // Overflow is deliberately unreachable in Edit — the panel says so rather than hiding it.
  it('reports a value Inspect shows and Edit cannot change', () => {
    expect(section(modeDiff(styles(), contrast), 'surface').inspectOnly).toContain('Overflow');
  });

  // Nothing caught this until the two headers were on one screen.
  //
  // DELETE THIS TEST WHEN THE SPELLING IS FIXED. It asserts a known bug on purpose, so
  // that fixing it fails loudly here and someone has to come and remove the tripwire —
  // rather than the diff quietly reporting a rename forever because nobody looked.
  it('still reports the Color / Colour split (tripwire — see tasks.md)', () => {
    const colour = section(modeDiff(styles(), contrast), 'color');
    expect(colour.renamed).toBe(true);
    expect([colour.inspectLabel, colour.editLabel]).toEqual(['Color', 'Colour']);
  });

  it('is empty rather than throwing for a missing element', () => {
    expect(modeDiff(null, null).sections).toEqual([]);
  });
});

describe('sampleEdits — derived, never typed', () => {
  it('takes its before from the value the page actually holds', () => {
    for (const edit of sampleEdits(styles())) {
      expect(edit.before).not.toBe(edit.after);
      expect(typeof edit.before).toBe('string');
    }
  });

  it('touches one row per section, so a strike means something', () => {
    const edits = sampleEdits(styles());
    expect(edits.length).toBeGreaterThan(1);
    expect(edits.length).toBeLessThanOrEqual(4);
  });

  it('uses the kebab-case name the change log is keyed by', () => {
    const properties = sampleEdits(styles()).map((e) => e.property);
    expect(properties.every((p) => p === p.toLowerCase())).toBe(true);
  });

  // The first side, not the shorthand: editing the shorthand would collapse a split row
  // into a linked one, which is a different specimen and an easier drawing.
  it('edits one side rather than collapsing a split row', () => {
    const properties = sampleEdits(styles()).map((e) => e.property);
    expect(properties).toContain('width');
    expect(properties).not.toContain('padding');
  });

  it('has nothing to say about an element it cannot read', () => {
    expect(sampleEdits(null)).toEqual([]);
  });
});
