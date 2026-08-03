// Page-context design tokens — the single source of truth for every awwdits overlay
// that renders into the host page (toolbar, popovers, tooltip, context menu, pins,
// highlights, measurement canvas).
//
// Why this file exists: the panel is an iframe and reads tokens.css through the
// var()-shim in components/redesign/tokens.js. Page-context overlays have no
// stylesheet of their own, so they used to restate hex by hand — which drifted into
// 43 distinct colors, four near-identical blacks, and three typefaces that were never
// part of the brand. Everything page-side now imports from here instead.
//
// The TOOLBAR IS CANONICAL. Its resting surface defines the chrome; every other
// floating surface matches it exactly. Values mirror src/sidebar/tokens.css — when
// that file changes, change this one.
//
// ── Colour is authored in OKLCH ───────────────────────────────────────────────
// Every value below is a [L, C, H] triple, not a hex string. The point is that a ramp
// can actually BE a ramp: the chrome neutrals lock hue at 286 and chroma at 0.006 and
// move only lightness, so the steps are perceptually even. The old hand-picked hex held
// hue steady but let chroma wander 0.0034 → 0.0087 with no pattern — invisible by eye,
// obvious once measured.
//
// The cost of authoring in OKLCH is that a typo is still a valid colour: 0.393 and 0.939
// both parse and only one is right. So overlayTokens.test.js locks the converted sRGB of
// every token. Change a number and the suite prints the exact hex you moved from and to.
// Never "fix" that test by updating its expectations — update it only when you MEAN to
// move a colour.
//
// Requires Chrome 111+ for oklch() — pinned via minimum_chrome_version in manifest.json.
import { oklch, oklchToHex } from '../utils/color/oklch.js';

// ── The ramp ──────────────────────────────────────────────────────────────────
// Exported so tests can assert on the numbers rather than on formatted strings.
// Chrome neutrals: hue 286, chroma 0.006, L is the only thing that moves.
export const RAMP = {
  // chrome — one hue, one chroma, nine lightnesses
  sunken:   [0.245, 0.006, 286],   // set BELOW the bar: the disc for a note with no pin
  recess:   [0.270, 0.006, 286],   // a surface set into the bar — the empty-state miniature
  bar:      [0.298, 0.006, 286],   // the bar and every floating surface
  hover:    [0.340, 0.006, 286],   // pointer is over a control
  border:   [0.368, 0.006, 286],   // the one chrome border
  divider:  [0.400, 0.006, 286],   // hairline between groups
  engaged:  [0.393, 0.006, 286],   // a tool is ON
  mid:      [0.520, 0.006, 286],   // the strongest chrome border — Copy outranking Import
  raised:   [0.600, 0.006, 286],   // the picked element in the empty-state miniature

  // ink
  fg:       [0.959, 0.006, 286],   // primary text
  label:    [0.731, 0.015, 268],   // any text under ~14px, and resting tool icons
  muted:    [0.5756, 0.0179, 266.19],
  weak:     [0.5858, 0.0178, 266.19],

  // accents — hues preserved exactly from the shipped palette
  info:            [0.574, 0.1946, 257.9],
  infoBadge:       [0.4704, 0.1559, 257.92],
  warning:         [0.774, 0.143, 77],
  warningBadge:    [0.5078, 0.108, 73.3],
  success:         [0.648, 0.1603, 148.5],
  successBadge:    [0.522, 0.1403, 146.94],
  destructive:     [0.625, 0.2015, 28.2],
  danger:          [0.7449, 0.1269, 25.83],

  // comment identity
  commentSolid:    [0.614, 0.2377, 354.8],
  commentTint:     [0.779, 0.1394, 1.41],

  white:    [1, 0, 0],
  black:    [0, 0, 0],
};

const c = (name, alpha = 1) => oklch(...RAMP[name], alpha);

// ── Chrome ────────────────────────────────────────────────────────────────────
// One surface, one border. Every floating overlay uses these — no exceptions.
export const COLORS = {
  bg: c('bar'),           // --background        all floating chrome AND the panel canvas
  border: c('border'),    // --border            the only chrome border
  divider: c('divider'),  // hairline between groups; lighter than bg so it actually reads

  // A second border, one step up. It exists so one control can outrank another WITHOUT
  // introducing a fill — Copy over Import in the panel header, 'all similar' over 'this
  // element' on the scope pill. A fill would have made the least important thing in a row
  // the brightest mark in the panel.
  borderStrong: c('mid'),

  // Two surfaces the bar does not have: one BELOW it and one set INTO it. `sunken` is the
  // disc for a note with no pin — the pin picture means there is a pin, so an unplaced note
  // gets the shape and the number on a darker ground instead (D39). `recess` is the page
  // miniature in the empty state.
  sunken: c('sunken'),
  recess: c('recess'),

  // Drawing-only, both of them: the empty state renders a page in miniature in awwdits'
  // own selection language (D40). `raised` is the picked element's bar, `edge` its outline.
  // Nothing in that illustration reaches `fg` — a pass at full foreground read as harsh.
  raised: c('raised'),
  edge: oklch(...RAMP.white, 0.38),

  // The panel iframe's backdrop. Same value as `bg` now that the canvas was lifted to
  // meet the toolbar, but kept separate because it tracks the panel's `--background`.
  panelBg: c('bar'),

  // Text. Contrast is measured against `bg` — respect the split below.
  fg: c('fg'),            // --foreground        primary text                 12.19:1
  label: c('label'),      // --foreground-label  ANY text under ~14px          5.77:1 (AA)
  muted: c('muted'),      // --foreground-muted  icons/glyphs ONLY             3.15:1 (AA-large)
  weak: c('weak'),        // --foreground-weak   legacy resting icons ONLY     3.28:1 (AA-large)

  hover: c('hover'),      // button/row hover
  // Engaged tool / open chip / keycap / inputs. Sits 0.053 L above `hover`; it used to sit
  // 0.011 above, which made "a tool is ON" and "my mouse is here" the same picture. The
  // separation is enforced by a test — see overlayTokens.test.js.
  active: c('engaged'),

  // The count badge sits *inside* the chip, so it must stay legible against three
  // different backdrops: the bar at rest, `hover`, and `active` when the popover is open.
  // An opaque value can't. Alpha-white composites over whatever is behind it.
  badge: oklch(...RAMP.white, 0.10),

  // Provenance is a named ground, not a rail (D38). Both are white-alpha for the same
  // reason `badge` is: a row lifts to `hover` under the pointer, and an opaque ground
  // would vanish underneath it. Alpha composites over whatever the row is doing.
  received: oklch(...RAMP.white, 0.055),        // a message from the other side
  group: oklch(...RAMP.white, 0.04),            // the whole "Not on this page" group

  // `bg` at zero alpha, for the gradient that says the list continues past the foot.
  // Named rather than `transparent` because a gradient to `transparent` is a gradient to
  // transparent BLACK in any engine that doesn't premultiply — a grey smear, not a fade.
  fade: oklch(...RAMP.bar, 0),

  danger: c('danger'),                          // --destructive-foreground
  dangerMuted: oklch(...RAMP.destructive, 0.16),

  // Backdrop behind a modal overlay (the paste-review dialog). Dark enough to push the
  // host page back without hiding it — you should still see the page you're annotating.
  scrim: oklch(...RAMP.black, 0.45),

  // Keyboard focus. White, because it is the one value in the chrome that never means
  // state — an accent ring would be read as "selected". Never remove without replacing:
  // before this existed, tabbing through the toolbar showed nothing at all.
  focusRing: c('fg'),
};

// ── Elevation ────────────────────────────────────────────────────────────────
// Shadows live here for the same reason colours do: three overlays render the same
// card, and keeping the triplet in one place is what stops them drifting apart one
// shadow at a time.
const shadowInk = (a) => oklch(...RAMP.black, a);
export const SHADOW = {
  toolbar: `0 16px 40px -12px ${shadowInk(0.7)},0 2px 8px ${shadowInk(0.4)}`,
  card: `0 26px 64px -18px ${shadowInk(0.85)}`,
  tooltip: `0 12px 32px -10px ${shadowInk(0.75)},0 2px 8px ${shadowInk(0.4)}`,
  keycap: `inset 0 1px 0 ${oklch(...RAMP.white, 0.07)},0 1px 1.5px ${shadowInk(0.35)}`,
  menu: `0 8px 32px ${shadowInk(0.45)}`,
  pin: `0 2px 10px ${shadowInk(0.28)}`,
  // The panel iframe sits against the host page rather than floating over it, so it is
  // deliberately the shallowest of the set.
  panel: `0 8px 32px ${shadowInk(0.18)},0 2px 8px ${shadowInk(0.1)}`,
};

// ── Surfaces ─────────────────────────────────────────────────────────────────
// The floating-card chrome, as a ready-to-use cssText fragment. Three overlays
// (comment composer, changes popover, paste dialog) all render the same card.
// Each fragment ends in `;` so it concatenates cleanly with per-overlay geometry.
export const SURFACE = {
  card: `background:${COLORS.bg};border:1px solid ${COLORS.border};border-radius:14px;` +
    `box-shadow:${SHADOW.card};box-sizing:border-box;`,
};

// `muted`/`weak` fail WCAG AA for normal-size text on `bg` (3.15:1 / 3.28:1). They are
// for icons and large glyphs only. Any text under ~14px uses `label` or `fg`.
//
// The toolbar's three tool icons used to sit on `weak` and read as disabled. They carry a
// button's whole meaning with no text label, so they are held to a label's contrast and
// use `label` instead. `weak` remains for genuinely secondary glyphs.

// ── Accents (data findings: hover / selected / measure) ───────────────────────
// The `*Badge` shades are darker variants of the SAME hue, added because the solids
// cannot carry white text — warning is 2.08:1 and success 3.06:1 against white.
// Each badge shade clears 4.5:1, asserted in the token test.
export const ACCENT = {
  info: c('info'),                              // selected element
  infoMuted: oklch(...RAMP.info, 0.10),
  infoBadge: c('infoBadge'),                    // white text 6.95:1

  warning: c('warning'),                        // hovered element
  warningMuted: oklch(...RAMP.warning, 0.10),
  warningBadge: c('warningBadge'),              // white text 5.93:1

  success: c('success'),                        // measure target
  successMuted: oklch(...RAMP.success, 0.10),
  successBadge: c('successBadge'),              // white text 5.14:1

  destructive: c('destructive'),                // measurement rules

  onAccent: c('white'),                         // text on any *Badge fill — not a theme role
};

// ── Comment identity ─────────────────────────────────────────────────────────
// Pins and their element highlight. Magenta is deliberate (Figma comment convention)
// and is NOT the brand gradient — the brand gradient marks the product, this marks a
// comment.
export const COMMENT = {
  solid: c('commentSolid'),
  tint: c('commentTint'),
  muted: oklch(...RAMP.commentSolid, 0.08),
  gradient: `linear-gradient(135deg,${c('commentTint')} 0%,${c('commentSolid')} 100%)`,
  onPin: c('white'), // the pin's index numeral, on the gradient
};

// ── Type ─────────────────────────────────────────────────────────────────────
// Three faces, matching DESIGN_SYSTEM.md: display for labels, sans for prose,
// mono for data (hex, px, selectors, dimensions). Nothing else.
export const FONT = {
  display: '"Special Gothic Expanded One","Arial",sans-serif', // labels, titles
  sans: '"Special Gothic",system-ui,sans-serif',               // prose, body
  mono: '"JetBrains Mono",ui-monospace,monospace',             // all data
};

// Only these sizes. 11 = dense data, 12 = secondary, 13 = body/label.
export const SIZE = { sm: '11px', md: '12px', base: '13px' };

// Loaded weights, page-context. Special Gothic faces ship a single Regular, so ANY
// weight other than 400 on them renders synthetic-bold. JetBrains Mono has 400/500/600.
export const WEIGHT = { regular: 400, medium: 500, semibold: 600 };

// Resolved sRGB for a token, for the rare caller that needs a real hex (canvas APIs
// that predate oklch, and the tests). Not for styling — style with the tokens above.
export const hexOf = (name) => oklchToHex(...RAMP[name]);

// ── Font loading ─────────────────────────────────────────────────────────────
// The overlays live in the host page, which has no awwdits stylesheet. Idempotent —
// every overlay may call it. Weights match src/sidebar/index.html so a glyph renders
// identically in the panel and on the page.
const FONT_STYLE_ID = 'awwdits-overlay-fonts';

// The families are vendored (see public/fonts/README.md) and loaded from the extension,
// NOT from Google. The overlays live in the host page, so a <link> to fonts.googleapis.com
// was governed by the PAGE's CSP: strict-CSP sites (GitHub: font-src github.githubassets.com)
// blocked it and every face silently fell back to Arial. Extension URLs sidestep the page's
// policy, and nothing is requested from a third party.
//
// JetBrains Mono is a variable font — one file serves 400-700, hence the weight range rather
// than four faces. The Special Gothic families ship Regular only.
const FACES = [
  { family: 'Special Gothic Expanded One', file: 'special-gothic-expanded-one-latin.woff2', weight: '400' },
  { family: 'Special Gothic',              file: 'special-gothic-latin.woff2',              weight: '400' },
  { family: 'JetBrains Mono',              file: 'jetbrains-mono-latin.woff2',              weight: '400 700' },
];

export function ensureOverlayFonts() {
  if (document.getElementById(FONT_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = FONT_STYLE_ID;
  style.textContent = FACES.map(f => `@font-face{font-family:'${f.family}';` +
    `src:url('${chrome.runtime.getURL('fonts/' + f.file)}') format('woff2');` +
    `font-weight:${f.weight};font-style:normal;font-display:swap;}`).join('');
  (document.head || document.documentElement).appendChild(style);
}
