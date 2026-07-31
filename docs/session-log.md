# Session log

Newest first. A trail, not a transcript. Decisions live in
[design-principles.md](design-principles.md) — link them, don't restate them.

---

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
