# Design audit — the awwditing panel

Reviewed 2026-08-01. Scope: `src/sidebar/` — the panel that appears when an element is
selected. Inspect and Edit. **Nothing has been changed.** These are findings only.

Verified by rendering the real component tree (`InspectZone` → `InspectorPanel` /
`EditorPanel`) in a throwaway harness at 320px against a fixture button, not by reading
code alone. The harness has been deleted.

Out of scope by decision: `InspectEmptyState`, `TabBar` and the Health dashboard — all
unreachable from `App.jsx`, and the user chose to skip them.

> ⚠️ **Partly superseded, same day.** This document was written under the ruling that
> Inspect is a designer's DevTools and *completeness is the point*. That was reversed later
> on 2026-08-01: **legibility beats completeness**. The corrections are marked inline below
> — see B1 (withdrawn), C4 (reversed) and *Not findings* (reopened). The findings in
> section A survive unchanged; they are about values being **wrong**, not missing.
>
> The resulting design is the subtraction pass: twelve element types drawn today-vs-proposed,
> 127 value rows down to 66.

---

## The panel's job (established first, and not previously written down)

**Key job:** when I've picked an element that looks wrong, I want to see exactly what it
is made of and try a different value — so my feedback is a specific number, not a feeling.

| # | Sub-job | Lives in |
| --- | --- | --- |
| 1 | Confirm I grabbed the right element; climb to its parent | Path breadcrumb |
| 2 | Read what it's made of, so I never open DevTools | Inspect's 8 sections |
| 3 | Take a value with me | Click-to-copy on every value |
| 4 | **Be told if it's wrong**, not just shown the number | Contrast verdict, stray flag |
| 5 | Try the fix on the real page | Edit |
| 6 | Have my change recorded without doing anything | Auto-captured `before → after` |

Calls made during the audit, all the user's:

- ~~**Inspect is a designer's DevTools — completeness is the point.**~~ **Reversed the same
  day.** Completeness is what DevTools already does better; the panel's advantage is being
  *easier to read*. See the *Legibility* note at the end of this document. Findings that
  proposed cutting sections were dropped under the old ruling and are **live again**.
- **Sub-job 4 is why this isn't DevTools.** DevTools shows `3.12:1`; this says *Fail*.
  That judgement is the reason to open the panel at all — which is what makes A1 below
  the most serious finding in this document.
- **The two modes are deliberately different.** A read view optimises for scanning, an
  edit view for hitting a field. Each is audited on its own terms, so "Edit doesn't look
  like Inspect" is not by itself a finding.

**Nothing Inspect shows travels in the review.** `exportNotes.js` carries comments, edits,
the locator, var chains, theme and layout — no computed-CSS readouts. Inspect is a private
reading tool for the reviewer; the receiver never sees any of it.

---

## A — Structural

Problems with what the panel *is*. These matter most.

### A1 — The verdict is wrong, and the correct answer is already computed

`checkContrast()` ([contrastChecker.js:44](../src/utils/analyzers/contrastChecker.js#L44))
already measures font size and weight, derives `isLargeText`, and returns a correct
`grade` of `'AAA' | 'AA' | 'Fail'` plus `AA.passes`.

`contrastVerdict(ratio)`
([inspectorStyles.js:31](../src/sidebar/components/Inspector/inspectorStyles.js#L31))
throws all of that away and re-derives a verdict from the bare ratio:

```js
if (ratio >= 3.0) return { label: 'AA Large', fg: COLOR.warning, … };
```

On the fixture — a 15px/600 button label at **3.12:1** — the object says
`grade: 'Fail'`, `AA.passes: false`. WCAG large text needs ≥24px, or ≥18.66px **and**
weight ≥700 ([constants.js:45](../src/utils/constants.js#L45)); 15px semibold is neither.

**The panel renders an amber "AA Large".** A designer reads amber-plus-"AA" as borderline
acceptable and ships it.

The one job that distinguishes this from DevTools gives a wrong answer, in the direction
of false reassurance, while holding the right answer in the same object. It is wrong in
both places the verdict appears — `ColorSection` and `EditorPanel` both call it.

**Fix:** pass the whole `contrast` object to `contrastVerdict`, use `grade`, and reserve
"AA Large" for elements whose text genuinely is large.

### A2 — The stray flag fires on the wrong things and misses the right ones

`strayDetector.js` says plainly what it is for: *"the one signal we can compute from a
single element is **spacing** off the base grid"*. `spacingStrays()` honours that — padding,
margin, gap only.

`LayoutCell` ([SpacingSection.jsx:104](../src/sidebar/components/Inspector/SpacingSection.jsx#L104))
calls the raw `isStray()` on whatever value it is handed, including **Radius**. On the
fixture that flags `10px` radius as an off-grid spacing value. A 10px radius is a normal
design-system value; radius is not spacing.

Meanwhile the box model draws padding `18 / 18 / 10 / 10` and margin `24` — **five values
genuinely off the 4px grid** — with `EdgeNum`, which never checks `isStray` at all.

So on one screen the panel flags one value that isn't a problem and stays silent about
five that are. Both directions of failure at once.

**Compounding it: the amber dot has no legend.** No label, no tooltip, no key. A designer
sees a dot and cannot find out what it means. Sub-job 4 is *be told if it's wrong* — this
tells you *something* is wrong and refuses to say what.

### A3 — Edit's box cross has no labels; you cannot tell padding from radius

Edit's Layout opens with nine near-identical fields in a 3×3. Four corners are
**border-radius**, four edges are **padding**, the centre is W/H. The only text is
"Corners" beside the link toggle.

Inspect solves this properly — its box model prints `margin` and `padding` on the boxes
themselves. Edit, where a wrong guess actually changes the page, labels nothing.

On the fixture the corners read `10px` and the padding reads `10px` and `18px`. Four
fields show the same number for two different properties.

### A4 — Edit silently drops five of Inspect's eight sections

Inspect: Layout · Typography · Color · Image · Background · Border · Effects · CSS variables.
Edit: Layout · Typography · Contrast.

Border width/style, effects, background image, CSS variables and the element summary have
no controls and no explanation. A designer who reads `Shadow` in Inspect, taps the pencil
and finds nothing concludes the editor is broken — the same failure mode `BlockedNotice`
was written to prevent for clamped sizes.

Modes being different is settled. Modes *losing content* without saying so is not.

### A5 — Edit's Contrast section is read-only, in the one screen that could fix it

Edit ends with a contrast readout: glyph, ratio, verdict pill. Every other row in Edit is
actionable. This one reports a failure and offers nothing.

`ColorEditRow` for text colour sits ~200px above it. The screen has the failing ratio, the
two colours, and a live colour input — and never connects them.

**Opportunity:** the strongest thing this panel could do is offer the nearest passing
colour. That is a judgement no DevTools makes, on the screen built for acting on it.

---

## B — Behavioural

How it responds and communicates.

### B1 — Radius is stated three ways and seven times on one screen

On the first screen of Inspect: four corner numbers inside the box model, a `Radius` layout
cell, and (on scroll) a `Radius` row in Border.

Worse, **the corner numbers sit exactly where a box model puts margin.** The top row of the
outer dashed box reads `10 · 0 · 10` — radius, margin-top, radius — in three greys that are
hard to tell apart. It parses as a margin row. The bottom reads `10 · 24 · 10`.

> **WITHDRAWN, 2026-08-01.** *User's call.* Radius is a layout property and the corner
> numbers stay on the box model exactly as they are. The duplication is real but the fix is
> to drop the **Border** row, not the corners: radius ends up stated twice — spatially on
> the box, and once as a Layout cell — which is deliberate. The "reads as margin" complaint
> does not survive the user's answer, and is not being carried forward.

### B2 — The selector is printed twice, 20px apart

The breadcrumb ends on `.btn-primary`; `ElementSummary` repeats it in the next 40px row.
Two rows of a panel that only shows ~500px at once, for one string.

`ElementSummary` also has an empty right-hand flex child — the stray count its comment
describes was removed, and the layout it was built around stayed.

### B3 — One screen of the real panel is the box model and nothing else

At a realistic 560px, Inspect shows the breadcrumb, the selector, the box model, five layout
cells and the word "TYPOGRAPHY". Colour is a scroll away; CSS variables are ~1,400px down.

Nothing collapses, nothing is pinned, there is no way to jump to a section. For a tool whose
stated value is completeness, there is no navigation over what it completes.

### B4 — Values are clipped at the default width

- Margin bottom renders `B 24p›` — the 80px `narrow` field cannot hold `24px` plus a stepper.
- The 88px label column truncates `Letter spacing` to `Letter spa…`.

Both at the panel's normal width with ordinary values.

### B5 — The shadow value shows the colour and hides the geometry

`EffectsSection` truncates at the first `)`:

```js
shadow.includes(')') ? shadow.split(')')[0] + ')' : shadow
```

`rgba(230, 32, 140, 0.35) 0px 2px 8px 0px` renders as `rgba(230, 32, 140, 0.35)`. The
offsets, blur and spread — the half a designer inspects a shadow *for* — are cut. Copy
takes the truncated string too.

### B6 — The colour rows have a chevron that does nothing

`ColorEditRow` ends in a `chevron-down`. Nothing is bound to it; the picker opens from the
hidden native input under the swatch. It reads as a dropdown and isn't one.

### B7 — Typography states the weight twice

The specimen says `Semi Bold · 600`; the metric grid says `600 Semi Bold`. Same two facts,
80px apart. The grid's `Align` then sits alone on a third row beside an empty cell.

---

## C — Visual

### C1 — "inline-flex" hyphen-breaks and takes the grid with it

`LayoutCell` is `flex: 1 1 72px`. `inline-flex` does not fit, so it breaks mid-word to
`inline-` / `flex`, pushing `Radius` and `Align` onto a third row that no longer aligns
with the first. Visible on the most ordinary element there is.

### C2 — Uppercase section headers contradict D41

Every header is uppercase: LAYOUT, TYPOGRAPHY, COLOR, BACKGROUND, BORDER, EFFECTS,
CSS VARIABLES.

[D41](design-principles.md) — *"Sentence case. No small-caps micro-labels… rejected on sight
as a house style nobody asked for."* Written for the changes panel; the reasoning is not
panel-specific. Either this panel follows it or D41 needs a named exception.

### C3 — Four value sizes across sections

16px (Typography, Color, Border, Background, PropRow) · 13px semibold (box-model content) ·
13px (box-model edges, CSS variable values) · 11px (CSS variable names).

`inspectorStyles.js` defines one `VALUE` (16px). Half the panel ignores it. A value's size
currently encodes which component drew it, not how important it is.

### C4 — Four rows of Background say nothing, below AA

`Gradient none · Image none · Size auto · Position 0% 0%` — 152px at `foregroundSubtle`
(1.6:1). DESIGN_SYSTEM.md already names ghosted absence as a known gap; this is its
largest instance.

> **REVERSED, 2026-08-01.** The original recommendation was *keep the rows, lift the
> colour*, on the reasoning that completeness was the purpose. With legibility ranked
> first, **the rows go**. `none` and `auto` are not information, and the AA problem
> disappears with them. The whole Background section is absorbed into **Surface**, which
> renders only properties that have a value.

### C5 — Edit's Layout uses two column grids

`Gap`, `Background` and `Border` put their control in a `flex: 1` column starting after an
88px label. `MarginSection` right-aligns a fixed 172px block. The margin fields land a few
pixels off every other control in the section. Nothing else in the panel is right-aligned.

### C6 — The only accent in the panel is on its least important control

The corner link toggle is `COLOR.info` on `COLOR.infoMuted` — the sole blue. DESIGN_SYSTEM.md
scopes `info` to *"data views + on-page findings — never chrome decoration"*; a link toggle is
chrome. It is the first thing the eye lands on in Edit.

### C7 — The box model uses half of the DevTools colour convention

Margin is coral `#f0917d`. Padding is a 4.5% white wash and content is `surface-raised` —
both neutral. The convention it borrows from colours all three. Half a convention reads as
"margin is special" rather than "these are the three boxes".

---

## Top opportunities, ranked

1. **A1 — make the verdict use the grade the code already computed.** One-line change; it is
   the difference between the panel's core claim being true and false.
2. **A2 — flag the values that are actually off-grid, and say what the dot means.** Move the
   check into the box model, take it off Radius, add a legend.
3. **A3 — label Edit's cross.** Four fields showing the same number for two properties is the
   panel's worst readability failure.
4. **A5 — let Edit act on the contrast it reports.** The nearest passing colour is the most
   valuable thing this panel could offer and the screen already has every input for it.
5. **B3 — give Inspect navigation.** Collapsible sections, or a jump. Completeness without
   navigation is a scroll.

## Not findings

Recorded so they are not re-raised:

- ~~*"Cut sections from Inspect." Purpose is completeness — settled before the audit.*~~
  **Reopened and acted on.** Background, Border and Effects merge into one **Surface**
  section; the CSS-variable list is cut entirely and its tokens move under the values they
  feed. See *Legibility* below.
- *"Make Edit look like Inspect."* The two modes are deliberately different. **Still
  stands** — but see *Still open* below: Edit has not been redesigned at all, so the two
  now disagree about where things live.
- *"The empty state / tab bar / Health dashboard are broken."* Unreachable and out of scope.

---

## Legibility — the ruling that reorganised this document

Made 2026-08-01, after the findings above were written. *User's call.*

**The panel's advantage over DevTools is not that it shows more. It is that it is easier to
read.** Completeness is the thing DevTools already does better; adding rows spends the only
advantage the panel has.

Three rules follow, and they are what the redesign is built on:

1. **A row must earn its rent.** If a value is visible on the page — `Direction: row`,
   `Align: center`, a link's underline — or already stated elsewhere in the panel, it does
   not get a row.
2. **Show a property only when it has something to say.** `none`, `auto`, `0% 0%`,
   `Gap: 0px` and `Tracking: 0em` are defaults, not information. A section renders the
   values that exist — which also means **a section's condition and its content can never
   drift apart**, the bug Effects has today.
3. **Judge against an external standard, or state the facts and stop.** Contrast earns a
   verdict because WCAG is outside the product. Image weight and off-grid spacing have no
   such standard, so the panel may say *off the 4px grid* but never *wrong*. This is why
   the image panel shows rendered and source size side by side and draws no conclusion.

**Measured on twelve element types: 127 value rows to 66.** The only panel that grows is
the image, because today it hides the rendered size, the alt text, the radius and the
margin. Subtraction was never the goal.

## Further findings, from drawing the other element types

These are not in sections A–C; they surfaced only when panels were drawn for elements
beyond the button.

- **The colour section invents a text swatch.** `getComputedStyle().color` always resolves,
  so a card, an input or a modal shows an inherited text colour labelled *text* — with no
  verdict beside it, because the verdict *is* correctly gated on owning text. Fix: gate the
  swatch on the same `hasOwnText` check, so it is used in three places instead of two.
- **A form control has no Typography section at all.** `<input>` has no child nodes, so
  `hasOwnText` is false — on the element whose entire job is displaying text. The rule needs
  one clause: `input`, `textarea` and `select` own their text via value or placeholder.
  This also brings the **placeholder** into reach, which is not extracted today and which
  [D25a](design-principles.md) has already ruled is text held to a text contrast bar.
- **An icon's colour is invisible.** Selecting an SVG suppresses the Colour section, the
  same way it suppresses radius and margin for an avatar. One gate, three symptoms.
- **A gradient is truncated at 50 characters**, losing colour stops — the same class of bug
  as the shadow truncated at its first bracket, and copy takes the truncated string too.

## Still open

- **Edit has not been redesigned.** A3, A5, B4, C5 and C6 all stand, and the two modes now
  disagree about where radius lives and whether Surface exists. This is the next real
  decision.
- **States** — no hover, focus, active or disabled can be inspected. Designed, then parked
  as its own piece of work; resolving a state's cascade by hand is the real cost.
- **Value provenance** — nothing distinguishes what is set here from what is inherited.
  Designed, then dropped as density the panel cannot afford.
- **`z-index`** is not extracted. **`viewBox`** is extracted and should be deleted rather
  than displayed.
- **One piece of new copy**, unratified: *"min-height 64px is holding the height."*
