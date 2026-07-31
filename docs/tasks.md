# Tasks

## Now

- [ ] **Commit the portable-review work.** The entire feature is uncommitted in the
      working tree — ~20 modified files and 12 new ones. *Done looks like:* the tree is
      clean and the work is on a branch or on `main`. — added 2026-07-31

## Next

- [ ] **Test the whole feature in the real extension.** Everything so far is verified by
      unit tests plus isolated module harnesses; the assembled extension has not been
      loaded and driven end to end. *Done looks like:* the manual script in the plan file
      runs clean — create a review, clear, break an element two ways, import, reply,
      re-anchor, re-import (must be a no-op), reload (must self-heal).
      — added 2026-07-31
- [ ] **Decide the payload compatibility story before first release** — see
      [Q4](open-questions.md). *Done looks like:* a `D` entry saying whether the decoder
      gets a v-compat path, written before a Web Store submission. — added 2026-07-31
- [ ] **Match export numbering to pin numbering** — see [Q2](open-questions.md).
      *Done looks like:* `formatAll` takes the `numberNotes` map, and
      `exportNotes.test.js` snapshots are updated deliberately. — added 2026-07-31
- [ ] **Tombstones for deleted imported notes** — see [Q1](open-questions.md).
      *Done looks like:* deleting an imported note survives importing the same review
      again, and there is a way to see and restore what was dismissed. — added 2026-07-31
- [ ] **Decide on jsdom** — see [Q3](open-questions.md). *Done looks like:* either
      `locateElement` strict mode has a test, or a `D` entry says why it never will.
      — added 2026-07-31

## Done

- [x] Unplaced notes: group, describe, reply, re-attach — added 2026-07-31, done 2026-07-31
- [x] Shared anchoring rule in `domPath.js`; repoint pins, popover, row-select, pin-click
      — added 2026-07-31, done 2026-07-31
- [x] Fix rows scrolling to the wrong element (loose lookup vs strict badge)
      — added 2026-07-31, done 2026-07-31
- [x] Fix re-import creating a phantom edit-only record after a re-anchor
      — added 2026-07-31, done 2026-07-31
- [x] Stable note numbers shared by pins and the popover — added 2026-07-31, done 2026-07-31
- [x] Compress the payload (`AWWDITS/2:`) — added 2026-07-31, done 2026-07-31
- [x] Delete a style edit from the thread it appears in — added 2026-07-31, done 2026-07-31
- [x] Redesign the changes empty state — added 2026-07-31, done 2026-07-31
- [x] Migrate every native `title=` to the designed tooltip; add a detail line
      — added 2026-07-31, done 2026-07-31
