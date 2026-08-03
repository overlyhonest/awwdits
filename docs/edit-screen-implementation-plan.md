# The Edit screen — design → code

> **CLOSED 2026-08-03. All eight phases are in code.** `editShape.js` (38 tests),
> `scrubStep.js` (17 tests), `Field.jsx`, `Sides.jsx` and a rewritten `EditorPanel.jsx` —
> 677 lines and seventeen local components down to 300 and four. 500 tests pass, the build
> passes, and every specimen below was drawn in a throwaway harness and checked against the
> Figma before the harness was deleted. Two decisions came out of it: [D67](design-principles.md)
> (a struck original needs full width) and [D68](design-principles.md) (the collapsed
> chevron). **Still never loaded into Chrome** — see the warning in [CLAUDE.md](../CLAUDE.md).
>
> One thing below did not ship as written: the Family row keeps `injectGoogleFont()` and its
> network request untouched, on the user's explicit call — *"don't change anything about
> fonts, it works right now, just update the UI according to spec."* The row is now a Select
> field; the privacy question underneath it is unchanged and still open.

Written 2026-08-03. Scope: `Mode=Edit` of the awwditing panel. **Inspect is settled and out
of scope** — it is mid-implementation against `inspectShape.js` and nothing here touches it.

**The design:** Figma `z3wqLduaMvdMsaTZMu9A7J`, page `Awwditing Panel`, variant `Mode=Edit`,
plus six specimens in `Edge cases · not components`.

**What changes, in one line:** *one control for anything with four sides, one way to change a
number, and the change visible where it was made.*

---

## Where the code is now

| | |
| --- | --- |
| `EditorPanel.jsx` | **677 lines, unchanged by the redesign.** Defines 17 local components |
| Inspect | Rebuilt on `inspectShape.js` — a tested pure module the panel renders and decides nothing |
| A1 (contrast verdict) | **Already fixed.** `contrastVerdict(contrast)` takes the whole object; both call sites updated |
| Tests | 439 passing, `node` runner, no jsdom |

`EditorPanel.jsx` currently owns: `FontFamilySelect` · `DashH` · `DashVRow` · `NumericInput` ·
`DimCell` · `CenterBox` · `parseCorners` · `CornerLinkToggle` · `PaddingCross` ·
`BlockedNotice` · `GapRow` · `MarginSection` · `ColorEditRow` · `TextEditRow` ·
`TextContentRow` · `FontWeightSelect` · `NumericEditRow`.

**Nine of those disappear.** `DashH`, `DashVRow`, `DimCell`, `CenterBox`, `PaddingCross`,
`CornerLinkToggle`, `GapRow`, `MarginSection` and `NumericEditRow` are all absorbed by two
components: **Field** and **Sides**.

---

## The architecture, copied from Inspect

Vitest runs in `node` with no jsdom, so **DOM code cannot be tested** ([D19](design-principles.md)).
Inspect solved this by putting every decision in `inspectShape.js` and leaving the components
with nothing to decide. Edit does the same.

```
editShape(styles, contrast)  →  { sections: [ { id, label, count, rows: [...] } ] }
```

A row is `{ id, label, kind, value, unit, sides?, linked?, readOnly? }`. **The panel renders
the shape and decides nothing** — which section exists, whether padding is linked, what unit a
field carries, and how many rows a section has are all answered once, in a place a test can
reach.

---

## Phases

### 1 · `editShape.js` — the whole surface as data

Pure, tested, no DOM. It answers:

- **Which sections** — Layout · Typography · Colour · Surface. Typography is absent for an
  element that owns no text; Colour is absent for an SVG.
- **Which rows**, and each row's `kind` (`numeric` · `text` · `colour` · `select` · `sides`).
- **Is a four-sided value linked?** `linked` is true when all four sides are equal. It is
  **derived, never stored** — the same rule as placeability ([D2](design-principles.md)).
  An element that already has mismatched corners opens split, so touching one field can never
  flatten a deliberate asymmetry.
- **The per-section count**, which the collapsed header shows.
- **What is read-only here** — gradient and overflow, so the note names them rather than
  hard-coding a sentence in JSX.

*Done looks like:* `editShape.test.js` covers a button, an image, an `<input>`, an SVG, an
element with uniform padding and one with mixed, and the count for every section.

### 2 · `Field` — one component, four kinds

Replaces `NumericInput`, `TextEditRow`, `ColorEditRow`, `TextContentRow`, `FontWeightSelect`,
`FontFamilySelect` and `NumericEditRow`.

Figma: `Awwditing/Field`, `Kind=Stepper | Text | Colour | Select`.

- **No spacer.** The value fills the row and truncates. A fixed spacer plus a hugging value
  overflowed every field under ~196px, which pushed the stepper outside its own control.
- **A field that sits two-up uses `Data/13`;** full-width fields use `Data/16 Medium`. This is
  the size rule, not a special case: 16 is the value you came to read, 13 is a value in a
  dense grid.
- **Truncate, never wrap.** A 32px field is one line. **Copy must still put the whole value on
  the clipboard** — that is the B5/D4 bug, and it is the same bug twice.
- The colour kind carries a swatch and **no chevron**; only select gets one.

*Done looks like:* one component, the nine deleted, and a harness ([D20](design-principles.md))
showing all four kinds at full and half width with a value too long for each.

### 3 · `Sides` — one control for padding, margin and radius

Figma: `Awwditing/Sides`, `State=Linked | Split`.

- **Linked is one field.** Uniform is the common case, so the common case is one number.
- **Split is two rows of two**, `T R / B L`, and **has no stepper** — a split field is 73px and
  a 12px stepper left 23px for the value. Dragging and the arrow keys are the real controls
  there.
- Editing a linked value writes the shorthand, so **the change log gets one entry, not four**.

This kills the nine-field cross, which showed the same number for two different properties
(audit A3), and the dashed connectors, which rendered as 10px stubs.

*Done looks like:* linking mismatched sides adopts one value and says which; splitting and
editing one side writes only that side.

### 4 · Direct manipulation — the point of the whole thing

**Drag any numeric value sideways to change it. Arrow keys nudge, ⇧ multiplies by ten.**

Today a 22×15px chevron is the only route to changing padding, which is this screen's main job.
The toolbar grip already works this way ([D29](design-principles.md)), so the product already
speaks it.

The steppers stay for people who want them; they stop being the only way in. Pointer capture,
a movement threshold before the drag commits, and `ew-resize` on hover.

*Done looks like:* the scrub maths is a pure function with a test (`scrubStep(startValue, dx,
unit, shift)`); the event wiring is the only untestable part and is verified in a harness.

### 5 · Changed state

The original stays beside the new value, **struck through**; each section counts its own edits;
**Reset appears only once there is something to reset** ([D17](design-principles.md)).

The panel's whole output is a proposal, so the proposal is visible where it was made.

⚠️ **Open decision.** A changed *colour* truncates to `#8A…` — the swatch has already spent the
row. **A colour should show its old swatch beside the new one** instead of a struck hex. Drawn
on the "Every section touched" specimen; not built.

### 6 · Collapsible sections

Edit is 984px in a viewport showing about 500. A closed section **carries its row count**, so
collapsing one is never hiding an unknown quantity.

Collapse state persists per section, not per element — a reviewer working through a page should
not have to re-close Surface on every click.

⚠️ **Open decision.** A collapsed section's chevron still points down. Needs an
`Icon/Chevron Right` or an instance-swap; `filled/chevron-up` does not exist in Tabler, which is
why the chevron family stays outline.

### 7 · Surface, and the silent no-op

**Border width sits on the same row as border colour.** Today colour is editable and width is
read-only, so on an element with no border, setting a colour does nothing and the panel says
nothing — the exact failure `BlockedNotice` exists to prevent.

`BlockedNotice` survives the rewrite unchanged; it is the only part of the old file that was
already right.

### 8 · Code-only findings, folded in

| | |
| --- | --- |
| **B5 + D4** | Shadow truncates at the first `)`; gradient at 50 characters. Same bug. Display may ellipsise — **copy never may** |
| **D1** | Colour invents a text swatch on an element with no text. Gate it on `hasOwnText`, the check the verdict already uses |
| **D2** | `<input>`/`<textarea>`/`<select>` own their text via value or placeholder. This also brings the **placeholder** into reach ([D25a](design-principles.md)) |
| **D3** | An SVG suppresses Colour, radius and margin from one gate. Fix the gate, not the three symptoms |

---

## Blocked, and by what

**The Family row cannot ship until the font question is answered.** `injectGoogleFont()`
requests `fonts.googleapis.com` on every family change. `PRIVACY.md:44` says awwdits makes a
network request *"in exactly one situation"*; `CLAUDE.md` says nothing leaves the machine.
Either document the request or offer only the families the page already loaded — see the
product-decision list in [tasks.md](tasks.md). **Everything else in Phase 2 can proceed.**

---

## Order, and why

1 → 2 → 3 → 4 → 5 → 6 → 7, then 8.

The shape comes first because everything else renders it. Field before Sides because Sides is
built from Fields. **Direct manipulation before changed-state**, because scrubbing is what
generates changes and it is the phase most likely to reveal that a field is the wrong size.
Section 8 last — those are independent and none of them block a phase.

## Not doing

- **No auto-fix on the contrast row.** The panel shows what is wrong and the user decides if
  and how to address it ([D63](design-principles.md)). This overrules audit A5.
- **No box-model picture in Edit.** The drawing belongs to Inspect, where it is read; Edit is
  where values are hit.
- **States (hover/focus/active) and value provenance** stay parked — see *Still open* in
  [audit-awwditing-panel.md](audit-awwditing-panel.md).
