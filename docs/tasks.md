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

### Awwditing Panel · Edit — reworked 2026-08-03

An earlier `Edit Panel` page was built, rejected and deleted — it modelled Edit as its own
surface. The kept direction is **one panel, two modes** (`Awwditing Panel`,
`Mode=Inspect | Mode=Edit`). **Inspect is settled and was not touched.** Everything below is
Edit only, and every part extends what already existed.

**The input model.** One control for anything with four sides; a struck original wherever a
value changed; sections that collapse and carry their row count; border width beside border
colour. **Edit went 1,270px → 984px.**

| Change | Where |
| --- | --- |
| `Awwditing/Sides` — **new**. One value while the sides match, four when they don't | Parts |
| `Awwditing/Field` — added `was` + `Modified` | extended |
| `Awwditing/Section Header` — added chevron, changed dot, row count | extended, all default OFF |
| `Awwditing/Panel Header` — added `showReset` / `resetLabel` | extended, default OFF |

Every addition defaults **off**, so Inspect renders exactly as before.

`Awwditing/Cross` is now **unused** — `Sides` replaced it. Kept, not deleted: it is the record
of the nine-field cross that audit A3 was written about. Delete it deliberately or not at all.

**Six edge cases drawn** (`Edge cases · not components`): every section touched · every side
split · everything collapsed · values longer than the field · big and negative numbers ·
a passing contrast.

**Field sizing — fixed 2026-08-03 after review:**

- `Awwditing/Field` had a **`spacer` frame** between value and stepper. With a hugging value
  it overflowed any field under ~196px — two Size fields side by side get 90px each, and the
  stepper was pushed outside its own control. The spacer is gone; **the value fills and
  truncates** instead.
- **A field that sits two-up uses `Data/13`.** Full-width fields keep `Data/16` — the value
  you came to read. Size was `Data/16` in a 90px field and could not show `149px`.
- **Split sides have no stepper.** A split field is 73px; a 12px stepper plus its gap left
  23px for the value. A stepper that small was never a usable target — dragging the value and
  the arrow keys are the real controls, and the linked field keeps its stepper.
- `Icon/Link` and `Icon/Check` were drawn **stroked**; both have filled Tabler variants and
  now use them. A 2px stroke scaled 24→12 is ~1px of mush. Chevrons stay outline —
  `filled/chevron-up` does not exist, and a stepper needs its pair to match.

**Still truncating, drawn on purpose:**

- A **four-digit size** (`1440px`) in a half-width field loses its unit → `1440…`.
- A **colour value sharing a row** with border width → `#C418…`.

**Found by drawing them:**

- **A changed colour truncates to `#8A…`.** The swatch has already spent the row, so a struck
  hex says nothing. A colour should show its **old swatch** beside the new one. *Not built —
  it is a decision.*
- **A collapsed section's chevron still points down.** `Awwditing/Section Header` needs a
  collapsed chevron; rotation cannot be overridden in an instance, so it needs either an
  `Icon/Chevron Right` or an instance-swap property.
- Split-side values had to drop to `Data/13` — at `Data/16` the stepper clipped. That is
  consistent with the size rule: four numbers in a grid is the dense case.

Audit 2026-08-03: **15 components, 0 without a description, 0 section overlaps.** The 12
unbound paints are all swatch/chip fills — a literal page colour, which must never be tokenised.

### Still to design

**Nothing.** 26 components across every surface, every edge case drawn, focus rings wired
to every focusable control, Foundations and Cover current.

Focus is a **boolean per control** (`Focus Import`, `Focus Copy`, `Focus Clear`, `Focus
Cancel`, `Focus Send`), not a `Focus=` axis — an axis cannot say "Copy is focused" without
implying the others are absent, and adding one would have forced every existing instance to
re-point. Controls that are instances (the trash) sit in a wrapper frame that can hold the
ring.

**Next is code.** The changes panel: [panel-implementation-plan.md](panel-implementation-plan.md).
The Edit screen: [edit-screen-implementation-plan.md](edit-screen-implementation-plan.md) —
eight phases, `editShape.js` first, blocked only on the Google Fonts question.

### Not a design task — a product decision

- [ ] **The font picker calls Google, and `PRIVACY.md` says nothing does.**
      `injectGoogleFont()` in `content-script.js:39` appends a `<link>` to
      `fonts.googleapis.com` on every `font-family` change. The font loads and the edit
      works — but `PRIVACY.md:44` says awwdits makes a network request *"in exactly one
      situation"* (an image HEAD), and `CLAUDE.md` states **nothing leaves the machine,
      no network calls**. This sends the user's IP and the reviewed page's referrer to a
      third party. It also fails silently on strict-CSP pages, because that `<link>` is
      governed by the *page's* policy — the exact trap `overlayTokens.js:236` documents as
      the reason awwdits vendors its own faces. **Either document the request in
      `PRIVACY.md` and keep the 50 fonts, or offer only the families the page already
      loaded.** A Web Store reviewer reads that page. Found 2026-08-03 during the Edit
      panel review; it predates it.

- [ ] **A blocked edit shows the request, not what the page is doing.** With min-/max-
      clamping, the row reads *was 300 · now 400* while the notice says the used value is
      320 — three numbers for one property. Decide whether a blocked field should show the
      effective value with the request demoted, or keep the request and let the notice
      carry the truth. Drawn as an edge case on the `Edit Panel` page. Related to the
      stale-field problem (audit 06).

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

- [ ] **Decide the changed-colour marker.** A changed colour truncates to `#8A…` — the swatch
      has already spent the row, so the struck hex says nothing. Proposal: show the **old
      swatch** beside the new one. *Done looks like:* a call, and if it is yes,
      `Awwditing/Field` `Kind=Colour` carries a second swatch behind the `Modified` boolean.
      Drawn on the "Every section touched" specimen. — added 2026-08-03

- [x] **Give a collapsed section its own chevron.** ~~It still points down when closed.~~
      **Closed in code 2026-08-03** ([D68](design-principles.md)): one glyph rotated −90° on
      the 120ms state curve, so the rotation itself is the motion that explains what happened
      and no second icon joins the set. *Still open in Figma* — the instance cannot rotate, so
      `Awwditing/Section Header` needs an `Icon/Chevron Right` or an instance-swap to match
      what ships. — added 2026-08-03

- [ ] **Delete the empty `Edit Panel` Figma page** (`109:77`, zero children). An empty page
      with that name reads as a second source of truth beside `Awwditing Panel`.
      *Done looks like:* the page is gone and [Q8](open-questions.md)'s closing note is
      amended to say so. — added 2026-08-03


- [x] **Resolve the two edit-screen designs before either is built** — **done**, see
      [Q8](open-questions.md). `Edit Panel` was deleted; `Awwditing Panel` (`135:77`) is the
      single description, and the input model it carries is [D64–D66](design-principles.md).
      — added 2026-08-03

- [x] **Implement the Edit screen in code** — **done 2026-08-03**, all eight phases of
      [edit-screen-implementation-plan.md](edit-screen-implementation-plan.md).
      `edit/editShape.js` (38 tests) and `edit/scrubStep.js` (17 tests) are the tested spine;
      `Field.jsx` and `Sides.jsx` replaced nine of `EditorPanel.jsx`'s seventeen local
      components and the file went 677 lines → ~300. Direct manipulation, the struck original,
      collapsible sections carrying their counts, border width beside border colour, Reset in
      the header, and the four code-only findings (B5/D4, D1, D2, D3) all landed. 500 tests
      and the build pass; every specimen was checked in a throwaway harness
      ([D20](design-principles.md)). Two new rules: [D67–D68](design-principles.md).
      **Never loaded into Chrome** — the drag, the collapse and the native colour picker are
      verified in a harness, not in the extension. — added 2026-08-03

- [ ] **Implement the awwditing screen (Inspect) in code** — plan written:
      [awwditing-implementation-plan.md](awwditing-implementation-plan.md). Six phases, and
      the spine is a new pure `inspect/inspectShape.js` modelled on `notes/panelRow.js`, so
      the section-visibility rule ([D52](design-principles.md)) is testable and the
      Effects condition/content bug cannot recur. 127 value rows to 66 across twelve element
      types, plus eight corrections. **Edit mode is out of scope** — see
      [Q8](open-questions.md). *Done looks like:* the four sections render from
      `inspectShape`, `contrastVerdict` takes the computed grade instead of the bare ratio,
      `inspectShape.test.js` + tests for `contrastChecker` and `strayDetector` (neither has
      one today), `npx vitest run` and `npm run build` pass, and the twelve Figma fixtures
      verified in a browser harness per [D20](design-principles.md). — added 2026-08-03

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

      **⚠️ Cannot be automated on Chrome 150 stable (found 2026-08-03).** Four routes tried,
      all dead: `--load-extension` is silently ignored; adding `--remote-debugging-port`
      makes no difference; `--enable-unsafe-extension-debugging` with the CDP *pipe*
      transport makes no difference; and `Extensions.loadUnpacked` **returns an extension id
      but registers nothing** — the extension never appears in `chrome://extensions-internals`
      and `chrome.runtime` is absent on its own pages. Turning on `extensions.ui.developer_mode`
      in a fresh profile does not change it. **By hand through the Chrome UI still works** —
      only the scripted route is blocked. For an automated pass the browser has to be
      **Chrome for Testing** (`npx @puppeteer/browsers install chrome@stable`), which is a
      separate download and a real task, not a flag.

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

- [ ] **Build the entrances, or rewrite [D40](design-principles.md) to say they are not
      built.** Confirmed in a browser 2026-08-03: **there is no entrance motion anywhere in
      `src/content/`** — no `@keyframes`, no `animation`. The changes popover, the comment
      composer and both dialogs appear instantly and fully formed. D40 specifies a
      **three-beat entrance on one easing curve with no overshoot** for the changes-panel
      empty state, and it reads like a description of the product rather than of the Figma
      file. The sibling surface already has the recipe — `.awd-empty` in
      `src/sidebar/styles.css` is 260ms `cubic-bezier(0.23, 1, 0.32, 1)`, fade + 6px rise,
      reduced-motion guarded. *Done looks like:* either the three beats exist and are
      reduced-motion guarded, or D40 gains a line saying they are designed and unbuilt.
      Values are now written down in the Motion section of
      [../DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md). — added 2026-08-03

- [ ] **A copy pass against the warm register ([D59](design-principles.md)).** The voice was
      only decided on 2026-08-03, so nothing shipped has been written to it. Seen rendering
      in a browser the same day, the changes-panel empty state reads *"Nothing here yet.
      Comment on the page, or paste a review someone sent you."* — that is the **dry**
      register, not the warm one. **Warm is not cute** (D59), and the reject on sad or cute
      empty states ([D16](design-principles.md)) still stands. *Done looks like:* the empty
      states, the two dialogs and the tooltips read as one voice, and a specimen of each is
      on its Figma page. — added 2026-08-03

- [ ] **Decide whether rendered screenshots belong in the repo.** Every design fact here is
      words about pictures; Figma holds the pictures and cannot be diffed or read from the
      command line. The 2026-08-03 harness pass produced the first real renders of the
      toolbar, the empty state and the confirm dialog, and they currently live nowhere.
      *Done looks like:* either a `docs/screenshots/` convention with a note on when it is
      refreshed, or a `D` entry saying the Figma file is the only visual record and why.
      — added 2026-08-03

## Done

- [x] **Audit the awwditing panel, and design the result** — the surface that appears when an
      element is selected, never previously reviewed. Twelve element types rendered through
      the real components at 320px; eight bugs found by drawing rather than reading. Purpose
      and rules written down as [D51–D56](design-principles.md), findings in
      [audit-awwditing-panel.md](audit-awwditing-panel.md). The panel's job was established
      first, which killed three findings before they were written — and one ruling was
      reversed the same day, which is what turned a list of additions into a subtraction pass.
      — added 2026-08-03, done 2026-08-03
- [x] **Build the awwditing panel in Figma** (`z3wqLduaMvdMsaTZMu9A7J`, page `Awwditing
      Panel` `135:77`) — 14 components, 9 variants across 3 sets, 11 edge-case specimens,
      every component described. Foundations extended, not re-founded: Primitives 38→41,
      Chrome 41→46, Number 37→38, text styles 9→12. **Contested — see Q8 before building
      from it.** — added 2026-08-03, done 2026-08-03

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

- [ ] **Decide whether a dense field should mark its change more loudly.** [D67](design-principles.md)
      drops the struck original on a split side and a two-up field, because at 73–90px it
      ellipsises to `1.` and reads as a broken number. Today the section dot plus a hover
      carries it. *Done looks like:* either that stands, or a marker small enough to fit —
      and if the latter, `Awwditing/Field` gains it behind `Modified` at `Data/13`.
      — added 2026-08-03, found by building the Edit screen

- [ ] **Inspect says "Color", Edit says "Colour".** Found the hour the specimen page existed,
      which is the whole argument for it — the two headers were never on screen together
      before. `SectionHeader`'s own comment says a section is named identically in both modes.
      The Figma calls it Colour. *Done looks like:* one spelling, in `inspectShape.js`,
      `editShape.js` and both Figma pages. — added 2026-08-04

- [x] **Imported edits reach the page** — **done 2026-08-04** ([D69](design-principles.md)).
      A pasted review used to land its comments as pins and its edits as a line of text, so
      the receiver could read a proposal and never see it. `notes/importedEdits.js` (pure,
      12 tests) turns records into a plan; `content/applyImported.js` writes it, resolving
      every element before touching any of them. Unanchorable edits are counted and named in
      a pill — *"7 changes applied to 4 elements · 2 changes could not be placed"* — never
      guessed at. `injectGoogleFont` is deliberately not on this path. Verified in a
      throwaway harness against real DOM, including the refusal to write `textContent` over
      an element with children. — added 2026-08-04
