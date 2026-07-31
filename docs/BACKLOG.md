# Backlog

Parked work — problems we've decided are real but haven't scheduled. Newest first.

Long-form investigations only. The short list of what's unresolved lives in
[open-questions.md](open-questions.md), which links back here.

---

## Deleting an imported note doesn't survive the next paste

**Reported:** 2026-07-31

Delete a note that arrived in a review, then paste an updated review from the same person,
and it comes back. "They send v2" is the normal case, so this resurrects everything you
just triaged.

### Why it happens

`mergeReview` builds its `seen` set from *current* state (`recordOps.js:198`), and the
module comment at `:188-189` says so outright: "a message you deleted and then re-imported
deliberately comes back." That's correct for the case it was written for — you didn't mean
to lose a message just because you cleared it locally once.

### What it would take

A tombstone store: a persisted set of dismissed message ids, unioned into `seen` on merge,
plus somewhere to see and restore them. The storage-shape decision is the real work — it
has to survive `migrateRecords`, and a tombstone that outlives the note it refers to is a
slow leak.

Until then, the group-delete tooltip on an unplaced note says what actually happens.

---

## Export numbers don't match pin numbers

**Reported:** 2026-07-31

The copied text numbers `[1]`, `[2]`, `[3]` over *all* records (`exportNotes.js:17`), while
pins and the changes popover number only records that have a thread
(`noteNumbers.js`). An edit-only record consumes an export number and never had a pin, so
the two have always disagreed — this predates the unplaced-notes work, which only made the
numbering explicit.

### What it would take

Pass the same `numberNotes(records)` map into `formatAll`. Small change, but it alters the
text of every export and `exportNotes.test.js` snapshots that prose — so it needs a
deliberate call, not a drive-by fix.

---

## Mobile / responsive review is unusable

**Reported:** 2026-07-31

Reviewing a narrow or responsive viewport doesn't work. The toolbar, properties panel,
and edit panel all live *inside* the viewport being reviewed, so they cover the very
thing you're trying to look at. At mobile widths there's nowhere for them to go.

### What we already know

- **Panel geometry is hardcoded and computed once.** `src/content/content-script.js:79-87`
  sets a `300 × min(85vh, 700)` right-docked container at injection time. Neither the
  panel container nor the toolbar listens for `resize`, so shrinking the window strands
  both at their injection-time coordinates.
- **No touch support anywhere.** Every drag/press path is `mousedown`/`mousemove`/`mouseup`
  only — `toolbar.js:147-165`, `content-script.js:200-212`, `changesPopover.js:116`,
  `comment-overlay.js:209`. No `pointerdown`, no `touch-action`, no `(pointer: coarse)`.
- **No breakpoints.** The only `@media` in `src/` is `prefers-reduced-motion`
  (`src/sidebar/styles.css:145`). Everything viewport-aware is edge-clamping against
  `window.innerWidth/innerHeight`, not layout adaptation.
- **`EditorPanel.jsx` is the most hostile to narrow widths** — fixed `width: 80` inputs,
  `width: 88` label columns, a `width: 172` margin grid. `PaddingCross` needs ~250px of
  content width before padding.
- **Any fix has to land in two places.** Panel geometry lives in the page context
  (`content-script.js`); the panel's content layout lives in the iframe (React inline
  styles). The iframe can't see the page's viewport and the content script can't see the
  panel's content width.

### Directions worth exploring

- Dock the panel *outside* the viewport being reviewed (page-level side dock that shrinks
  the page, rather than an overlay on top of it).
- A compact toolbar variant below some width — icons only, no Changes label.
- Give `EditorPanel` a narrow layout (stacked rows, fluid inputs) instead of fixed columns.
- Add `resize` handling so both surfaces re-clamp when the viewport changes.
- The existing pure-geometry pattern (`toolbarGeometry.js`, `commentOverlayGeometry.js`)
  is the right home for the layout decisions — panel geometry has no such module yet.
