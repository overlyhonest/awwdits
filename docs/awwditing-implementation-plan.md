# Implementation plan — the awwditing screen

**Written 2026-08-03. For a fresh chat.** The design is finished and lives in Figma
(`z3wqLduaMvdMsaTZMu9A7J`, page **`Awwditing Panel`** `135:77`). It is not in code; this is
the plan to close that gap.

**Scope: the Inspect mode only.** Nothing in this plan touches `EditorPanel.jsx`.
[Q8](open-questions.md) — the two contradictory edit-screen designs — was **resolved
2026-08-03**, and Edit now has its own plan:
[edit-screen-implementation-plan.md](edit-screen-implementation-plan.md). The two are
complementary; this one first, since Edit's `editShape.js` mirrors `inspectShape.js`.

Read first: [audit-awwditing-panel.md](audit-awwditing-panel.md) and
[D51–D56](design-principles.md). The audit's banner matters — section A survives, B1 is
withdrawn, C4 is reversed.

**Governing rule:** *extend, never re-found* ([CLAUDE.md](../CLAUDE.md)). If something cannot
extend, raise it before doing it.

**Before calling anything done:** `npx vitest run` and `npm run build` must both pass. Pure
logic gets unit tests; React components in `src/sidebar/` cannot be unit-tested (vitest runs
in `node`, no jsdom — [D19](design-principles.md)), so they get browser verification and you
say plainly which is which.

**The shape of the work:** 127 value rows become 66 across twelve element types. Most of it
is deletion, and **eight of the changes are corrections rather than additions** — a wrong
value replaced by a right one adds nothing to the screen.

---

## Phase 0 — Tokens (do this first; the box model binds to it)

`src/sidebar/tokens.css`, then the shim in `components/redesign/tokens.js`.

The box model is drawn in two accents now ([D56](design-principles.md)). One of them is
already in the code as a hardcoded hex.

| Token | Value | Why |
| --- | --- | --- |
| `--box-margin` | `#f0917d` | The coral. Currently hardcoded as `MARGIN_COLOR` in `SpacingSection.jsx:15` and named a documented exception in DESIGN_SYSTEM.md — this retires that exception |
| `--box-padding` | `#6fc5c0` | New. The cool counterpart, matched to the coral's lightness so neither number shouts louder |
| `--box-fill` | teal at 9% | **Already exists** at `rgba(255,255,255,.045)`. Change the value; do not add a second name |

**Verified 2026-08-03:** `--success-solid` / `--success-foreground` / `--success-muted`
already exist (`tokens.css:80–82`), so the AA Pass verdict needs no new colour in code —
that gap was Figma-only. And `--box-fill` is already there at `tokens.css:28`, surfaced as
`COLOR.boxFill`.

Expose the two new ones through `tokens.js` as `COLOR.boxMargin` / `COLOR.boxPadding`,
beside the existing `COLOR.boxFill`.

> **The teal must stay clear of `--success-solid` and `--info-solid`.** Those mean
> *findings* in this system; the box accents are data-viz and mean nothing about
> correctness ([D56](design-principles.md)).

**Note for whoever does [Q6](open-questions.md):** these go in as hex because
`tokens.css` is still 33 hex values and is not covered by the drift guard. When the sidebar
migrates to OKLCH they sweep with everything else. Do not hand-write an `oklch()` here in
the meantime — that is exactly what [D22](design-principles.md) warns about.

---

## Phase 1 — `inspectShape.js`, the spine

**Do this before touching any component.** It is the whole plan's load-bearing piece and the
only part that can be tested.

New file: `src/sidebar/inspect/inspectShape.js`, modelled directly on
[`notes/panelRow.js`](../src/sidebar/notes/panelRow.js) — a pure function that decides what
a surface is shaped like, because the DOM code that renders it cannot be reached by a test.

```js
/**
 * @returns {{ sections: Array<{ id, label, rows: Array<{ key, label, value, token? }> }> }}
 */
export function inspectShape(styles, contrast) { … }
```

It answers three questions in one place:

1. **Which sections exist.** Layout · Typography · Color · Surface · Image — and each only
   when it has something in it.
2. **Which rows are in them**, after [D52](design-principles.md): a property renders only
   when it has a value. `none`, `auto`, `0% 0%`, `Gap: 0px`, `Tracking: 0em` are defaults,
   not information.
3. **Whether the element owns text**, after [D54](design-principles.md) — which governs
   Typography, the contrast verdict *and* the text swatch, in that one place instead of
   three.

**This is a correctness rule, not only a density one.** Today `EffectsSection` appears
*because* `overflow` or `transform` is set and then renders neither — the visibility
condition and the content are derived separately and have drifted apart. Derive both from
the same list and that class of bug cannot come back.

**Tests — `src/sidebar/inspect/inspectShape.test.js`.** This is where the audit's findings
become permanent:

- A container with no own text yields **no Typography section and no text swatch**
- An `<input>` **does** yield both (D54)
- An element with only `overflow` set yields a Surface section **containing an overflow row**
- An element with `Gap: 0px` yields **no gap row**; one with `Gap: 7px` does
- A pure-black background is **not** dropped (today `ColorSection.jsx:25` excludes `#000000`)
- Every section a shape reports is non-empty — assert it structurally, so the Effects bug is
  impossible rather than merely fixed

---

## Phase 2 — The eight corrections

No rows added, no layout moved. Smallest diff, highest confidence — do them before the
deletions so a regression has an obvious cause.

**2.1 — The contrast verdict is wrong, and the right answer is already computed.**
`inspectorStyles.js:31`. `contrastVerdict(ratio)` re-derives a verdict from the bare ratio
and returns *AA Large* at 3.12:1. `checkContrast()` already measured font size and weight,
already knows `isLargeText`, and already returns `grade: 'Fail'`. Take the whole object,
return the grade it computed. **Both call sites are wrong today** — `ColorSection` and
`EditorPanel` — so fixing the function fixes both.

> `src/utils/analyzers/contrastChecker.js` **has no test file.** Add one in the same commit;
> it is the single most consequential pure function in the panel.

**2.2 — Gate the text swatch.** `ColorSection.jsx:26`. `getComputedStyle().color` always
resolves, so a card, a modal and an input all draw an inherited colour labelled *text* — with
no verdict beside it, because the verdict *is* correctly gated. Route it through
`inspectShape`.

**2.3 — Form controls own their text.** `src/utils/helpers/elementText.js`. `hasOwnText`
returns false for `<input>`, which has no child nodes — so the element whose entire job is
displaying text gets no Typography and no verdict. Add the clause: `input`, `textarea`,
`select`. `elementText.test.js` already exists; extend it.

**2.4 — The image reports the wrong size.** `ImageSection.jsx:65`. `num(natural) ||
num(rendered)` prints the source file's size as if it were the element's. Show **rendered
first, source second** — both facts, and **no verdict on the ratio**
([D53](design-principles.md)). Add the `alt` row while you are here; it is extracted and
currently used only as an attribute on the preview.

**2.5 — Stop suppressing the box for images.** `InspectorPanel.jsx:52`. `isImage` turns off
Layout, Border, Background and Color wholesale, so a round avatar reads as square and an
icon shows no colour at all. Let `inspectShape` decide per section instead.

**2.6 — The shadow loses its geometry.** `EffectsSection.jsx:8` truncates at the first `)`,
so `rgba(…) 0px 2px 8px 0px` renders as the colour alone — and copy takes the truncated
string. Keep the whole value.

**2.7 — The gradient loses its stops.** `BackgroundSection.jsx:20` cuts at 50 characters,
which drops two of four colour stops. Same fix, same reason.

**2.8 — The stray flag fires on the wrong thing.** `SpacingSection.jsx:105`. `LayoutCell`
runs `isStray()` on whatever it is handed, including **Radius** — which is not spacing. On
the same screen the box model draws five genuinely off-grid padding and margin values with
no flag at all, because `EdgeNum` never checks.

- Move the check into `EdgeNum`, where the spacing numbers actually are
- Take it off `Radius`
- **Give the dot a tooltip** — *"Off the 4px grid"*. Today it is an unexplained amber dot
- The wording may say **off the 4px grid**. It may not say **wrong**
  ([D53](design-principles.md))

> `src/utils/analyzers/strayDetector.js` also has no test file. `spacingStrays()` is already
> correct — it is only the caller that is wrong — so a test here pins the boundary.

---

## Phase 3 — The deletions

Now the screen gets shorter. Nothing new is written in this phase.

**3.1 — Delete `ElementSummary.jsx`.** The breadcrumb already ends on the selector; the
summary row repeats it 20px later, and its right-hand slot has been empty since the stray
count was removed. Make the breadcrumb's last crumb copyable in its place
(`InspectZone.jsx` `PathBar`).

**3.2 — Layout keeps three cells.** `SpacingSection.jsx:137`. Drop **Direction** and
**Align** — you can see both on the page ([D52](design-principles.md)). Keep Display, Gap,
Radius.

**3.3 — Typography keeps three metrics.** `TypographyProperties.jsx:42`. Drop **Weight** —
the specimen already says `Semi Bold · 600` — and **Align**. Make **Tracking** conditional;
`0em` is a default. Removing Weight also frees the cell that was stranding Align alone on a
third row, so one deletion fixes the layout bug too.

**3.4 — Section headers go sentence case.** `InspectorPanel.jsx:149` sets
`textTransform: 'uppercase'`. [D41](design-principles.md) says sentence case and calls
uppercase micro-labels "a house style nobody asked for". The size is already 12; only the
transform goes.

**3.5 — The type floor.** Nine places in `src/sidebar/` set `fontSize: 11`. Raise them all
to 12 ([D55](design-principles.md)) — the box-model tags, the breadcrumb crumbs, the
specimen's weight line, the stray flag and the verdict pill. **Scope is this surface only**;
`src/content/` still uses 11 and that is [Q9](open-questions.md), not this plan.

---

## Phase 4 — Three sections become Surface

`BackgroundSection.jsx`, `BorderSection.jsx` and `EffectsSection.jsx` are three headers
spending **thirteen rows to carry four real values** on an ordinary button. They are one
idea — *what is drawn on the box* — so they become one section, rendering only rows that
have a value.

- Border's width, style and colour collapse to **one line**: `1px solid #C4187A`
- Radius does **not** come here. It stays a Layout cell and on the box-model corners
  ([B1 withdrawn](audit-awwditing-panel.md)) — stated twice, deliberately, never three times
- The background **colour** is absorbed by the Color section's swatch, which already shows
  the same value. Gradient and image stay in Surface
- Overflow, transform and opacity render **when set** — which is what closes the
  condition/content bug from Phase 1

Delete `CssVariablesSection.jsx`. A list of up to twenty `--var = value` rows makes the
reader do the join; the token belongs under the value it produces, which `ColorSection`
already does with `colorToken` / `bgToken`. **A value with no token under it is the
finding** — absence does the work, and costs no rows.

---

## Phase 5 — The three conditional rows

The only additions in the whole plan. Each appears **only when it is true**, so on the
twelve fixtures most panels never show them.

| Row | Shows when | Why it earns a row |
| --- | --- | --- |
| `position` | not `static` | It changes how you read every other number on the screen |
| `min/max` | **actually clamping** | It is what makes Edit's blocked-size notice predictable instead of a surprise |
| `text-transform` | set | You can see the caps. You **cannot** see whether they were typed or transformed — and that decides whether the note says *change the copy* or *remove the transform* |

All three are already extracted by `styleExtractor.js` and rendered nowhere.

**The min/max wording is the one piece of new copy in the design and it is unratified:**
*"min-height 64px is holding the height."* Everything else on the screen is either a
deletion or a value that already existed. Get it approved before shipping it.

**A link's underline deliberately gets no row** — it is extracted, and it is visible on the
page, so [D52](design-principles.md) refuses it. The rule holds when it is inconvenient.

---

## Verification

`src/sidebar/` is React and unreachable by vitest, so the same recipe as
[D20](design-principles.md): `npx vite --port 5199`, a throwaway harness that imports the
**real** `InspectZone` with fixture data, screenshot it at 320px, delete the harness.

Build the twelve fixtures from the Figma Edge cases section — they exist and they are the
specification: `button.btn-primary` · `article.card` · `input.email` · `div.modal` ·
`p.card-body` · `a.doc-link` · `span.eyebrow` · `img.avatar` · `svg.icon-search` ·
`header.site-header` · `div.card-grid` · `div.hero`.

**The card, the input and the icon are the three that matter** — each exposes a bug the
button never showed.

---

## Open decisions

- **The min/max sentence** (Phase 5). The only new copy.
- **[Q9](open-questions.md) — is the 12px floor product-wide?** This plan raises it on one
  surface. Leaving the product with two floors is the drift the token system exists to
  prevent, but raising it everywhere re-flows three shipped surfaces.
- **[Q6](open-questions.md) — the sidebar is not on OKLCH and not guarded.** Phase 0 adds
  two more hex values to a file that already has 33. That is consistent, not good.

## Not in this plan

- **Edit mode.** See [Q8](open-questions.md).
- **States** (hover / focus / active). Designed, then parked — resolving a state's cascade
  by hand is real work and deserves its own decision.
- **Value provenance** (what is set here vs inherited). Designed, then dropped as density
  the panel cannot afford.
- **`z-index`**, not extracted. **`viewBox`**, extracted and shown nowhere — under
  [D52](design-principles.md) it should be **deleted from the extractor**, not displayed.
