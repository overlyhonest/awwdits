# Implementation plan — the changes panel

**Written 2026-08-01. For a fresh chat.** The design is finished and lives in Figma
(`z3wqLduaMvdMsaTZMu9A7J`). It did not exist in code; this was the plan to close that gap.
**It is closed** — see the box below, and keep the phases for the reasoning behind each move.

---

> ## ✅ Complete — all six phases built (2026-08-01)
>
> Every phase below is in code and verified in a browser harness against the Figma
> specimens. Phase 6 turned into a shared modal card that both dialogs fill in
> ([D48](design-principles.md)) rather than two surfaces each drawing the same chrome.
>
> Corrections found while building, all recorded in [design-principles.md](design-principles.md):
>
> - **Phase 2.8's recipe was wrong.** `unicode-bidi:plaintext` defeats the leading ellipsis
>   rather than enabling it — it resolves the box's direction from its content, so the box
>   turns ltr and the ellipsis returns to the right. The working recipe is `direction:rtl`
>   plus an isolated `<bdi dir="ltr">` around the text ([D45](design-principles.md)).
> - **Phase 5's ring is `outline`, not an absolute rect** — same picture, and the gap stays
>   transparent so a hovered row shows through ([D44](design-principles.md)).
> - **The empty state's copy came from the Figma specimen, not this plan** — "Nothing here
>   yet." avoids the contested noun entirely, which is better than picking a side of it. The
>   button is "Import edits", and the naming test now covers both.
> - **The 9px badge does reach `text/primary`**, against D40's sentence. The blocks it was
>   defending stay below it; the badge is the one piece of real text in the drawing
>   ([D40a](design-principles.md)).
> - **The edit line drops the strike-through.** The Figma specimen has none: the arrow
>   carries the direction and `label` carries "old", and a line through a value that is also
>   being ellipsized is noise on top of a truncation.
>
> The open decisions are settled below.

Read first: [tasks.md](tasks.md) handoff section (Figma structure, node IDs, conventions),
and [D36–D43](design-principles.md).

**Governing rule:** *extend, never re-found* ([CLAUDE.md](../CLAUDE.md)). If something cannot
extend, raise it before doing it.

**Before calling anything done:** `npx vitest run` and `npm run build` must both pass.
Pure logic gets unit tests; DOM code gets manual verification — say plainly which is which.

---

## Phase 0 — Tokens (do this first; everything else binds to it)

`src/content/overlayTokens.js`. Seven values in the design have no token in code yet.
Add them to `RAMP`, then expose them through `COLORS`.

| Add to `RAMP` | OKLCH | Why |
| --- | --- | --- |
| `sunken` | `[0.245, 0.006, 286]` | the disc for a note with no pin (D39) |
| `recess` | `[0.270, 0.006, 286]` | a surface set *into* the bar — the empty-state miniature |
| `mid` | `[0.520, 0.006, 286]` | the strongest chrome border; Copy outranking Import |
| `raised` | `[0.600, 0.006, 286]` | the picked element in the miniature |

All four continue the existing ramp — hue 286, chroma 0.006, only L moves. **Do not invent
a new hue or chroma.**

Then three alpha roles on `COLORS`:

```js
received: oklch(...RAMP.white, 0.055),  // ground under a message from the other side
group:    oklch(...RAMP.white, 0.04),   // ground under the whole unplaced group
edge:     oklch(...RAMP.white, 0.38),   // the selection outline in the illustration
```

**`overlayTokens.test.js` will fail** — it locks every token's rendered sRGB. That is the
guard working. Add the new expectations deliberately; never "fix" it by regenerating.

Expected hexes: `#202023`, `#262629`, `#68686C`, `#808084`.

---

## Phase 1 — The two one-line fixes

Smallest possible diff, highest confidence. Do them alone and commit.

**V4 — the arrow breaks the contrast rule.** `changesPopover.js:451`:

```js
`<span style="color:${COLORS.muted};margin:0 5px">→</span>`   // 3.15:1
`<span style="color:${COLORS.label};margin:0 5px">→</span>`   // 5.77:1
```

`muted` is icons-only; this is an 11px glyph carrying the direction of the change. The same
file already states the rule at line 285.

**V8 — the scope pill on rows where scope means nothing.** `changesPopover.js:421`:

```js
if (!unplaced) selLine.appendChild(scopePill(rec));
if (!unplaced && (rec.edits || []).length) selLine.appendChild(scopePill(rec));
```

Scope governs an *edit* (`exportNotes.js:35` prints it under "the change to make"). On a
comment-only row it is a control that cannot act — **D17**, already broken in the same file
that applies it correctly to Copy and Clear.

**Test:** both are pure-render, so verify in a harness. Consider a unit test asserting
`scopePill` is only reachable when `edits.length > 0` if you extract that predicate.

---

## Phase 2 — The row (the big one)

`changesPopover.js`, `row()`. Figma: `Changes Panel/Row` (`48:170`).

1. **I1′ — the note becomes the dominant element.** Address stays a quiet header on top at
   11px `label`; the note steps up from `SIZE.md` to `SIZE.base` (13px) `fg`.
   **Change weight, not order.** This finding was wrong twice — do not move the address.
2. **V6 — a hairline between records.** `COLORS.divider`, inset to the row padding, between
   records but *not* after the last.
3. **C1 — draw the pin.** Replace the `numberTag` + icon-chip pair with one 19px disc:
   `COMMENT.gradient` for placed, the new `sunken` for unplaced. Numeral 11px mono.
   **The pin picture means there is a pin** (D39) — an unplaced note must not get the gradient.
4. **C3 — edit-only rows get a bordered pencil** in the same slot, so the gutter is never
   blank.
5. **V3 — stop using `COLORS.active` as a chip backdrop.** It is the "a tool is ON" signal,
   guarded by a test (D24). After 3 and 4 it has no borrowers left in the row.
6. **V2 — the scope pill loses its fill.** Bordered + `fg` for `all similar`; bordered +
   `label` for `this element`. Hover lifts the surface (`COLORS.hover`) — without that,
   `all similar` has **no visible hover at all**, which the Figma build caught.
7. **V5 — values must not break mid-value.** Two-column grid (`property` / `value pair`),
   the pair `white-space: nowrap` + ellipsis, full value in the tooltip.
   **Also normalise captured colours to hex** — `#555555` is a third the width of
   `rgb(85, 85, 85)`. That is a capture-side change, likely in the edit-capture path.
8. **I5 — truncate the address from the LEFT.** The leaf of a selector is the only
   informative token. `direction: rtl` + `unicode-bidi: plaintext` with an LRO prefix.

**Edge cases to verify against** (all drawn, on the Panel Row page): several comments +
an edit on one element · five edits · a long comment · a long address · a long value ·
hover+focus together · a description that truncates.

---

## Phase 3 — The panel

1. **C2 — always render the first section header.** It currently appears only when something
   is missing, so the panel has two structures.
2. **D38 — provenance is a named ground, not a rail.** Remove the magenta `border-left`.
   A message from the other side sits on `COLORS.received` with the words *Their reply*;
   the unplaced group sits on `COLORS.group`. Both alpha, so they composite over the row's
   hover fill instead of vanishing under it.
   **This also applies to `comment-overlay.js:82`** — see *Open decisions* below.
3. **I4 — say the list continues.** Sticky section headers, plus a 28px fade to `COLORS.bg`
   at the foot. Six records make 648px of content in a 307px viewport.

---

## Phase 4 — Header, naming, empty state

1. **I3 — rank Copy above Import without adding a fill.** Copy keeps its border and steps to
   `fg`; Import drops its border to plain text; the trash moves past a hairline so a
   destructive click needs a deliberate reach.
2. **I2 — one word.** D28 settled **"Edits"** and is *not* reopened. But its test only guards
   the chip↔header pair, and two strings drifted anyway: the empty state says *"No changes
   yet"* and the button says *"Import comments"*. Bring both to the settled word and **widen
   the test** to cover them. D18 keeps "Import" over "Paste"; only the noun changes.
3. **D40 — the empty state shows the gesture.** A page in miniature with one element picked,
   drawn in awwdits' own selection language (a box with a fill, and a mono badge naming the
   selector). Entirely monochrome; **nothing in it reaches `fg`** — an earlier pass at full
   foreground read as harsh. Lead with Import; the reviewer's instruction is the quieter
   second line.
   The 9px badge is a **named exception** to the 11/12/13 scale (D42) — record it where the
   rule is stated, do not silently break it.

---

## Phase 5 — Focus (D30)

The toolbar has rings; the panel has none. Recipe, documented on the Figma Foundations page:

> absolute rect · +8 on both axes at −4 · radius = the control's radius + 4 ·
> 2px `COLORS.focusRing` · **a stroke, never a fill**

**It must be a stroke.** On a hovered row a fill is eaten by the hover surface — the
hover+focus edge case is what proves it. Apply to: the row, the scope control, the header's
Import / Copy / trash, the dialog's Cancel / Import, and the composer's send.

---

## Phase 6 — Surfaces that were never designed and are now specced

- ✅ **Import Dialog** — 8 code states, 4 visual shapes, all four verified. Figma `62:106`.
  The existing `pasteReview.js` already had the copy and the states; what it lacked was the
  design's spacing, focus rings, and a placeholder that clears a contrast floor
  ([D25a](design-principles.md)).
- ✅ **Confirm Dialog** — Figma `64:64`. `window.confirm` is gone from the product
  ([D49](design-principles.md)). Focus starts on Cancel.
- ➕ **Not in the plan: `dialog.js`.** Both are the same card, so it is drawn once
  ([D48](design-principles.md)).

---

## Explicitly out of scope

- **Replies (D43).** Multiple comments on one element is the model. Threads and the merged
  timeline stay; do not build reply-specific surfaces.
- **Q7 — traversal.** Clicking a row closes the panel and reopens it at the top of the list.
  **Needs a decision before code:** remember scroll position (cheap), or stop closing and add
  next/previous (better, larger). Do not guess.

---

## Open decisions — all settled 2026-08-01

1. ✅ **The composer's magenta rail is gone too.** D38 is product-wide, not panel-only
   ([D47](design-principles.md)). The composer now uses the same `received` ground and the
   same words — *Their reply*. Leaving the rail in one surface would have meant the product
   said "this came from the other side" two ways, one of them already judged unreadable.
2. ✅ **The import dialog gets no pending state, and now doesn't have one.** A decode is
   milliseconds — a spinner that appears and vanishes is a flicker, and a flicker reads as a
   fault. The stale line is the lesser wrong. The out-of-order guard (`seq`) already makes
   sure only the newest result is ever rendered. Revisit only if a real payload takes long
   enough to notice.
3. ✅ **Two unrelated empty states, deliberately.** The sidebar's brand-gradient disc marks
   the *product*; the panel's miniature shows a *gesture*. Nothing should connect them —
   they answer different questions. No action.
4. ✅ **`DESIGN_SYSTEM.md` now cites `38:68`** (the `Note Pin` pair), which exists. While
   fixing it the surrounding paragraph was wrong too: it claimed comment magenta "never"
   appears in chrome, which the panel's gutter disc now contradicts by design (D39).

---

## Verification

- `npx vitest run` and `npm run build` — both must pass.
- `overlayTokens.test.js` must lock the four new ramp steps' sRGB.
- Widen the naming test to cover the empty state and the Import button (Phase 4.2).
- **Then actually load the extension** — it has still never been run
  (top item in [tasks.md](tasks.md)). Every phase above is DOM code, so a harness is not
  enough on its own.
- Compare each surface against its Figma component and its **Edge cases** section — the
  specimens exist precisely so this comparison is possible.
