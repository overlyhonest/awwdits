import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { checkContrast, checkContrastFromHex } from './contrastChecker.js';

// The single most consequential function in the awwditing panel, and it had no test.
// Sub-job 4 — *be told if it's wrong* — is the only reason to open the panel instead of
// DevTools (D53), so the grade it computes is the product's core claim.
//
// It reads the DOM through exactly two globals, so a fake page is two plain objects. Not
// jsdom: vitest runs in node here by decision (D19), and stubbing the two calls this file
// makes keeps the real arithmetic under test rather than a re-implementation of it.
const el = (style, parentElement = null) => ({ style, parentElement });

const page = (root) => ({ documentElement: root });

function install(rootElement) {
  globalThis.getComputedStyle = (node) => node.style;
  globalThis.document = page(rootElement);
}

const html = el({ backgroundColor: 'rgb(255, 255, 255)' });

beforeEach(() => install(html));
afterEach(() => { delete globalThis.getComputedStyle; delete globalThis.document; });

describe('checkContrast — the grade, which is the whole point', () => {
  // The fixture that exposed the bug: a 15px semibold button label on brand pink.
  const button = () => el({
    color: 'rgb(241, 241, 243)',
    backgroundColor: 'rgb(230, 32, 140)',
    fontSize: '15px',
    fontWeight: '600',
  }, html);

  it('fails a 15px semibold label above 3:1, and does not call it large text', () => {
    const result = checkContrast(button());
    // Above 3:1 is exactly where the old ratio-only verdict said "AA Large" in amber.
    expect(result.ratio).toBeGreaterThan(3);
    expect(result.ratio).toBeLessThan(4.5);
    expect(result.isLargeText).toBe(false);
    expect(result.grade).toBe('Fail');
    expect(result.AA.passes).toBe(false);
  });

  // WCAG large text is ≥24px, or ≥18.66px AND weight ≥700. Nothing else qualifies, which
  // is why the ratio alone can never decide the verdict.
  it('treats 24px as large at any weight', () => {
    const large = el({ ...button().style, fontSize: '24px', fontWeight: '400' }, html);
    const result = checkContrast(large);
    expect(result.isLargeText).toBe(true);
    expect(result.grade).toBe('AA');
  });

  it('needs both the size and the weight for the bold exemption', () => {
    const style = { color: 'rgb(241, 241, 243)', backgroundColor: 'rgb(230, 32, 140)' };
    expect(checkContrast(el({ ...style, fontSize: '19px', fontWeight: '700' }, html)).isLargeText).toBe(true);
    expect(checkContrast(el({ ...style, fontSize: '19px', fontWeight: '600' }, html)).isLargeText).toBe(false);
    expect(checkContrast(el({ ...style, fontSize: '18px', fontWeight: '700' }, html)).isLargeText).toBe(false);
  });

  it('grades AAA only above 7:1', () => {
    const strong = el({ color: 'rgb(0, 0, 0)', backgroundColor: 'rgb(255, 255, 255)', fontSize: '16px', fontWeight: '400' }, html);
    expect(checkContrast(strong).grade).toBe('AAA');
  });

  it('answers nothing without an element', () => {
    expect(checkContrast(null)).toBeNull();
  });
});

describe('checkContrast — finding the background', () => {
  it('walks up to the first ancestor that actually paints one', () => {
    const card = el({ backgroundColor: 'rgb(0, 0, 0)' }, html);
    const inner = el({ backgroundColor: 'rgba(0, 0, 0, 0)' }, card);
    const text = el({ color: 'rgb(255, 255, 255)', backgroundColor: 'transparent', fontSize: '16px', fontWeight: '400' }, inner);
    expect(checkContrast(text).bgColor).toBe('#000000');
  });

  it('blends a translucent background over what is behind it', () => {
    // 50% black over white is mid grey — not black, which is what ignoring alpha gives.
    const veil = el({ backgroundColor: 'rgba(0, 0, 0, 0.5)' }, html);
    const text = el({ color: 'rgb(0, 0, 0)', backgroundColor: 'transparent', fontSize: '16px', fontWeight: '400' }, veil);
    expect(checkContrast(text).bgColor).toBe('#808080');
  });

  it('falls back to white when nothing up the tree paints', () => {
    const bare = el({ color: 'rgb(0, 0, 0)', backgroundColor: 'transparent', fontSize: '16px', fontWeight: '400' }, html);
    install(el({ backgroundColor: 'transparent' }));
    expect(checkContrast(bare).bgColor).toBe('#FFFFFF');
  });
});

describe('checkContrastFromHex', () => {
  it('grades a pair of hex colours at the normal-text bar', () => {
    expect(checkContrastFromHex('#000000', '#FFFFFF')).toMatchObject({ ratio: 21, grade: 'AAA' });
    expect(checkContrastFromHex('#777777', '#FFFFFF').grade).toBe('Fail');
  });

  it('answers nothing for an unparseable colour', () => {
    expect(checkContrastFromHex('#000000', 'rebeccapurple')).toBeNull();
  });
});
