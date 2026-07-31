# Session log

Newest first. A trail, not a transcript. Decisions live in
[design-principles.md](design-principles.md) — link them, don't restate them.

---

## 2026-08-01 (later)

**Did:** Built the changes panel in code — Phases 0–5 of
[panel-implementation-plan.md](panel-implementation-plan.md), everything except the two
dialogs. Read the design out of Figma rather than working from the plan's prose, which
turned out to matter more than expected.

**Tokens.** Four steps joined the ramp — `sunken`, `recess`, `mid`, `raised` — same hue,
same chroma, all four landing on the design's hexes to the digit. Three white-alpha grounds
(`received`, `group`, `edge`) and a zero-alpha `fade`. The ramp-discipline test now covers
all nine neutrals and asserts the two new dark ones stay *below* the bar, because the
pictures they draw stop being true if they don't.

**The row.** Rebuilt around one pure function, `rowShape` — what fills the gutter and
whether scope is offered are both rules ([D39](design-principles.md), D17) and both were
being re-derived inline in DOM code no test could reach. The row is now focusable, which the
panel had no equivalent of at all.

**Three things the plan got wrong, all caught in the browser and not by reading:**

- `unicode-bidi:plaintext` *defeats* the leading ellipsis instead of enabling it
  ([D45](design-principles.md)). The working recipe is an isolated `<bdi>`.
- The focus ring has to be an `outline`, not the toolbar's box-shadow
  ([D44](design-principles.md)).
- The empty state's copy is better in Figma than in the plan: "Nothing here yet." sidesteps
  the contested noun rather than picking a side of it.

**Settled all four open decisions.** The composer's magenta rail is gone too — D38 is
product-wide ([D47](design-principles.md)). No pending state on the import decode. The two
empty states stay unrelated on purpose. The stale `2125:2452` reference is fixed, and the
paragraph around it was wrong as well.

**Then Phase 6, same session.** The Import and Confirm dialogs are the same card in Figma,
so `dialog.js` draws it once and both callers fill in the middle
([D48](design-principles.md)) — the same argument as D14's one tooltip system, and for the
same reason: this layer has no stylesheet keeping it honest. `window.confirm` is gone from
the product ([D49](design-principles.md)). Two things only the browser could have found: the
panel dismissed itself when it opened one of its own dialogs ([D50](design-principles.md)),
and the import placeholder's specified `muted` measures **2.19:1** on the raised input
surface, under even the non-text floor ([D25a](design-principles.md)).

**The panel implementation plan is complete.** All six phases.

**Next:** the extension has *still* never been loaded into Chrome. Every phase above is DOM
code, so the harness is necessary and nowhere near sufficient.

---

## 2026-08-01 01:40

**Did:** Closed out the Figma library. Added the **composed panel** — a real review with
several comments on one element — plus the last positioning edge cases (Confirm over a real
scrim, the panel flipping below the chip, a badge clamping at the left edge) and the
`Keys + click` tooltip, which all three toolbar tools use and which was missing. Extended
**Foundations** with the 40+ new tokens and a documented focus-ring recipe. Then restructured
the whole file to Jaseem's brief: every page is **sections** (`Component` / `Parts` /
`Edge cases · not components`), nothing loose anywhere, no overlapping sections, and the
Edge Cases page dissolved so every specimen sits with the component it belongs to. **Renamed
every component** to a namespaced convention — `Changes Panel/Group Header`, not
`Section Header`; `Note Pin/In panel` and `/On page`; `Page Overlay/…` for what gets drawn on
the host page. Consolidated 10 component pages down to 7.

**Decided:** [D43](design-principles.md) — **multiple comments on one element, not replies.**
*Jaseem's call:* the reply flow was making every surface carry a second axis for a case not
yet worth it. Threads and the merged timeline stay; the reply-specific surfaces are kept as
prior art and not extended. Also his call: **`Tool Button`, `Chip` and `Toolbar` are not
renamed** — pre-existing and shipping, so renaming them would churn what works. That is the
one inconsistency with the new convention, and it is deliberate.

Closed the last two: **focus rings wired to every focusable control** (a boolean per control,
not a `Focus=` axis — an axis cannot say "Copy is focused" without implying the others are
absent, and it would have forced every instance to re-point; controls that are instances sit
in a wrapper that can hold the ring), and a **rewritten Cover**. Wrote
[panel-implementation-plan.md](panel-implementation-plan.md) — phased design→code, with the
open decisions called out rather than guessed, for a fresh chat to pick up.

**Open:** **The design is done; none of it exists in code.** The plan is the next move.
Four decisions are logged in it and should be settled before or during: the composer's
magenta rail vs D38, whether the import dialog needs a pending state, the two unrelated empty
states, and the stale `2125:2452` reference. [Q7](open-questions.md) — traversal — still
needs a call before Phase 2. Docs uncommitted on `main`. [Q1–Q6] unchanged.

## 2026-08-01 00:20

**Did:** Finished the Figma library — **18 components**, audited at **0 unbound paints out
of 360**, every component described. Added since the last entry: the on-page pin (40px
teardrop, point bottom-right per the shipping CSS), the **Comment Composer** (the detail
view — where a thread is actually read and answered), the **Pick Hint**, the **Measurement**
overlay, `Selection Kind=Comment`, the panel's `State=Scrolled` with its foot fade, Copy
feedback as a text property, and focus rings on Note Row and Scope Pill matching the Tool
Button's `Focused` convention. Filled six more token gaps the build surfaced: the three
`*-badge` shades, `alpha/info-muted` / `alpha/success-muted` / `alpha/comment-muted` and
their semantics, `Body/11`, `Elevation/Keycap`, `Elevation/Pin`. Wrote a self-contained
handoff at the top of [tasks.md](tasks.md).

**Decided:** Nothing new — this was execution against [D36–D42](design-principles.md).
Three implementation calls worth keeping: Copy feedback is a **text property, not a variant**,
because a variant would have forced every existing Changes Panel instance to re-point;
the `*Muted` accent fills became **real tokens** rather than an inline opacity on a bound
paint, which is not the same thing; and a shared TEXT property must never sit on a node that
should differ per variant — it silently overwrites every variant, which cost the Import
Dialog its status copy before the property was removed.

Then added an **Edge Cases page** (`77:64`) after Jaseem pointed out the design was only
covering happy paths: multiple comments and edits on one element, long comment / long
address / long value, a two-digit pin and the numbering gap, degraded data falling back to a
raw selector, and three whole-panel compositions (edits-only, everything-missing, a review
of one). Recorded the standing rule in [CLAUDE.md](../CLAUDE.md): **a design is not done
until the edge cases are drawn**, and they live as real specimens rather than prose.

**Open:** The **Comment Composer still draws the magenta rail** that D38 removed from the
panel (`comment-overlay.js:82`) — either the code changes or D38 becomes panel-only, and
right now the product would say provenance two different ways. Focus rings still missing on
header/dialog/composer buttons. Foundations page predates 40 new variables.
**None of the 18 findings exist in code.** Docs uncommitted on `main`; `audit-harness.html`
and `audit-harness.jsx` are untracked leftovers. [Q1–Q7] unchanged.

## 2026-07-31 23:30

**Did:** Design review of the changes panel, rendered not read — the real module in a
throwaway harness, screenshotted, then seven artifact rounds at real size with real tokens
and the real faces. 18 findings kept, 4 dropped. Wrote the panel's purpose into
[design-context.md](design-context.md) as a new **Surfaces** section — the gap was never a
missing purpose, it was a missing map from job to surface. Amended *Not doing* to drop the
magenta rail. Added the **extend, never re-found** working agreement to
[CLAUDE.md](../CLAUDE.md). Then started the Figma build (`z3wqLduaMvdMsaTZMu9A7J`):
foundations extended in place — Primitives 18→31, Chrome 17→32, Number 24→36, one text
style, 8 pre-existing variables backfilled with code syntax, zero new collections. Eight
component pages inserted into the existing block; the stray empty `Panel — Edit · R1` page
repurposed rather than left. Built Pin, Scope Pill and Note Row, and extended the Icons page
with `Icon/Trash` and `Icon/Pencil` from the shipping SVG paths.

Finished the library in the same session: 14 components across 8 new pages, audited at
**0 unbound paints out of 265** with every component described. Building it found three
things the review had not: `Scope=Similar` had no visible hover at all (its rest state
already used `text/primary`); the `*-badge` shades were missing from Figma, so a first pass
put white on `accent/warning` at **2.08:1**; and `Body/11` and `Elevation/Keycap` were used
in code with no style behind them.

**Decided:** [D36–D42](design-principles.md). **Four of the user's corrections changed the
design rather than the wording:** the panel is an index, not a worklist, which killed four
findings and stopped the proposal growing (D36); naming the element does not help a receiver
who has never seen the page, so change weight not order (D37); the magenta rail does not read
as provenance to anyone including its author (D38); and the pin's colour should mean *there
is a pin*, so unplaced notes get a sunken disc (D39). Two of the review's own findings argued
against decisions already on file — one withdrawn (D28 settled "Edits"), one overruled by the
user and the file changed (D38). Also the user's standing rule: **extend, never re-found** —
new work joins the existing collections, ramp and naming, and any override gets raised first.

**Open:** [Q7](open-questions.md) — travelling to a note dead-ends; needs a call between
remembering scroll position and not closing at all. **None of the 18 fixes exist in code** —
the design is Figma-only. `DESIGN_SYSTEM.md` still cites Figma node `2125:2452`, which does
not exist in this file. The product now has two unrelated empty states. Docs are uncommitted
on `main`. [Q1–Q6] unchanged.

## 2026-07-31 19:12

**Did:** Toolbar design audit end to end — 14 findings, 8 fixed, 6 rejected with reasons
([D21–D34](design-principles.md)). Colour moved to OKLCH: new `src/utils/color/oklch.js`,
`RAMP` as the source of truth in `overlayTokens.js`, seven raw `rgba()` shadows pulled into
`SHADOW` tokens, `minimum_chrome_version 111`. Rewrote the drift guard — it now rejects
every CSS colour function, locks all 21 token values to their sRGB, and asserts ramp
discipline, gamut, contrast floors and the engaged-vs-hover separation. 297 → 347 tests.
Built the toolbar in Figma as real components + variables (file `z3wqLduaMvdMsaTZMu9A7J`:
50 variables, 12 components, 0 unbound paints). Then the whole repo's shipping setup:
branch, three commits, PR #1 merged, GitHub ruleset protecting `main`, CI workflow,
`.githooks/pre-push`, `v1.2.1` tagged. Installed and authenticated `gh`.

**Decided:** [D21–D35](design-principles.md). **The user overruled the recommendation four
times, and was right every time:** no segmented track because tools are deselectable not
tabs (D26); remove Copy from the bar entirely rather than reserve its slot, so copying
forces you to look at what you are sending (D27); keep the ⌘/⌘⇧/X shortcuts, because they
sit under the resting left hand and that is one coherent rule (D31); keep icon sizes uniform
because a size map rots (D32). Also the user's call: "Edits" over the recommended "Notes"
(D28), and five floating surfaces are deliberate, not fragmentation (D34).

**Open:** The extension has *still* never been loaded — now merged to `main` unverified.
`src/sidebar/` is not migrated and not guarded ([Q6](open-questions.md)). [Q1–Q6].

**The transferable lesson:** the old drift guard only grepped for hex, so migrating to
OKLCH would have left it green while protecting nothing ([D22](design-principles.md)). A
guard written against yesterday's mistake retires silently the day the format changes. Each
new guard was then verified by deliberately breaking it — a typo'd lightness digit, a
hand-written `oklch()`, engaged pushed back next to hover — because a guard never seen to
fail is decoration.

**Caught by looking, not by testing:** the chip renamed to "Edits" while the popover it
opens still said "Changes" (now a test); `resize()` silently resetting a Figma frame's
sizing mode, which pinned the chip at 120px with its content jammed left; and the pre-push
hook calling `npx`, which GUI git clients cannot find because they do not inherit the
shell's `PATH` — it would have blocked or silently skipped every push from GitHub Desktop.

## 2026-07-31 16:50

**Did:** Set up this context structure (first run — no `CLAUDE.md` or `docs/` context
files existed). Built unplaced notes end to end: shared anchoring rule in `domPath.js`,
new `describeNote.js` / `noteNumbers.js`, `reanchorRecord` + `originKey` in `recordOps.js`,
sections + inline reply in `changesPopover.js`, new `pickHint.js`, `REANCHOR_NOTE` wiring.
Compressed the payload to `AWWDITS/2:`. Added delete to edit rows in the composer.
Redesigned the changes empty state and migrated all 14 native `title=` tooltips to
`tooltip.js` with a new detail line. 254 → 297 tests.

**Decided:** [D1–D20](design-principles.md). User's calls: full read/reply/re-attach
depth (D5), describe from existing payload data (D6), local orphans join the same group
(D7), carry `originKey` (D11), **reject v1 payloads rather than read both** (D12a, against
recommendation), "Import comments" not "Paste" (D18), line break after "or" in the empty
state.

**Open:** Nothing is committed — the whole session is in the working tree. The assembled
extension has not been loaded and driven end to end; verification so far is unit tests
plus isolated module harnesses. [Q1–Q5](open-questions.md).

**Caught by looking, not by testing:** a bare tag rendering as a description (D6a), and
the tooltip rendering *behind* the popover because both sit at max z-index and the popover
is re-appended constantly. Neither would have surfaced in the test suite.
