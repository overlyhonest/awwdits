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
