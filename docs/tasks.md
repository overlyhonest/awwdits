# Tasks

## Handoff — Figma panel library (written 2026-08-01, for continuing in a new chat)

**File:** `z3wqLduaMvdMsaTZMu9A7J`. Load skills `figma-use` + `figma-generate-library`
before any `use_figma` call, and pass both in `skillNames`.

**Standing rule:** *extend, never re-found* (see [CLAUDE.md](../CLAUDE.md)). Everything below
went into the **existing** collections. Do not create a second collection, ramp or naming
scheme. **If something genuinely cannot extend, raise it before doing it.**

### File structure (2026-08-01)

Every page is made of **sections**, and every top-level node lives in one — nothing loose.

- **`Component`** — the thing people instance.
- **`Parts`** — sub-components of that surface.
- **`Edge cases · not components`** — specimens. Named that way on purpose so nobody
  instances a specimen by mistake.

Sections are laid out left-to-right with a 120px gap, Component first. **Verified: no page
has overlapping sections.**

**Naming.** A component that only ever appears inside one surface is namespaced to it; a
component shared across surfaces gets its own namespace; a top-level surface stays bare.
So `Changes Panel/Group Header`, not `Section Header` — a header of *what*, *where*.

| Namespace | Holds |
| --- | --- |
| *(bare)* | `Changes Panel` · `Import Dialog` · `Confirm Dialog` · `Tooltip` |
| `Changes Panel/…` | `Header` · `Group Header` · `Row` · `Row Scope` · `Empty State` · `Empty Illustration` · `Reply Bubble`* · `Reply Composer`* |
| `Note Pin/…` | `In panel` · `On page` — the pairing IS the point (D9, D39) |
| `Page Overlay/…` | `Comment Composer` · `Highlight` · `Measurement` · `Pick Hint` |
| `Icon/…` | pre-existing, unchanged |

\* deferred under [D43](design-principles.md) — kept as prior art, not extended.

**`Tool Button`, `Chip` and `Toolbar` were deliberately NOT renamed** — pre-existing and
already shipping; renaming them would churn what works. They are the one inconsistency with
the convention above, and that is a decision, not an oversight.

**Pages:** Cover · Foundations · ─── · Icons · Tool Button · Chip · Toolbar · Note Pin ·
Panel Row · Changes Panel · Import Dialog · Confirm Dialog · Tooltip · Page Overlays ·
─── · Decisions.

### Conventions to match

- Variants are single-axis where possible: `State=Rest|Hover`, `Type=…`, `Kind=…`
- Child nodes are lowercase (`icon`, `note`, `address`, `delete`, `gutter`)
- Every fill/stroke bound to a Chrome variable; every size/radius/gap to a Number variable
- Primitives have `scopes: []`; semantics get targeted scopes; all have `var()` code syntax
- Component `description` carries the **why**, citing `D…` / audit item numbers
- Component-set frame fill = `surface/bar`; page background = `#1B1B1E`
- **Do not add a shared TEXT property to a node that should differ per variant** — the
  default overwrites every variant. Import Dialog hit this; the property was removed.

### Built — 18 components, node IDs for reuse

| Component | Node | Page |
| --- | --- | --- |
| `Note Pin/In panel` | `38:68` | Note Pin |
| `Note Pin/On page` | `70:71` | Note Pin |
| `Changes Panel/Row` | `48:170` | Panel Row |
| `Changes Panel/Row Scope` | `40:72` | Panel Row |
| `Changes Panel` | `57:196` | Changes Panel |
| `Changes Panel/Header` | `55:74` | Changes Panel |
| `Changes Panel/Group Header` | `50:64` | Changes Panel |
| `Changes Panel/Empty State` | `54:65` | Changes Panel |
| `Changes Panel/Empty Illustration` | `54:64` | Changes Panel |
| `Changes Panel/Reply Bubble` * | `50:66` | Changes Panel |
| `Changes Panel/Reply Composer` * | `65:187` | Changes Panel |
| `Import Dialog` | `62:106` | Import Dialog |
| `Confirm Dialog` | `64:64` | Confirm Dialog |
| `Tooltip` | `58:81` | Tooltip |
| `Page Overlay/Highlight` | `64:85` | Page Overlays |
| `Page Overlay/Measurement` | `75:69` | Page Overlays |
| `Page Overlay/Comment Composer` | `71:87` | Page Overlays |
| `Page Overlay/Pick Hint` | `71:88` | Page Overlays |
| `Icon/Trash` / `Icon/Pencil` | `45:66` / `45:69` | Icons |

`Chip` (`Label` + `Count` props, Rest/Hover/Open) already covered the toolbar chip — checked,
nothing needed.

### Edge cases — on each component's page

There is no separate Edge Cases page any more; every specimen sits in an
**`Edge cases · not components`** section on the page of the component it belongs to.

| Case | Lives on |
| --- | --- |
| Several comments + an edit on **one element** (the D43 shape) | Panel Row |
| **Five edits**, no pin — the pencil holds the gutter | Panel Row |
| A **long comment** — the row grows, nothing truncates | Panel Row |
| A **long address** — truncates (wrong end on purpose; code truncates left, I5) | Panel Row |
| A **long edit value** — ellipsises rather than breaking mid-value | Panel Row |
| **Hover and focus together** | Panel Row |
| **A description that truncates** — page copy is long | Panel Row |
| **Composed** — a real review, everything at once | Changes Panel |
| **Two-digit pin** (12) and the numbering gap | Changes Panel |
| **Degraded** — one row describable, one down to a raw selector (D6a) | Changes Panel |
| **Edits only** · **everything missing** · **a review of one** | Changes Panel |
| **Copy feedback** — "Copied 3" | Changes Panel |
| **Panel flipped below the chip** at the top of the viewport | Changes Panel |
| A **thread past its ceiling** — clipped at 220 | Page Overlays |
| A **badge that would run off the left edge** — clamps to 4px | Page Overlays |
| **Tooltip detail wrapping** at MAX_WIDTH 240 | Tooltip |
| **An empty review** · **a different origin** | Import Dialog |
| **Confirm over a real scrim** | Confirm Dialog |

**Found by drawing them — worth a look before code:**

- The inline "Their reply" label costs a **hanging indent on every wrapped line**. Fine at
  two lines, wasteful at five. (Moot for now under D43, but it will come back.)
- `surface/group` is white at 4%, so an isolated specimen renders as nothing. That is *why*
  it works on the bar — but it has to be shown on one.
- The focus ring had to be a **stroke, not a fill**: on a hovered row a fill would be eaten
  by the hover surface. The hover+focus case is what proves it.

Foundations: **Primitives 38, Chrome 41, Number 36**, 9 text styles, 5 effect styles.
Last audit 2026-08-01: **0 unbound paints, 0 components without a description**, no page
with overlapping sections.

### Still to design

**Nothing.** The library is complete: 18 components, every edge case drawn, focus rings wired
to every focusable control, Foundations and Cover current.

Focus is a **boolean per control** (`Focus Import`, `Focus Copy`, `Focus Clear`, `Focus
Cancel`, `Focus Send`), not a `Focus=` axis — an axis cannot say "Copy is focused" without
implying the others are absent, and adding one would have forced every existing instance to
re-point. Controls that are instances (the trash) sit in a wrapper frame that can hold the
ring.

**Next is code.** See [panel-implementation-plan.md](panel-implementation-plan.md).

### Not a design task — a product decision

- [ ] **The import dialog has no pending state.** `parse()` in `pasteReview.js` is async
      because decoding decompresses, and every keystroke re-parses. While a decode is in
      flight the dialog shows the *previous* status — so on a slow decode of a large review
      it can briefly read as valid when it is not yet known to be. There is a `seq` guard
      against out-of-order results, but nothing tells the user work is happening.
      **Decide whether that needs a state at all** before designing one; on a fast decode
      a flicker would be worse than the stale line.

### Verified as NOT gaps

- `Tooltip` now has `Keys + click`, which is what the three toolbar tools use — the
  most-seen tooltip in the product, and it was missing. `detail + keys` and a bare `click`
  are handled by `tooltip.js` but **never called anywhere**, so they are not drawn.
- `Chip` already covered the toolbar chip (`Label` + `Count`, Rest/Hover/Open).

### Found while building — needs a decision, not just a fix

- [x] **The Comment Composer's magenta rail** — settled 2026-08-01. D38 is product-wide,
      not panel-only ([D47](design-principles.md)): the composer uses the same `received`
      ground and the same words, *Their reply*.
- [x] **Two unrelated empty states** — settled 2026-08-01. Deliberate and staying that way.
      The disc marks the product, the miniature shows a gesture; they answer different
      questions and nothing should connect them.
- [x] **`DESIGN_SYSTEM.md` cited Figma node `2125:2452`** — fixed 2026-08-01 to `38:68`,
      the `Note Pin` pair. The surrounding paragraph was wrong too: it said comment magenta
      never appears in chrome, which the panel's gutter disc now contradicts by design.
- [ ] **`alt/engaged-L393` duplicates `chrome/3-engaged` exactly**; `L431` / `L471` /
      `L930` look like toolbar-audit leftovers. Cleanup candidates.

## Now


- [ ] **Reconcile the `*-badge` shades and `Body/11` back into code.** The Figma build
      surfaced three tokens the code has but Figma lacked (`infoBadge`, `warningBadge`,
      `successBadge`) and two Figma now has that code expresses inline (`Body/11`,
      `Elevation/Keycap`). *Done looks like:* a check that the two sides agree, and
      `overlayTokens.test.js` locking the badge shades' sRGB like the rest.
      — added 2026-07-31
- [ ] **Implement the panel review in code** — 18 findings, all with a fix agreed. Nothing
      has been written yet; the design is Figma-only. *Done looks like:* `changesPopover.js`
      matches the Figma components, `npx vitest run` and `npm run build` pass, and the
      one-token fixes (V4 arrow, V8 scope pill) are covered by the token test.
      — added 2026-07-31

- [ ] **Load the extension and drive it end to end.** Everything is verified by unit tests
      plus isolated module harnesses; the assembled extension has still never been loaded.
      `chrome.storage` and strict-CSP pages are entirely unexercised, and this is now
      *merged to `main`*. *Done looks like:* `chrome://extensions` → Load unpacked →
      `dist/`, then the manual script runs clean — create a review, clear, break an element
      two ways, import, reply, re-anchor, re-import (must be a no-op), reload (must
      self-heal) — plus tab through the toolbar and confirm the new focus rings appear.
      — added 2026-07-31

## Next

- [ ] **Migrate `src/sidebar/` to OKLCH.** Only the page-context overlays were converted.
      `tokens.css` still holds 35 hex values, plus 5 components, and the drift guard does
      not scan `src/sidebar/` at all — so nothing stops it drifting. See
      [Q6](open-questions.md). *Done looks like:* `tokens.css` authored in OKLCH from the
      same ramp, the guard extended to cover the directory, and locked-value tests as
      per [D23](design-principles.md). — added 2026-07-31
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
- [ ] **Copy feedback in the popover could say more.** It now reads "Copied 3" for 1.4s.
      A scale-in on the check was designed but not built. *Done looks like:* a call on
      whether it is worth it, since the popover already shows the list you copied.
      — added 2026-07-31

## Done

- [x] **Build the Import and Confirm dialogs (Phase 6)** — both surfaces now share one card
      ([D48](design-principles.md)). Import matches all four Figma shapes (empty / invalid /
      valid / path-mismatch); Confirm replaces the last `window.confirm` in the product
      ([D49](design-principles.md)), with focus on Cancel and no primary fill on the
      destructive button. The panel no longer dismisses itself when it opens one
      ([D50](design-principles.md)). The import placeholder moved off `muted`, which measured
      2.19:1 ([D25a](design-principles.md)). **The panel implementation plan is now complete.**
      — added 2026-08-01, done 2026-08-01

- [x] **Build the changes panel in code, Phases 0–5** — the whole surface from the Figma
      design: four new ramp steps and three alpha grounds, the row rebuilt (pin/sunken/pencil
      gutter, the note stepping up to 13px, hairlines, the bordered scope pill, the value
      pair that truncates instead of wrapping, the left-truncated address), the panel's
      always-on section header, the unplaced group on its own ground, sticky headers and a
      foot fade, the header's Copy-over-Import ranking, the page-miniature empty state, and
      focus rings on everything. Plus the composer's magenta rail removed to match.
      Verified in a browser harness against the Figma specimens — which is how
      [D45](design-principles.md) was caught, the plan's own recipe being wrong.
      **Phase 6 (the two dialogs) is still open — see Now.**
      — added 2026-08-01, done 2026-08-01

- [x] **Design review of the changes panel, and its purpose written down** — 18 findings
      kept, 4 dropped with reasons, purpose agreed and recorded ([D36–D42](design-principles.md),
      Surfaces in [design-context.md](design-context.md)). Seven artifact rounds.
      — added 2026-07-31, done 2026-07-31
- [x] **Build the panel component library in Figma** (`z3wqLduaMvdMsaTZMu9A7J`) — 17
      components across 10 new pages, including the on-page pin, the comment composer
      (the detail view) and the pick hint. Plus `Icon/Trash` and `Icon/Pencil`.
      **0 unbound paints across 265 checked; every component described.** Remaining
      surfaces and open decisions are in the Handoff section at the top of this file.
      — added 2026-07-31, done 2026-08-01
- [x] **Extend the Figma foundations for the panel** — Primitives 18→35, Chrome 17→37,
      Number 24→36; `Data/9 Illustration`, `Body/11`, `Elevation/Keycap` added. No new
      collections, no second ramp; 8 pre-existing variables backfilled with code syntax.
      — added 2026-07-31, done 2026-07-31

- [x] **Commit the portable-review work and set up a branch workflow** — merged as PR #1;
      `main` protected by a ruleset, CI on every push, pre-push hook, `v1.2.1` tagged as a
      rollback point. See [D35](design-principles.md).
      — added 2026-07-31, done 2026-07-31
- [x] **Toolbar design audit, and colour moved to OKLCH** — 8 fixes, 6 findings rejected
      with reasons. See [D21–D34](design-principles.md).
      — added 2026-07-31, done 2026-07-31
- [x] Build the toolbar as real Figma components + variables — added 2026-07-31,
      done 2026-07-31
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
