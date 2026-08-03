# Awwdits Design System

Awwdits is a Chrome-extension side panel (~300px content) for reviewing web designs:
comment on elements, tweak the CSS, and export the result. The current direction is
**monochrome, wide-grotesque** — neutral grey surfaces, no chrome accent color, a bold
Special Gothic Expanded One display face, and Tabler icons. It is **dark-only**.

**Source of truth:** [`src/sidebar/tokens.css`](src/sidebar/tokens.css) — role-based
CSS custom properties (shadcn/Radix taxonomy). awwdits is dark-only, so the values live
**unconditionally on `:root`**; any context that loads the file (panel, Storybook, tests)
is dark by construction. Components read them through a thin `var()`-shim,
[`components/redesign/tokens.js`](src/sidebar/components/redesign/tokens.js)
(`COLOR.foreground` → `var(--foreground)`), so inline styles stay semantic — no raw hex
in component code, save a few documented exceptions: the brand mark gradient in
`InspectEmptyState` and the native color-input default in `EditorPanel`.

> Scope note: the **empty-state panel + header + tab bar** are fully on this system
> (designed in Figma node `2093:1241`). The **data views**
> (Health dashboard, inspector, editor) still use the earlier semantic-color system
> (see "Semantic" below) and haven't been redesigned to new frames yet.

## Theming
There is none. awwdits is dark-only: no light palette, no toggle, no persistence, no
`data-theme` attribute. Token values sit unconditionally on `:root`. The panel iframe
and App root are `border-radius: 16px`.

## Color (current tokens — values in `tokens.css`)

### Surfaces
**One material.** The panel canvas, the toolbar and the Changes popover are all
`#2D2D30` — awwdits is a single surface with things raised off it, not a dark panel
next to a lighter toolbar.

| Token (JS `COLOR.*` → CSS var) | Dark | Use |
|---|---|---|
| `background` → `--background` | `#2D2D30` | canvas: panel base **and all page-context chrome** |
| `surface` → `--surface` | `#3A3A3D` | raised: pills, active tab, secondary button, count badge, keycap, **and every input** |
| `surfaceHigh` → `--surface-raised` | `#45454A` | higher / innermost (box-model content) |

**Box-model accents** — data-viz, not theme roles. They say *these are the three boxes*
and nothing about correctness, which is why the teal stays clear of `success` and `info`
([D56](docs/design-principles.md)):

| Token (JS `COLOR.*` → CSS var) | Dark | Use |
|---|---|---|
| `boxMargin` → `--box-margin` | `#F0917D` | the margin box: its dashed edge, its label, its numbers |
| `boxPadding` → `--box-padding` | `#6FC5C0` | the padding box, matched to the coral's lightness |
| `boxFill` → `--box-fill` | teal @ 9% | the padding box's wash — a wash, not a surface |

**Inputs are raised, not recessed.** An edit-screen field, a dropdown and the comment
composer's textarea all sit at `--surface` — the same value as a *selected* toolbar tool,
because an input is an actionable, engaged surface, not a hole. The old
`--surface-recess` (`#181819`) is gone: once the canvas was lifted it read as a punched
hole, and keeping it at `--surface`'s value would have meant two token names for one
colour, which is the drift this system exists to prevent.

The elevation ladder is the toolbar's own, reused everywhere:
`canvas #2D2D30 → hover #37373C → raised #3A3A3D`.

> **Lifting the canvas costs contrast.** Every value above sits on `#2D2D30` now, which
> is lighter than the old `#1D1D20` canvas — so text on it lost ~0.7 of a ratio point.
> That is why `foregroundMuted`/`foregroundWeak` are **icons-only** (see *Text*), and why
> `--border` is `#3E3E40` rather than the old `#2A2A2D`, which would now be *darker* than
> the surface it divides and would have made every section rule vanish.

### Text — two readable levels, and that's the ceiling
| Token | Dark | Contrast on the canvas (`#2D2D30`) | Use |
|---|---|---|---|
| `foreground` | `#F1F1F3` | 12.17:1 | primary text — the values you came to read |
| `foregroundLabel` | `#A4A8B2` | 5.77:1 | **all other text**: labels, breadcrumbs, hints, captions, inactive tabs |
| `foregroundMuted` | `#747984` | 3.15:1 | icons / large glyphs only |
| `foregroundWeak` | `#777C87` | 3.28:1 | resting icons only |
| `foregroundSubtle` | `#4A4A4E` | 1.6:1 | decoration, and deliberately-ghosted *absence* (`0`, `none`, `/`) |

**There is no third text level, by arithmetic.** Below `foregroundLabel` (5.77:1) the
4.5:1 AA floor arrives almost immediately — an "annotation" grey would land near
`#949AA4` (4.85:1), a step too small to see. So secondary meaning is carried by **size,
mono-vs-sans, and strike-through**, never by a dimmer grey. An `ANNOTATION` tier used to
exist in `inspectorStyles.js`; it was dead code and is gone.

> `foregroundMuted` and `foregroundWeak` **fail WCAG AA for normal-size text** (3.15:1 /
> 3.28:1 against 4.5:1). They are icon colors — the toolbar's resting glyphs sit at
> `foregroundWeak`, which is right for a 20px icon and wrong for a 13px label. This is
> enforced, not aspirational: **every** remaining use of either token in the panel is an
> icon (the grip, the breadcrumb caret, the three header buttons, the steppers).
>
> **Known gap:** `foregroundSubtle` (1.6:1) still carries two *ghosted-absence* values —
> a `0` in the box model (`SpacingSection`) and a `none` in a muted `PropRow`. Those are
> text, so they are below AA. It is a deliberate device (a zero should recede so real
> values pop) and it predates the canvas lift, but it is a real gap, not a clean
> exemption. Decoration proper (the dashed box-model rules, the audit dot, the `/`
> breadcrumb separator) is legitimately non-text.

### Borders & interactive-state tokens
| Token | Dark | Note |
|---|---|---|
| `border` | `#3E3E40` | the toolbar's border; must stay *lighter* than the canvas |
| `borderWeak` | `#37373C` | quiet hover surface (tabs, rows), despite the name |
| `borderStrong` | `#4A4A50` | |
| `--surface-hover` | `#43434A` | for elements resting at `--surface` — above it |
| `--surface-active` | `#4B4B52` | |
| `--ring` (focus) | `rgba(255,255,255,.45)` |

### Semantic (data views + on-page findings — never chrome decoration)
`info` (blue `#1A73E8`), `warning` (`#E8A838`), `danger`/destructive (`#E8453A`),
`success`/positive (`#34A853`), each split into `-solid` (fills), `-foreground`
(on-surface text), `-muted` (tinted pill bg). Used by the Health/inspect views:
audit "violation loud / compliant quiet", contrast verdicts, and `gradeColor(score)`
(≥80 positive · 55–79 warning · <55 danger). **Not used in the empty-state chrome.**

On-page element highlights also use these: hovered = `warning`, selected = `info`,
measure target = `success`, measurement rules = `destructive`.

**Badge shades** (`--info-badge #1557B0`, `--warning-badge #8A5A00`,
`--success-badge #1E7E34`) are darker variants of those hues, for the one case where an
accent must carry white text. The `-solid` values cannot: white on `--warning-solid` is
2.08:1 and on `--success-solid` 3.06:1. Each badge shade clears AA (5.14–6.95:1).

### Brand gradient
The empty-state disc mark uses a fixed gradient (theme-independent), reproduced in
CSS from the Figma image fill:
`linear-gradient(135deg, #F7CFEC 0%, #FF3E97 42%, #FF6E77 68%, #FF9A5A 100%)`, with a
white crosshair on top.

### Comment identity (page annotations, not chrome)
Comment pins and their element highlight are magenta — `COMMENT.solid #E6208C`, tint
`#FF8FB1`, gradient `linear-gradient(135deg,#FF8FB1,#E6208C)`. In Figma it is the
`Note Pin` pair (`z3wqLduaMvdMsaTZMu9A7J`, node `38:68`), whose two states are the whole
rule: `In panel` and `On page` draw the same mark, and the pairing is the point (D9, D39).
This is **not** the brand gradient: the brand gradient marks the product, this marks a
comment. It lives on the page (pins, highlight) and on the one thing in chrome that stands
for a pin — the panel row's gutter disc. **The pin picture means there is a pin** (D39):
a note whose element is missing keeps the shape and the number but sits on
`surface/sunken`, and a record that only ever held edits gets a pencil instead.

## Typography
- **Special Gothic Expanded One** (`FONT.display` = `FONT.wordmark`) — wordmark,
  headings, tab labels, button labels. Wide grotesque, single Regular weight.
- **Special Gothic** (`FONT.sans`) — body / supporting UI text ("Medium" ≈ 500).
- **JetBrains Mono** (`FONT.mono`) — all data: hex, px, tokens, code, grades.
- All three loaded via Google Fonts in `index.html`. No serif — `FONT.serif` is a
  back-compat alias of `FONT.display`.
- **Tracking = −1.5%** (`* { letter-spacing: -0.015em }` in `styles.css`; scales per
  element). Uppercase overlines set their own positive tracking inline.

## Icons
**Tabler** (`@tabler/icons-react`), **filled variant** (`Icon…Filled`), re-exported
through [`components/redesign/icons.jsx`](src/sidebar/components/redesign/icons.jsx)
under plain aliases. Pass `size`; icons inherit `currentColor` (filled = `fill`, so
`stroke` is ignored). Figma sizes: mark `current-location` 24 · button `click` 20 ·
header `x` 20 · `pencil`/`check` edit. Chevrons (`chevron-left` back,
`chevron-up`/`down` steppers) and `refresh` (spinner) stay **outline**.

> Checked against Tabler 3.44 on 2026-08-03: `filled/chevron-down` **does** exist —
> `filled/chevron-up` does not, and neither does a filled `chevron-left` or `refresh`.
> A stepper needs its pair to match, so the whole chevron family stays outline. The rule
> is unchanged; only the reason was wrong. Everything else with a filled variant uses it —
> `link` and `check` were drawn stroked by mistake and were corrected the same day.

## Interaction states (interface-craft)
The panel is inline-styled, so `styles.css` state rules use `!important` scoped
**only** to `:hover` / `:active` / `:focus-visible` — never the resting state.
- **Focus:** neutral 2px `--ring` on `:focus-visible` (keyboard only), 2px offset.
- **Press:** `scale(0.98)` on `:active` for discrete buttons; navigation (`.awd-nav`)
  and header icon buttons opt out (no shift).
- **Secondary button** `.awd-btn` (e.g. "Pick element manually"): surface lifts to
  `--surface-hover` on hover, `--surface-active` on press; disabled stays at rest.
- **Header icon buttons** `.awd-iconbtn`: glyph brightens to `--foreground` on hover —
  **no background, no press-scale** (keeps header alignment stable).
- **Tabs** `.awd-tab`: subtle `--border-weak` hover; active tab is a neutral
  `--surface` pill with `foreground` label (no accent).
- **Rows** `.awd-row`, **breadcrumb** `.awd-crumb`: quiet hover.

## Motion

**Motion explains what changed, then stops** ([D60](docs/design-principles.md)). No spring,
no overshoot, no staggered cascade — the spring in the empty state *was* the harshness
([D40](docs/design-principles.md)). These are the values already in the code, not a target:

| | Duration | Curve | Where |
|---|---|---|---|
| State change — hover fill, colour | **100–120ms** | `ease` | rows, breadcrumb, every button and chip |
| Press | **60ms** | `ease` | `transform: scale(0.98)` on discrete buttons |
| Tooltip in | **130ms** | `ease` | opacity + `translateY(3px)` |
| Scroll-edge fade | **150ms** | `ease` | the changes list's top/bottom masks |
| Occasional-surface entrance | **260ms** | `cubic-bezier(0.23, 1, 0.32, 1)` | `.awd-empty` — fade + 6px rise |

**One curve for arrivals.** `cubic-bezier(0.23, 1, 0.32, 1)` is ease-out quint: it decelerates
hard and never passes its destination. Everything else is plain `ease`, because 120ms is too
short for a curve to be legible and a named easing there is decoration.

**Frequency sets duration.** A hover happens hundreds of times a session and gets 100ms; an
empty state is seen on arrival and can afford 260. Nothing in between has earned a number yet.

**Reduced motion is guarded where motion exists** — `.awd-empty` and the tooltip both drop to
no animation under `prefers-reduced-motion: reduce`. Any new entrance must do the same.

> **Two known gaps.** No page-context overlay animates in at all: the changes popover, the
> comment composer and the dialogs appear instantly, with no keyframes anywhere in
> `src/content/`. And [D40](docs/design-principles.md) specifies a **three-beat entrance on
> one easing curve** for the changes-panel empty state — that is designed in Figma and not
> in the code. Both are unbuilt intent, not decisions to preserve.

## The empty-state panel (canonical spec)
- **Panel:** 16px radius, `background` canvas, 1px `border`.
- **Header:** fixed **56px**, `padding 0 8px 0 16px`, 1px bottom `border`. Wordmark
  "awwdits" in Special Gothic Expanded One 13px; no right-side controls in this state.
- **Body:** `padding 80px 40px 13px`, centered, entrance fade+rise (`.awd-empty`,
  reduced-motion-guarded). Gaps: 28 (mark → text group), 32 (headline / divider /
  fallback), 12 (within groups).
  - **Mark:** 48px circle, brand gradient bg, white `current-location` 24px.
  - **Headline:** Special Gothic Expanded One 20px / line-height 1.3 / −1.5%.
  - **Subtext:** Special Gothic 13px / 1.6, `foregroundLabel`.
  - **Divider:** full-width 1px `border`.
  - **Pick element manually:** h40 button, `surface` bg + `borderStrong`, radius 8,
    `pl14 pr16`, `click` 20px icon + Special Gothic Expanded One 13px label.
  - **Hint:** Special Gothic 11px, `foregroundLabel`.
- **Bottom tab bar:** 8px padding, 1px top `border`, two equal **text-only** tabs
  (no icons), h40, radius 8, gap 12. Active = `surface` pill + `foreground` label;
  inactive = `foregroundLabel`. Special Gothic Expanded One 12px.

## Page-context overlays (content script)

**Source of truth:** [`src/content/overlayTokens.js`](src/content/overlayTokens.js).
The panel is an iframe that reads `tokens.css`; the overlays render into the *host page*,
which has no awwdits stylesheet, so they import this module instead. Nothing page-side may
hand-write a font stack **or any CSS colour function** —
[`overlayTokens.test.js`](src/content/overlayTokens.test.js) fails the build if it does.
Genuine non-styling uses (e.g. comparing a page's own computed color to `#000000`) opt out
with a `design-token-exempt` line comment.

**Colour is authored in OKLCH** (`RAMP`), not hex. The chrome neutrals lock hue at **286**
and chroma at **0.006**; lightness is the only thing that moves, so the ramp is
perceptually even. Every token's rendered sRGB is locked by a test — a mistyped digit is
still a valid colour, so nothing else would catch it. Requires Chrome 111+
(`minimum_chrome_version`). See [D21–D25](docs/design-principles.md).

⚠️ `src/sidebar/tokens.css` is **still hex and still unguarded** — see
[Q6](docs/open-questions.md).

**The toolbar is canonical.** Its resting surface defines the chrome — and, since the
canvas was lifted to meet it, the panel too. One surface, one border, no exceptions:

| | OKLCH | sRGB | Token |
|---|---|---|---|
| Chrome surface — toolbar, Edits popover, comment card, tooltip, context menu | `0.298 0.006 286` | `#2D2D30` | `COLORS.bg` |
| Chrome border (the only one) | `0.368 0.006 286` | `#3F3F42` | `COLORS.border` |
| Row / button hover | `0.340 0.006 286` | `#37373B` | `COLORS.hover` |
| Engaged tool, open chip, keycap, inputs | `0.393 0.006 286` | `#454549` | `COLORS.active` |
| Group divider | `0.400 0.006 286` | `#47474B` | `COLORS.divider` |
| Primary text — 12.19:1 | `0.959 0.006 286` | `#F1F1F5` | `COLORS.fg` |
| Any text under ~14px, and tool icons — 5.77:1 | `0.731 0.015 268` | `#A4A8B2` | `COLORS.label` |
| Keyboard focus ring | = `COLORS.fg` | `#F1F1F5` | `COLORS.focusRing` |
| Count badge | white @ 10% | — | `COLORS.badge` |

**The panel added four steps to the same ramp** — same hue, same chroma, lightness is still
the only thing that moves, and the ramp-discipline test now covers all nine:

| | OKLCH | sRGB | Token |
|---|---|---|---|
| Below the bar — the disc for a note with no pin (D39) | `0.245 0.006 286` | `#202023` | `COLORS.sunken` |
| Set into the bar — the empty-state page miniature | `0.270 0.006 286` | `#262629` | `COLORS.recess` |
| The stronger border — Copy over Import, `all similar` over `this element` | `0.520 0.006 286` | `#68686C` | `COLORS.borderStrong` |
| The picked element in the miniature (drawing only) | `0.600 0.006 286` | `#808084` | `COLORS.raised` |

> `COLORS.recess` is **not** the `--surface-recess` the sidebar dropped. That one was a
> canvas — a punched hole behind real UI, which is why it went. This one is a drawing: a
> page seen from outside, in an illustration that is never interactive.

Three more alpha roles, white over whatever is behind them. They are alpha for the reason
`badge` is: a row lifts to `hover` under the pointer, and an opaque ground would vanish
underneath it — `COLORS.received` (5.5%) is a message from the other side, `COLORS.group`
(4%) the whole *Not on this page* group, `COLORS.edge` (38%) the selection outline in the
miniature. **Provenance is a named ground, not a magenta rail** ([D38, D47](docs/design-principles.md)),
and the ground always says it in words too: *Their reply*.

**Engaged sits 0.053 above hover, and a test holds it there.** At 0.011 — where it used to
be — "this tool is ON" and "my pointer is here" were the same picture. `COLORS.active` is
the single knob: change it and every engaged surface follows.

Shadows are tokens too (`SHADOW.toolbar` / `card` / `tooltip` / `menu` / `pin` / `panel` /
`keycap`); they were the last raw `rgba()` in the layer.

A popover is the toolbar unfolding, not a hole in the page — and the panel behind it is
the same material again. There is no darker canvas to fall back to any more.

**Type:** the three faces from *Typography* above, via `FONT.display` / `FONT.sans` /
`FONT.mono`. Sizes are `SIZE.sm 11` · `md 12` · `base 13` — nothing else, no fractional
steps. Fonts load through `ensureOverlayFonts()` (idempotent; any overlay may call it),
which requests the same weights as the panel's `index.html` so a glyph renders identically
in both contexts. **Special Gothic ships a single Regular** — any weight but 400 on it
renders synthetic-bold. Only `FONT.mono` has real 500/600.

The 32×32 drag handle lives in the left column outside the iframe, dropped
`margin-top: 28px` and rounded `8px 0 0 8px` so it clears the rounded corners.

## The awwditing panel (2026-08-03)

`src/sidebar/`, the surface that appears when an element is selected. **Designed in Figma,
not yet in code** — page `Awwditing Panel` in `z3wqLduaMvdMsaTZMu9A7J`.

**Type floor: 12.** The ramp in this surface is **12 / 13 / 16** and nothing below
([D55](docs/design-principles.md)). Two styles hold it — `Display/Label 12` for section
headers and `Data/12 Medium` for the verdict pill. `Data/16 Medium` is the value size: the
thing you came to read, and the largest text in the panel.

> The floor is **this surface only**. `Data/11`, `Data/11 Medium` and `Body/11` are still
> used by the Changes Panel and the toolbar — see [Q9](docs/open-questions.md).

The specimen's 17px family name and 35px `Aa` are exempt: they are set in the **inspected
page's** typeface, not ours.

**The box model is drawn in two accents** ([D56](docs/design-principles.md)). Each box
carries its colour on its dashed edge, its label and its numbers:

| Box | Token | Note |
|---|---|---|
| margin | `illus/margin` → `accent/margin` | Coral, the DevTools convention. A data-viz accent, not a theme role |
| padding | `illus/padding` → `accent/padding` | Teal, matched to the coral's lightness. Fill is `surface/padding-box` |
| content | `surface/engaged` | Neutral — it is the element itself, not spacing |
| radius | `text/label` | Neutral on the corners. Radius is shape, not spacing |

A `0` still recedes to `text/muted` in either box. The teal is deliberately clear of
`accent/success` and `accent/info`, which mean *findings*.

**`text/success` + `surface/success-muted`** were added to Chrome for the AA Pass verdict —
the collection had danger and warning pairs but no success.

## Spacing & radius
`SPACE = { xs:4, sm:8, md:12, lg:16, xl:24 }` (4px grid). `RADIUS = { xs:2, sm:4,
md:8, lg:12 }`; swatches/bars 2, controls 4, cards/tabs/buttons 8, panel 16.

## Data views (earlier system, pending redesign)
Health dashboard, inspector, and editor still use the earlier work: mono data values,
`gradeColor` health, the shared **audit row** (`Overview/AuditRow.jsx` — violations
loud / compliance quiet), **property row** (`Inspector/PropRow.jsx`), monochrome
**box model** (`Inspector/SpacingSection.jsx`), and the single-source **contrast
verdict** (`inspectorStyles.js#contrastVerdict`). These will move to the new visual
system when frames exist.
