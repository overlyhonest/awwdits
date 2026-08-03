// Drift guard for the page-context overlays.
//
// Two jobs:
//
//   1. NOTHING declares a colour outside overlayTokens.js. The overlays have no
//      stylesheet, so nothing structurally stops a contributor hand-writing a value —
//      which is exactly how this layer once reached 43 distinct colours, four
//      near-identical blacks and three off-brand typefaces.
//
//   2. THE NUMBERS IN overlayTokens.js STILL MEAN WHAT THEY SAY. This matters far more
//      now that colour is authored in OKLCH than it did when it was hex. `#3a3a3d` is
//      wrong in a way a reviewer can see; `oklch(0.939 0.006 286)` where 0.393 was meant
//      is wrong in a way nobody catches by eye. So every token's converted sRGB is
//      locked below, along with the contrast ratios and the ramp's internal discipline.
//
// If a lock fails, the message names the token and prints the hex you moved from and to.
// Do NOT relax the expectation to make it pass. Update it only in the same commit as a
// deliberate colour change, and say so in the message.
//
// Legitimate non-styling uses (e.g. comparing a page's computed colour against
// 'rgba(0, 0, 0, 0)') opt out with a `design-token-exempt` comment on the line.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RAMP, COLORS, ACCENT, COMMENT, SHADOW, hexOf } from './overlayTokens.js';
import { oklchToRgb, oklchToHex, contrast } from '../utils/color/oklch.js';

const DIR = dirname(fileURLToPath(import.meta.url));
const TOKENS_FILE = 'overlayTokens.js';
const EXEMPT = 'design-token-exempt';

const sourceFiles = readdirSync(DIR)
  .filter(f => f.endsWith('.js') && !f.endsWith('.test.js') && f !== TOKENS_FILE)
  .sort();

/** Blank out comment bodies, preserving line numbering, so prose about a font or a
 *  colour isn't mistaken for a declaration of one. `https://` is not a line comment. */
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
    .split('\n')
    .map(line => line.replace(/(^|[^:])\/\/.*$/, '$1'))
    .join('\n');
}

/** Every line of executable styling code, tagged with its origin. */
function lines() {
  return sourceFiles.flatMap(file => {
    const raw = readFileSync(join(DIR, file), 'utf8').split('\n');
    return stripComments(raw.join('\n'))
      .split('\n')
      .map((text, i) => ({ file, line: i + 1, text, raw: raw[i] || '' }))
      .filter(l => !l.raw.includes(EXEMPT));
  });
}

const HEX = /#[0-9a-fA-F]{3,8}\b/g;
// The migration to OKLCH would otherwise silently disarm this guard: the old rule only
// looked for hex, so `oklch(0.4 0.2 30)` written by hand in a content file would have
// sailed straight through. Every CSS colour function is caught, not just the new one.
const COLOR_FN = /\b(oklch|oklab|rgba?|hsla?|hwb|lab|lch|color)\s*\(/g;
const LITERAL_FAMILY =
  /(-apple-system|BlinkMacSystemFont|Segoe UI|SF Mono|Consolas|['"]Inter['"]|Special Gothic|JetBrains Mono)/;

describe('drift guard — nothing declares colour outside the token file', () => {
  it('declares no hex colors', () => {
    const found = lines()
      .flatMap(l => (l.text.match(HEX) || []).map(hex => `${l.file}:${l.line}  ${hex}`));
    expect(found).toEqual([]);
  });

  it('declares no raw colour functions — including oklch()', () => {
    const found = lines()
      .flatMap(l => (l.text.match(COLOR_FN) || []).map(fn => `${l.file}:${l.line}  ${fn}…`));
    expect(found).toEqual([]);
  });

  it('declares no literal font families', () => {
    const found = lines()
      .filter(l => LITERAL_FAMILY.test(l.text))
      .map(l => `${l.file}:${l.line}  ${l.text.trim().slice(0, 72)}`);
    expect(found).toEqual([]);
  });
});

// ── The locks ────────────────────────────────────────────────────────────────
// Every ramp entry, pinned to the sRGB it must produce. This is the safety net that
// makes authoring in OKLCH safe: a mistyped digit fails here with a readable diff.
const LOCKED = {
  sunken: '#202023',
  recess: '#262629',
  bar: '#2d2d30',
  hover: '#37373b',
  border: '#3f3f42',
  divider: '#47474b',
  engaged: '#454549',
  mid: '#68686c',
  raised: '#808084',
  fg: '#f1f1f5',
  label: '#a4a8b2',
  muted: '#747984',
  weak: '#777c87',
  info: '#1a73e8',
  infoBadge: '#1557b0',
  warning: '#e8a838',
  warningBadge: '#8a5a00',
  success: '#34a853',
  successBadge: '#1e7e34',
  destructive: '#e8453a',
  danger: '#f28b82',
  commentSolid: '#e6208c',
  commentTint: '#ff8fb1',
  white: '#ffffff',
  black: '#000000',
};

describe('token locks — the OKLCH numbers still resolve to the intended colours', () => {
  it('covers every ramp entry, so a new token cannot slip in unlocked', () => {
    expect(Object.keys(RAMP).sort()).toEqual(Object.keys(LOCKED).sort());
  });

  for (const [name, want] of Object.entries(LOCKED)) {
    it(`${name} resolves to ${want}`, () => {
      expect(`${name}=${hexOf(name)}`).toBe(`${name}=${want}`);
    });
  }

  it('keeps every token inside the sRGB gamut', () => {
    const clipped = Object.entries(RAMP)
      .filter(([, t]) => !oklchToRgb(...t).inGamut)
      .map(([name]) => name);
    expect(clipped).toEqual([]);
  });
});

describe('ramp discipline — the chrome neutrals are one ramp, not nine colours', () => {
  // The panel added four steps (sunken, recess, mid, raised). They join the ramp rather
  // than sitting beside it: same hue, same chroma, lightness is still the only thing that
  // moves. A new neutral that picks its own hue fails here.
  const CHROME = ['sunken', 'recess', 'bar', 'hover', 'border', 'divider', 'engaged', 'mid', 'raised'];

  it('shares a single hue', () => {
    const hues = new Set(CHROME.map(k => RAMP[k][2]));
    expect([...hues]).toEqual([286]);
  });

  it('shares a single chroma', () => {
    const chromas = new Set(CHROME.map(k => RAMP[k][1]));
    expect([...chromas]).toEqual([0.006]);
  });

  it('is ordered by lightness, sunken darkest', () => {
    const ls = ['sunken', 'recess', 'bar', 'hover', 'engaged', 'mid', 'raised'].map(k => RAMP[k][0]);
    expect(ls).toEqual([...ls].sort((a, b) => a - b));
  });

  // The two surfaces the panel added are the only ones that go DOWN from the bar. If either
  // ever creeps above it they stop being sunken and set-in, and the pictures they draw —
  // a note with no pin, a page seen from outside — stop being true.
  it('keeps sunken and recess below the bar', () => {
    expect(RAMP.sunken[0]).toBeLessThan(RAMP.bar[0]);
    expect(RAMP.recess[0]).toBeLessThan(RAMP.bar[0]);
  });
});

describe('state separation — engaged must never look like hover again', () => {
  // The audit finding this encodes: engaged sat 0.011 L above hover, so "this tool is ON"
  // and "my pointer is here" rendered as the same picture. 0.04 is the floor at which the
  // two remain tellable apart on the bar. Lowering this threshold reintroduces the bug.
  const MIN_DELTA_L = 0.04;

  it('keeps engaged measurably lighter than hover', () => {
    const delta = RAMP.engaged[0] - RAMP.hover[0];
    expect(delta).toBeGreaterThanOrEqual(MIN_DELTA_L);
  });

  it('keeps the engaged icon legible on the engaged fill', () => {
    expect(contrast(hexOf('fg'), hexOf('engaged'))).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the focus ring distinct from every chrome fill it can land on', () => {
    // The ring is drawn on the bar, on a hovered control and on an engaged one. It has to
    // clear the 3:1 non-text floor against all three or it disappears in one of them.
    expect(COLORS.focusRing).toBe(COLORS.fg);
    for (const surface of ['bar', 'hover', 'engaged']) {
      expect(contrast(hexOf('fg'), hexOf(surface))).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('contrast floors', () => {
  const bar = hexOf('bar');

  it('primary text clears AA on the bar', () => {
    expect(contrast(hexOf('fg'), bar)).toBeGreaterThanOrEqual(4.5);
  });

  it('label — used for ALL text under ~14px — clears AA on the bar', () => {
    expect(contrast(hexOf('label'), bar)).toBeGreaterThanOrEqual(4.5);
  });

  it('icon-only controls use label, not weak — they carry a button’s whole meaning', () => {
    // Guards audit item 03. `weak` is 3.28:1 and reads as disabled; an icon with no text
    // label beside it is doing a button label's job, so it is held to a label's contrast.
    // Asserted against the source, because the value only matters where it is applied.
    //
    // The panel joined the toolbar here: its trash, its per-line deletes and the reply
    // composer's send are all icon-only and were all sitting on `weak`.
    const offenders = ['toolbar.js', 'changesPopover.js']
      .filter(f => readFileSync(join(DIR, f), 'utf8').includes('COLORS.weak'));
    expect(offenders).toEqual([]);
    expect(contrast(hexOf('label'), bar)).toBeGreaterThanOrEqual(4.5);
  });

  it('icon-only tokens still clear the 3:1 non-text floor', () => {
    for (const k of ['muted', 'weak']) {
      expect(contrast(hexOf(k), bar)).toBeGreaterThanOrEqual(3);
    }
  });

  it('white text clears AA on every badge shade', () => {
    for (const k of ['infoBadge', 'warningBadge', 'successBadge']) {
      expect(contrast('#ffffff', hexOf(k))).toBeGreaterThanOrEqual(4.5); // design-token-exempt
    }
  });
});

describe('naming — the chip and the surface it opens agree', () => {
  // The chip was renamed Changes → Edits and the popover header was missed, so the bar
  // said one word and the panel it opened said another. Source-level because both are
  // DOM-only files that cannot be imported in the node test environment.
  const read = (f) => readFileSync(join(DIR, f), 'utf8');

  const chipWord = () => read('toolbar.js').match(/label\.textContent\s*=\s*'([^']+)'/);

  it('the toolbar chip and the popover title use the same word', () => {
    const chip = chipWord();
    const popover = read('changesPopover.js').match(/title\.textContent\s*=\s*'([^']+)'/);
    expect(chip).toBeTruthy();
    expect(popover).toBeTruthy();
    expect(`chip=${chip[1]} popover=${popover[1]}`).toBe(`chip=${chip[1]} popover=${chip[1]}`);
  });

  // The pair above was the only thing guarded, so two strings drifted anyway: the empty
  // state said "No changes yet" and its button said "Import comments" while the chip and
  // the header both said Edits. D28 settled the word; this makes the guard cover every
  // place a reader actually meets it. D18 keeps "Import" over "Paste" — only the noun is
  // being pinned here.
  it('every Import affordance names the same thing the chip does', () => {
    const chip = chipWord()[1].toLowerCase();
    const found = [...read('changesPopover.js').matchAll(/'Import ([a-z]+)'/g)].map(m => m[1]);
    expect(found.length).toBeGreaterThan(0);
    expect([...new Set(found)]).toEqual([chip]);
  });

  // The empty state is the first surface a receiver ever sees. Naming the list something
  // else there is the same bug as naming it something else on the chip.
  it('the empty state does not invent a rival noun for the list', () => {
    expect(read('changesPopover.js')).not.toMatch(/'No (changes|comments|notes|edits) yet/);
  });
});

describe('exports are usable CSS', () => {
  const groups = { COLORS, ACCENT, COMMENT };

  for (const [groupName, group] of Object.entries(groups)) {
    it(`${groupName} contains no undefined or malformed values`, () => {
      const bad = Object.entries(group)
        .filter(([, v]) => typeof v !== 'string' || v.includes('undefined') || v.includes('NaN'))
        .map(([k]) => `${groupName}.${k}`);
      expect(bad).toEqual([]);
    });
  }

  it('every SHADOW is a non-empty box-shadow string', () => {
    const bad = Object.entries(SHADOW)
      .filter(([, v]) => typeof v !== 'string' || !v.length || v.includes('undefined'))
      .map(([k]) => `SHADOW.${k}`);
    expect(bad).toEqual([]);
  });

  it('keeps the toolbar surface canonical — chrome shares one bg and one border', () => {
    expect(COLORS.bg).toBe(COLORS.panelBg);
    expect(hexOf('bar')).toBe('#2d2d30');
    expect(COLORS.border).toContain('oklch(');
  });
});
