# Design principles

Numbered decisions with rationale. **Never edit one away.** If a later decision overrides
an earlier one, add it as `D<n>a` and keep the original — the history of why it changed is
the valuable part.

Decisions recorded from 2026-07-31 onward. Earlier decisions are implicit in the code and
in [superpowers/specs/](superpowers/specs/); they are not backfilled here.

---

## Anchoring

**D1 — A note that visibly didn't land beats a note pinned to the wrong element.**
A DOM path from another machine can match something plausible-but-wrong on yours.
Imported notes are anchored *strictly* (no "first thing matching `.btn`" fallback) and
verified against the text snippet the sender captured. If neither holds, no pin is placed
and the note is listed as not on this page.

**D2 — Placeability is recomputed live, never stored.**
No `orphan` flag on a record. `resolveAnchor` reads the DOM on every call, so a note whose
element returns — lazy load, route change, a reload — re-places itself with no action.
Anything that caches this breaks self-healing.

**D3 — One anchoring rule, one function.**
`domPath.resolveAnchor`. It had drifted into two copies reading two different field shapes
(`context.locator.text` vs `snippet`), which is how the popover and the pins came to
disagree. `anchorRef` normalises the shapes so the rule only ever sees one.

**D4 — The snippet check applies to imported notes only.**
Your own comment's text changing is you editing the page, not a wrong match. Gating local
notes on it would orphan your notes as you work.

## Unplaced notes

**D5 — A note whose element is gone is a first-class object, not a dead end.**
It gets its own group in the changes popover, a human description of what it was attached
to, a reply box, and a way to re-attach it. *Chosen by the user over two smaller options.*

**D6 — Describe an unplaced note from data the payload already carries.**
Tag, element text, `data-testid`, React component + source line. No screenshot, no HTML
snapshot, no new manifest permission. *Chosen by the user.*

**D6a — A bare tag is not a description.**
Found in browser verification: a local note with no captured locator rendered as just
`section`, which tells a reader less than the selector `section.activity-panel` it
replaced. `describeNote().known` is false unless text, component, or hook survived.

**D7 — Local orphaned notes join the same group as imported ones.**
One rule: no element, no pin, listed as not on this page. Previously your own orphaned
note just silently lost its pin with no explanation. *Chosen by the user.*

**D8 — Reply lives inline in the popover row, not in a floating composer.**
The composer is element-bound at six points (highlight box, positioning, context capture)
and the thread is already rendered in the row. A detached variant would be a third overlay
showing the same conversation twice.

**D9 — Numbers don't move; the gap gets explained.**
Placeability is live (D2), so renumbering would mean a lazily-mounted element silently
shifting every pin after it — the "[3]" someone just referenced in Slack becomes "[4]".
Numbers stay fixed and the popover shows the same number on the unplaced row, which is
what answers "the page shows 1, 2, 4 — where's 3?".

**D10 — Delete, not Dismiss.**
A separate "hide" needs a persisted field, a migration story, and exclusion from the
popover, the export and the count. The existing group-delete already works; its tooltip
says honestly that importing the same review again brings the note back. Tombstones are
[open question Q1](open-questions.md).

## Wire format

**D11 — `originKey` travels in the payload.**
Re-anchoring changes a record's identity (the positional path). Without carrying the
identity it *arrived* with, re-importing the same review builds a phantom edit-only record
at the dead path that `removeEmpty` won't prune — messages dedupe across records, edits do
not. *User chose to add the field after it was flagged that the earlier "no new payload
fields" constraint was about recognisability data, not identity.*

**D12 — The payload is compressed (DEFLATE), `AWWDITS/2:`.**
The trailer sits under text a human reads, and it grew with every note. Measured on a real
two-note review: 900 → 496 characters; fifty notes 22,500 → 888. A hand-tuned encoding
(shorter ids, packed paths, delta timestamps) reached only ~7,300 at twenty notes and cost
a format nobody could read.

**D12a — v1 payloads are rejected, not read.**
*User's call, against the recommendation to accept both.* The v1 format never shipped
outside development builds, so the blast radius is the user's own dev-build copies. The
decoder rejects on the version rather than failing in the inflater, so the message says
"copied again from the page" instead of claiming damage.

**D13 — Encode/decode are async; the readable text is still handed over if the trailer fails.**
Compression forced `encodeReview`/`decodeReview` to promises. `copyChanges` catches a
trailer failure and copies the prose alone — the readable text is the product.

## Chrome and tooltips

**D14 — One tooltip system. No native `title=` anywhere in `src/content/`.**
The toolbar had a designed tooltip; every other surface fell back to the OS one — ~1.5s
delay, yellow, unstyleable, anchored to the cursor. Inside dark chrome it read as a bug.

**D15 — A tooltip gets a second, quieter line for consequences.**
Native `title=` forced "Delete this note. Importing the same review again will bring it
back." into one run. Label stays scannable; the caveat still gets said.

**D16 — An empty state is not an error state.**
The changes list led with a frowning-document icon — the largest element in the panel —
for the normal first-run condition. It now shows the pencil and speech-bubble chips the
copy actually names, in the same chips the rows use, so the empty state previews what
filling it looks like.

**D17 — A control that can't act isn't shown.**
Copy hides when there is nothing to copy, following the rule the clear button already had.
Import appears in the header when there are notes and as a full-size button in the empty
state — one action, one place, never both.

**D18 — "Import comments", not "Paste".** *User's wording.* Paste describes the mechanic;
import describes the outcome.

## Testing

**D19 — Pure modules are unit-tested; DOM code is verified in a browser and said so out loud.**
Vitest runs in `node` with no jsdom. Rather than add the dependency mid-feature, content
files stay logic-free and every decision they make calls a tested pure function. Adding
jsdom to cover `locateElement`'s strict mode is [open question Q3](open-questions.md).

**D20 — Verify overlays against the real module, not a mock.**
`npx vite`, a throwaway harness importing the production file with `window.chrome` stubbed
for `runtime.getURL`. This caught D6a and a z-order bug that no test would have.

## Colour

**D21 — Colour is authored in OKLCH, not hex.**
A ramp should actually be a ramp. The chrome neutrals lock hue at 286 and chroma at 0.006
and move only lightness, so the steps are perceptually even. The hand-picked hex they
replaced held hue steady but let chroma wander 0.0034 → 0.0087 with no pattern — invisible
by eye, obvious once measured. `RAMP` in `overlayTokens.js` is the source of truth;
`src/utils/color/oklch.js` does the conversion. Values round-trip: `bar` and `label`
reproduce the original hex exactly. Needs Chrome 111+, pinned in the manifest.

**D22 — A drift guard must catch the syntax you are migrating *to*, not just the one you
are leaving.**
The old guard only grepped for hex. Migrating to OKLCH would have left it passing while
protecting nothing — a hand-written `oklch()` in a content file would have sailed straight
through. It now rejects every CSS colour function. *This is the general lesson: a guard
written against yesterday's mistake silently retires the day you change the format.*

**D23 — Every token's rendered sRGB is locked by a test.**
`#3a3a3d` is wrong in a way a reviewer can see. `oklch(0.939 0.006 286)` where `0.393` was
meant is wrong in a way nobody catches by eye — it is a perfectly valid colour. All 21 ramp
values are pinned to their hex, and a coverage test fails if a new token is added without a
lock. Never relax an expectation to make it pass; change it only in the same commit as a
deliberate colour move.

**D24 — Engaged must be measurably lighter than hover, and a test says by how much.**
Engaged sat 0.011 OKLCH-lightness above hover, so "this tool is ON" and "my pointer is
here" rendered as the same picture — the single worst finding of the toolbar audit. Now
0.053 above, with a test asserting a floor of 0.04. The invariant is the point: the bug
cannot come back silently.

**D25 — An icon-only control is held to a label's contrast, not the icons-only floor.**
*Refines the `muted`/`weak` rule.* Those tokens exist because they fail AA for text, and
that rule stands for decorative glyphs. But the three tool icons carry a button label's
whole meaning with no text beside them, so they moved from `weak` (3.28:1, reads disabled)
to `label` (5.77:1). Asserted against the source, because a token only matters where it is
applied.

## The toolbar

Findings from the 2026-07-31 design audit. The rejections matter as much as the fixes.

**D26 — No segmented track around the three tools.** *User's call, against the
recommendation.* A recessed one-of-N container was proposed to show the modes are a set.
Rejected because **all three tools can be off at once — they are deselectable, not tabs.**
A one-of-N container would state something untrue. The distinction is encoded in the
components instead: `Tool Button` has an Engaged state, `Icon Button` deliberately cannot.

**D27 — Copy is not on the toolbar.** *User's reasoning, better than the original.* It was
flagged for causing a 44px layout jump; the fix proposed was to reserve the slot. The user
removed the button instead — **making people open the changes popover to copy means they
see what they are about to send.** Verification as a feature, not friction. Side effect:
the bar is a fixed width, so no control shifts under the pointer.

**D28 — The chip says "Edits".** *User's call, against the recommendation of "Notes".* The
argument for "Notes" was that the list holds comments too, and a comment edits nothing —
plus the export preamble and the whole `src/sidebar/notes/` module already say "notes". The
user chose "Edits" anyway. A test now asserts the chip and the popover header use the same
word, because they had already drifted apart once.

**D29 — The grip stays leftmost, and became a button.** *User's call.* The position was
questioned on reading-order grounds; that is the wrong frame for a floating window. Moving
the bar out of the way is frequent, and the handle belongs where convention puts it. It is
now a `<button>` rather than a `<div>` so it can be reached at all, with arrow keys to nudge
(⇧ for 20px).

**D30 — Keyboard focus is visible and announced.**
Every control was `border:none` with no outline, so tabbing through the toolbar showed
nothing whatsoever. A two-part `:focus-visible` ring — the bar's own surface, then white —
so it reads on a transparent, hovered or engaged control alike. White because it is the one
value in the chrome that never means state. Plus `role="toolbar"`, `aria-pressed` per tool
and `aria-expanded` on the chip; the engaged fill was invisible to assistive tech.

**D31 — The shortcuts stay ⌘ / ⌘⇧ / X.** *User's reasoning, overruling the finding.* They
were called inconsistent for mixing two modifier-holds with a letter. That was a taxonomy
argument, not a use argument: all three sit under the resting left hand while the right hand
mouses, which is one coherent rule and a better one. What survives is minor — the letter X
means measure while the X glyph 300px away means close.

**D32 — Icon sizes stay uniform at 20px.** *User's call.* Measured ink coverage varies
92% / 83% / 83%, so per-icon sizes were proposed. Rejected on maintenance: a size map rots
the moment a fourth tool is added. Dropping the chip's glyph (D33) removed the worst
offender at 75% × 67% anyway.

**D33 — The chip drops its leading glyph.** Icon plus word plus count was three elements
for one idea, and the word is the label.

**D34 — Five floating surfaces are deliberate.** *User's reasoning.* They were read as
fragmentation. The opposite: a single surface forced navigating away from the work to reach
a control. Independently placed surfaces are the point, and tying them to the toolbar would
undo what that bought. The bottom-centre default likewise stays — floating over the content
is worse for a tool whose job is looking at that content.

## The changes panel

**D36 — The panel is an index, an outbox and a lost-and-found. It is not a worklist.**
Its core job is two things: house every comment, and get you to one. A pin can be
off-screen or inside a scrolled container, so the list is how you find it and travel to it.
Copy lives here and nowhere else ([D27](#)) and it is the only surface that can show a note
with no pin ([D5](#)). Reading a full thread and answering it happen at the pin
([D8](#)). *Established after a review critiqued the panel as the receiver's worklist and
proposed a heavier row on that basis — four findings died when the purpose was written
down.* See the Surfaces section of [design-context.md](design-context.md).

**D37 — A row is a target you choose, so change weight, not order.** The address stays a
quiet 11px header on top where it has always been; the note steps up to 13px `text/primary`
and becomes the largest text in the panel. *This finding was wrong twice, corrected both
times by the user.* Round 1 proposed **adding** the element's identity to every row —
rejected, because the receiver has never seen the page and does not know its copy or its
component names. Round 2 proposed **moving** the note above the address — rejected, because
the address and the scope control are a header and headers belong on top.

**D38 — Provenance is a named ground, not a magenta rail.** *User's call, overriding a
written rule.* [design-context.md](design-context.md) previously specified the rail as the
mechanism. In review the rail did not read as provenance to anyone, including its author —
"I don't know exactly what those are". A message from the other side now sits on
`surface/received` with the words *Their reply*; the whole unplaced group sits on
`surface/group`. Both are white-alpha so they composite over a row's hover fill instead of
vanishing under it, the same trick `surface/badge` already used. **The *Not doing* rule
still holds** — "their" is a side, not a person; only the rail is gone.

**D39 — The pin picture means there is a pin.** *User's call.* A note under "Not on this
page" has no pin — that is the definition of the group — so drawing it with the comment
gradient states something untrue. Placed notes keep the gradient; unplaced keep the number
and the shape on `surface/sunken`, darker than the bar. The rule ends up saying itself.

**D40 — The empty state shows the gesture, in the product's own selection language.** Not a
skeleton list, not a logo: a page in miniature with one element picked, drawn as a box with
a fill and a mono badge naming the selector — what `content-highlight.js` actually puts on a
page. Four directions were drawn; this one chosen. It is entirely monochrome and nothing in
it reaches `text/primary`, because an earlier pass at full foreground read as harsh. The
entrance is three beats on one easing curve with no overshoot — the spring *was* the
harshness.

**D41 — Sentence case. No small-caps micro-labels.** *User's call.* Section headers, the
provenance label and every eyebrow are sentence case. Uppercase letterspaced mono labels
were proposed for section headers and rejected on sight as a house style nobody asked for.

**D42 — `Data/9 Illustration` is a named exception to the 11/12/13 scale.** The selector
badge inside the empty-state page miniature is 9px mono. It is a drawing of text at
miniature scale, never real UI text. Named rather than silently broken, and the style's own
description says so.

**D43 — Multiple comments on one element, not replies.** *User's call, 2026-08-01, scoping
the design.* A record already holds a thread, and the panel already merges comments and edits
into one time-ordered list — that part stays. What is deferred is the **reply flow** as a
distinct thing: answering someone else's note, the provenance treatment that goes with it,
and the composer states that serve it. It was making every surface carry a second axis for a
case that is not yet worth it. **Several notes on one element is enough** to be useful, and it
is the shape the panel is designed around from here. The reply components already built
(Reply Bubble, Reply Composer, the composer's Thread state) stay in the file as prior art;
they are simply not extended, and no new surface assumes a reply exists.

## How we ship

**D35 — `main` moves only through a reviewed pull request.**
Work happens on `feat/…` or `fix/…` branches. A GitHub ruleset blocks direct pushes,
force-pushes and deletion of `main`, and requires the `tests + build` check to pass. A local
`.githooks/pre-push` runs the same checks before anything leaves the machine and refuses a
push to `main` outright. Approvals are set to 0 deliberately — this is a solo repo and
GitHub will not let you approve your own PR, so anything higher is a permanent lockout.
Enable the hook once per clone: `git config core.hooksPath .githooks`.

## Building the panel (2026-08-01)

**D44 — The panel's focus ring is an `outline`; the toolbar's stays a box-shadow.**
Both draw the same picture — 2px of white, held 2px off the control (D30). They differ in
what fills the gap. The toolbar's inner layer is bar-coloured, which is right on a bar and
wrong on a row: it would cut a dark line through the row's hover fill. `outline-offset`
leaves the gap transparent, so the hover surface shows through. *This is a named variation,
not a fork — the recipe is one recipe, drawn with the property each surface needs.* A ring
must always be a stroke and never a fill; a fill is eaten by the hover surface, which is
exactly what the hover+focus edge case was drawn to prove.

**D45 — A leading ellipsis is `direction:rtl` plus an isolated `<bdi>`, never
`unicode-bidi:plaintext`.** The address truncates from the LEFT because the leaf of a
selector is its only informative token (audit I5). Two halves, both load-bearing:
`direction:rtl` on the box is the only thing that moves the ellipsis to the start, and a
`<bdi dir="ltr">` around the text stops the box reordering the selector's own neutral
characters — without it `.card .lede` renders as `card .lede.`. The plan specified
`unicode-bidi:plaintext` for that second job and it is exactly wrong: plaintext resolves
the BOX's direction from its content, so the box turns ltr and the ellipsis goes straight
back to the right end. *Caught in the browser, not by reasoning — which is the whole
argument for D20.*

**D46 — Captured colours are compacted to hex at capture, not at render.**
`getComputedStyle` only ever answers in `rgb()`, so an edit's `before` arrived as
`rgb(85, 85, 85)` — three times the width of `#555555` in a 279px column, and the
difference between a value that fits and one that ellipsizes away. Compacting at capture
rather than in the panel means the payload and the text export carry the short form too,
which is the form a developer would have typed anyway. Anything unconvertible (fractional
channels, out-of-range values) is left verbatim: a wrong colour is worse than a wide one.

**D47 — D38 is product-wide, not panel-only.** *Settles the open decision the plan left.*
The magenta rail lived in the comment composer as well as the panel. Removing it from one
and not the other would have left the product expressing "this came from the other side"
two different ways, one of which had already been judged unreadable. The composer now uses
the same `received` ground and the same words — *Their reply* — as the panel.

**D40a — The empty state's selector badge does reach `text/primary`.** *Refines D40.*
D40 says nothing in the illustration reaches primary; the built specimen puts the 9px badge
there, and that is the right call. Everything D40 was defending is a drawn *block* — those
stay at or below `border/chrome`. The badge is the one piece of real text in the drawing,
at 9px on a 10%-white ground, and holding it below primary makes it unreadable rather than
quiet. The rule stands for the blocks; the badge is a named exception, like its size (D42).

**D48 — One modal card, two callers.** *`src/content/dialog.js`.* The Import and Confirm
dialogs are the same card in Figma — 440px and 360px wide, and identical in every other
respect down to the 2px lift on the actions row. So the scrim, the card, the head, the
actions row, the three button ranks, Escape, the backdrop click and where focus lands are
drawn once and both callers fill in the middle. *This is the same argument as
[D14](#)'s one tooltip system:* the page-context layer has no stylesheet to keep it honest,
and drawing the same card twice is precisely how it reached 43 colours the first time.

**D49 — `window.confirm` is gone.** *Replaces the last native dialog in the product.*
Clearing a review is the only irreversible thing the panel does, and it asked with a browser
chrome bar erupting out of the top of the screen, in the OS's typeface, while the surface
that asked for it sat in dark chrome 300px below. The replacement carries `text/danger` on
`surface/danger-muted` and **does not get the primary fill — Cancel should be the easy one**,
and focus starts there, so a reflex Enter gets the reversible outcome. The body says what
[D10](#) already promises: importing the same review again brings the notes back.

**D50 — A dialog this panel opened is not a click "outside" it.** The panel dismisses on any
mousedown beyond its box, which now includes the dialogs it opens itself. Without an
exemption, opening Import or Clear-all would dismiss the panel underneath — and cancelling
would leave you with nothing, having changed nothing. Every dialog carries `DIALOG_CLASS`
and the panel's outside-click check skips it.

**D25a — A placeholder is text, and the rule has no exception for it.** *Overrides the
Figma paint.* The import field's placeholder was specified as `text/muted`. On the raised
input surface that measures **2.19:1** — under even the 3:1 non-text floor, let alone AA.
It now uses `label`, which reaches 4.01:1 there. **Still short of 4.5**, and inherently so:
small text on the raised input surface cannot clear AA without a token that does not exist.
Recorded rather than quietly accepted — if the field ever matters more than it does, the
fix is a lighter ink, not a lower bar.
