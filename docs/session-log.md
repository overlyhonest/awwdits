# Session log

Newest first. A trail, not a transcript. Decisions live in
[design-principles.md](design-principles.md) — link them, don't restate them.

---

## 2026-08-03 21:25

**Did:** Reviewed the **edit screen** — 15 findings against `EditorPanel.jsx`, delivered as an
artifact with the shipped and proposed panels side by side. Then reworked it in Figma. A first
attempt built an `Edit Panel` page as its own surface; **Jaseem rejected it** and kept
`Awwditing Panel`'s *one panel, two modes*, which **closed [Q8](open-questions.md)** — the
rival page is now empty. Rebuilt `Mode=Edit` on the kept direction: **1,270px → 984px**.

New `Awwditing/Sides`; extended `Awwditing/Field` (`was` + `Modified`),
`Awwditing/Section Header` (chevron, dot, count) and `Awwditing/Panel Header` (Reset) — every
addition defaulting **off**, so Inspect renders untouched. **Six edge cases drawn.**
`Icon/Link` and `Icon/Check` were stroked and are now the filled Tabler variants;
`DESIGN_SYSTEM.md`'s chevron note was half wrong and is corrected. Wrote
[edit-screen-implementation-plan.md](edit-screen-implementation-plan.md).

**Corrected two things I had asserted wrongly.** The Figma file was read as "only the toolbar
is built" from a `get_metadata` call that returned 6 of 16 pages — a whole plan was written on
it. And finding 05 claimed the font picker was a silent no-op; **Jaseem was right that it
works** — `injectGoogleFont()` loads the face. The real problem is that it calls Google, which
`PRIVACY.md` says never happens.

**Decided:** [D63](design-principles.md) — **the panel shows what is wrong; the user decides
if and how to fix it.** *Jaseem's call*, striking a proposed "use nearest passing colour"
button and **overruling audit A5**. [D64](design-principles.md) one control for anything with
four sides, retiring the box cross. [D65](design-principles.md) a number is changed by
dragging it; the stepper is the fallback. [D66](design-principles.md) a value's size says how
dense its context is — two-up is 13, full-width is 16.

**Open:** the changed-**colour** marker (a struck hex truncates to `#8A…`; proposal is the old
swatch); a collapsed section's chevron still points down; the empty `Edit Panel` page needs
deleting. **Blocking the Family row:** the Google Fonts request vs `PRIVACY.md:44`.

---

## 2026-08-03 16:40

**Did:** Wrote down **taste** — the one thing no file held. Every rule up to D56 is bound to
a surface, so a design could satisfy all fifty-six and still be disliked on sight. Elicited by
interview, three rounds of positions to react to rather than open questions. Result:
[D57–D62](design-principles.md), a **Taste** section in
[design-context.md](design-context.md) holding the reference and the reject-on-sight list, and
a **Motion** section in [../DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md) built from the values
already in the code. The reference is **Teenage Engineering, specifically its wit**; character
lives in the corners; wit belongs to the drawing, the naming and the timing and never to the
copy; the voice is warm and the product is not cute.

**Then made the rules bind.** Added a **What good looks like** block to
[../CLAUDE.md](../CLAUDE.md) — ten rules written out as sentences rather than links, because
CLAUDE.md is the only file read unprompted and a rule behind a link is skipped on a task that
looked small. *Extend, never re-found* was already written out below and is referenced, not
repeated.

**Ran the overlay layer in a browser for the first time.** Not the extension — see below —
but the real modules over a realistic page per [D20](design-principles.md), fonts and all.
Three surfaces seen rather than described: the toolbar, the changes-panel empty state (the
D40 miniature, and it is right), and the confirm dialog, which confirms
[D49](design-principles.md) exactly — **Cancel holds the focus ring and *Clear review* does
not get the primary fill.** Harness deleted afterwards.

**Found by looking:** there is **no entrance motion anywhere in `src/content/`**, so D40's
three-beat entrance is a description of the Figma file, not of the product. The empty-state
copy is in the dry register, not the warm one just decided. And the *Import edits* button is
11px mono, which puts [Q9](open-questions.md) on a primary button rather than on quiet
metadata.

**Blocked:** the assembled extension **still cannot be loaded by script.** Chrome 150 stable
ignores `--load-extension`, and `Extensions.loadUnpacked` returns an id while registering
nothing. By hand through `chrome://extensions` still works; automating it needs Chrome for
Testing. Recorded on the existing task in [tasks.md](tasks.md) rather than as a new one.

**Next:** four new items in [tasks.md](tasks.md) — build the entrances or rewrite D40, a copy
pass against the warm register, and a call on whether screenshots live in the repo.

---

## 2026-08-03 15:26

**Did:** Audited the **awwditing panel** (`src/sidebar/`) — the surface that appears when an
element is selected. Rendered the real component tree at 320px against twelve element-type
fixtures rather than reading code, which is how most of it was found. Then designed the
result and built it in Figma as the page **`Awwditing Panel`** (`135:77`): 14 components,
9 variants across 3 sets, 11 edge-case specimens, every component described.

**Foundations extended, nothing re-founded** — Primitives 38→41, Chrome 41→46, Number
37→38, text styles 9→12. New: `accent/margin` + `illus/margin` (the box model's coral was a
hardcoded hex in `SpacingSection.jsx`), `accent/padding` + `alpha/padding-muted` +
`illus/padding` + `surface/padding-box`, `text/success` + `surface/success-muted` (Chrome
had danger and warning pairs but no success), `size/awwditing-w`, and the type styles
`Data/16 Medium`, `Display/Label 12`, `Data/12 Medium`. Reused `size/field-h`,
`radius/field`, `space/label-col` and `size/stepper`, which already existed.

**Eight bugs found by drawing, not by reading:** the contrast verdict says *AA Large* where
the code's own `grade` says *Fail*; the image panel prints the source size as if it were the
rendered size; the stray flag fires on radius and ignores five off-grid padding values; the
colour section invents a *text* swatch for elements with no text; a form control gets no
Typography section at all; an icon's colour is suppressed entirely; the shadow truncates at
its first bracket and the gradient at 50 characters; and Effects renders neither of the two
properties that put it on screen.

**Decided:** [D51–D56](design-principles.md). The user's calls, all of them: **legibility
beats completeness** (D51, reversing a ruling made earlier the same day, which is the
entry worth reading); a row must earn its rent and only renders when it has something to say
(D52); judge only against an external standard (D53, killing a proposed *oversized image*
flag and, with it, the *wrong* wording on the stray flag); the `hasOwnText` gate is wrong for
form controls (D54); 12 is the type floor (D55); and every box in the box model is drawn in
its own colour or none is (D56, closing audit C7).

**Corrections the user made to my work, kept as corrections:** radius stays on the box-model
corners — the finding that they read as margin is **withdrawn**; the contrast row's padding
went 8→16; the specimen's `Aa` 30→35; and the Layout cells and Typography metrics were
bunching on two different rhythms, now one 136px two-column grid.

**Open:** **Two Figma pages now describe the edit screen and they contradict each other**
([Q8](open-questions.md)) — `Edit Panel` (`109:77`) says corners leave Layout and W/H become
ordinary rows; `Awwditing Panel` (`135:77`) keeps the cross. `Edit Panel` currently holds one
pasted image and no components, so its tasks.md entry does not match the file. Also
[Q9](open-questions.md): the 12px floor is on one surface only. **None of this is in code**,
and the extension has still never been loaded into Chrome.

**Process note worth keeping:** this session ran in parallel with another chat in the same
working directory. It cost a locked Chrome profile, a branch switch underneath me, and
`docs/audit-awwditing-panel.md` being swept into a commit named for the changes panel. The
split held only because the two streams stayed in different folders.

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
