# CLAUDE.md

## What this is

Awwdits — a Chrome extension (Manifest V3) for reviewing live web pages. Comment on
elements, tweak their CSS, and hand the result to a developer or an LLM as structured
text. Open source, and **live on the Chrome Web Store** — `agpiofbnbhecpcecobihjhpdjokjeokj`,
v1.2.1, published 2026-07-22, ~10 users. Every change ships through a store review, and a
new permission makes Chrome disable the extension for those users until they re-approve it.

The product thesis: *"the padding is off here" is not actionable.* Awwdits turns a review
into something a developer or coding agent can act on directly — which element (down to
its React component and source file), what is wrong, and for edits the change resolved to
the token you'd edit.

## The rules

**The governing rule:** a note pinned confidently to the wrong element is worse than a
note that visibly didn't land. When anchoring is uncertain, say so — never guess.

Non-negotiables:

- **Nothing leaves the machine.** No network calls, no telemetry. Reviews travel in the
  user's own clipboard. Permissions are `activeTab`, `scripting`, `storage` — adding one
  costs a Web Store re-review and needs an explicit decision.
- **Imported content is untrusted text.** Render via `textContent`, never `innerHTML`.
- **Page-context overlays own their colour tokens.** Anything under `src/content/` must
  import from `overlayTokens.js`; `overlayTokens.test.js` scans the directory and fails the
  build on a hand-written font family **or any CSS colour function** — hex, `rgb()`,
  `oklch()`, all of them. It also locks every token's rendered sRGB, so a mistyped OKLCH
  digit fails loudly instead of shipping a valid-but-wrong colour ([D21–D23](docs/design-principles.md)).
  `src/sidebar/` is **not** covered — see [Q6](docs/open-questions.md).
- **`COLORS.muted` and `COLORS.weak` are for icons only** (3.15:1 / 3.28:1). Any text
  under ~14px uses `COLORS.label` or `COLORS.fg`. **Exception:** an icon-only control that
  carries a button label's whole meaning is held to a label's contrast too — that is why
  the tool icons use `COLORS.label` ([D25](docs/design-principles.md)).
- **`main` moves only through a reviewed pull request.** Branch as `feat/…` or `fix/…`.
  A GitHub ruleset blocks direct pushes, force-pushes and deletion; `.githooks/pre-push`
  enforces the same locally. Enable it once per clone:
  `git config core.hooksPath .githooks` ([D35](docs/design-principles.md)).
- **Content-script files stay logic-free.** Vitest runs in `node` with no jsdom, so
  anything DOM-touching cannot be unit-tested. Every decision a content-script file makes
  should be a call into a tested pure function.

### What good looks like

Written out here rather than linked, because a rule behind a link is a rule that gets
skipped on a task that looked small. Depth is in
[design-principles.md](docs/design-principles.md); these ten are the ones that bind.

- **Legibility beats completeness.** Completeness is what DevTools already does better, so
  every row spent on it spends this product's only advantage (D51).
- **A row must earn its rent.** No row for a value that is visible on the page or already
  stated elsewhere in the panel. `none`, `auto`, `0px`, `0em` are defaults, not
  information (D52).
- **When a surface feels heavy, cut rows.** Not words, not controls, and not by splitting
  it across two surfaces — those move the weight instead of removing it (D61).
- **Judge against an external standard, or state the facts and stop.** WCAG earns a
  verdict because 4.5:1 is not awwdits' opinion. "This image is too big" is not. The panel
  may say *off the 4px grid*; it may never say *wrong* (D53).
- **Character lives in the corners.** Working surfaces stay severe. Empty states, the mark
  and moments of arrival are where the product is allowed to be someone's (D57).
- **Wit belongs to the drawing, the naming and the timing — never to the copy.** A joke in
  a sentence is read on every open and wears out fastest (D58).
- **The voice is warm; the product is not cute.** Warmth is directed outward at the reader.
  Cuteness asks the reader to feel something about the product (D59).
- **Motion explains what changed, then stops.** No spring, no overshoot, no staggered
  cascade. 100–120ms for state, 260ms for an arrival, one curve (D60).
- **Sentence case, everywhere.** No uppercase letterspaced micro-labels, no decorative
  eyebrows, no house style nobody asked for (D41).
- **An idea earns its place by being good, and there is no test for it.** Deliberately
  unruled — that judgement is Jaseem's, case by case (D62).

*Extend, never re-found* belongs to this list too; it is written out under
**How to work on this** below and is not repeated here.

**Reject on sight** — recoiled from before any reasoning: unearned house style · bouncy
motion · sad or cute empty states · muddy hierarchy · unclear IA · overcomplication ·
cognitive overload.

## Who it is for

Two people, and the handoff between them is the product:

1. **The reviewer** (designer) — annotates a live page, copies the review, sends it.
2. **The receiver** (developer) — pastes it into awwdits on their own machine and acts on
   it, or replies and sends it back.

**Tiebreak:** when their needs conflict, the receiver wins. The reviewer chose to open
awwdits; the receiver had a review handed to them and has less context.

See [docs/design-context.md](docs/design-context.md).

## How to work on this

- Run `npx vitest run` and `npm run build` before calling anything done. Both must pass.
- Pure logic gets unit tests. DOM code gets manual verification — say plainly which is which.
- **The specimen page is where you look at the panel.** `npx vite --port 5199`, then
  `/specimens/`. Twelve element types and the edge cases, each as a real DOM element with
  Inspect and Edit beside it — the shipped components reading it through the real extractor,
  so it cannot drift from the product without breaking. It is checked in and permanent.
  Add a specimen when you add a case; never add a fixture, a mock or a re-typed value —
  even the changed state is derived (`sampleEdits`), because a hand-typed edit list is a
  fixture that keeps looking right after the property it names is gone.
  Each specimen carries a **mode diff** (`modeDiff.js`): what only Inspect shows, what only
  Edit can change, and any section the two spell differently. A difference is not a bug —
  the box model belongs to Inspect and the fields to Edit — but every one of them should be
  a difference somebody chose.
- To verify a **page-context overlay** visually: same server, plus a *throwaway* harness page
  that imports the real module with `window.chrome` stubbed for `runtime.getURL`. Those stay
  throwaway — delete them afterwards. The specimen page is the one exception.
- Match the surrounding comment density. This codebase explains *why*, not *what*.

**Extend, never re-found.** New work joins what is already there — the existing variable
collections, the existing ramp, the existing naming, the existing components. Reuse a token
before adding one; add to a collection before making one; instance a component before
drawing one. This holds in the codebase and in Figma equally.

**If something genuinely cannot extend, stop and say so before doing it.** Name what you
are overriding, why the existing thing does not fit, and what it costs. An override is a
decision for Jaseem to make, not a detail to absorb quietly — a silently-forked system is
the exact failure this rule exists to prevent. Approved overrides get written down
(`design-principles.md`, or a named exception in the file that states the rule).

**A design is not done until the edge cases are drawn.** The happy path is the easy half.
Before calling any surface finished, draw what happens when there is *one* of something and
when there are *many*; when text is long enough to wrap, truncate or overflow; when a number
reaches two digits; when a group is empty; when the data is degraded and the good fields are
missing. Enumerate them explicitly rather than assuming the layout copes — the layout usually
does not, and the bug is invisible until it is drawn. Keep them as real specimens on an
**Edge Cases** page, not as prose in a component description.

**Mandatory skills:**

- `interface-craft` — for any visual or motion work.
- `design-context` — before design work that isn't fully specified.

## What we are doing right now

**Portable reviews** — the copied text carries a compressed `AWWDITS/2:` payload that
another awwdits can import. Comments are threads; edits are proposals. Merged to `main`
as of 2026-07-31 (PR #1), unreleased.

**The toolbar audit** landed in the same PR: engaged state, keyboard focus, the "Edits"
chip, and colour moved to OKLCH. See [D21–D34](docs/design-principles.md).

**The changes panel** — reviewed 2026-07-31, purpose written down as index + outbox +
lost-and-found ([D36–D47](docs/design-principles.md), and the Surfaces section of
[docs/design-context.md](docs/design-context.md)). Designed in Figma, then built: **all six phases
are in code as of 2026-08-01** — tokens, the row, the panel, the header, the empty state,
focus, and both dialogs. `src/content/changesPopover.js` is now the intended design, not the
old one, and [docs/panel-implementation-plan.md](docs/panel-implementation-plan.md) is
closed. Unreleased, and **still never loaded into Chrome.**

**The awwditing panel** — `src/sidebar/`, the surface that appears when an element is
selected. Audited 2026-08-03, the first review it has ever had. Its job was written down
first, and the ruling that came out of it reversed an earlier one the same day:
**legibility beats completeness** ([D51](docs/design-principles.md)) — completeness is what
DevTools already does better, so every row spent on it spends the panel's only advantage.
The result is a subtraction: **127 value rows to 66** across twelve element types, plus
eight bugs that are corrections rather than additions. Designed and built in Figma
(page `Awwditing Panel`); **nothing is in code yet.** Findings in
[docs/audit-awwditing-panel.md](docs/audit-awwditing-panel.md), rules in
[D51–D56](docs/design-principles.md).

**The edit screen** — reworked 2026-08-03 after the audit, and it settled
[Q8](docs/open-questions.md): the rival `Edit Panel` page was deleted and `Awwditing Panel`
is now the single description. **One panel, two modes.** The input model is
[D64–D66](docs/design-principles.md) — one control for anything with four sides, a number is
changed by dragging it, and a value's size says how dense its context is. The contrast row
reports and stops ([D63](docs/design-principles.md)). Designed in Figma with six edge cases,
then built: **all eight phases are in code as of 2026-08-03** and
[docs/edit-screen-implementation-plan.md](docs/edit-screen-implementation-plan.md) is closed.
`EditorPanel.jsx` went from 677 lines and seventeen local components to ~300 and four, over a
tested `editShape.js`. Two decisions came out of building it,
[D67–D68](docs/design-principles.md). The Family row's Google Fonts request is deliberately
untouched — the privacy question under it is still open.

✅ **The unreleased work has now been run.** Loaded unpacked and exercised by Jaseem on
2026-08-04: the toolbar, selection, comments and the panel all behaved. That clears a
warning that had stood since the work began — everything after v1.2.1 (portable reviews,
the toolbar audit, the changes panel, the awwditing panel, the edit screen) had until then
been verified only by unit tests and isolated harnesses.

**It was a hands-on pass, not a systematic one.** `chrome.storage` across a reload,
strict-CSP pages, and the narrow-viewport stand-down are still unexercised as far as this
file knows — confirm before assuming.

**And "it doesn't open" now means something.** There is a working build to diff against,
so treat a failure to open as a regression and find what changed. Assuming it was normal
cost an evening on 2026-08-04.

**Jaseem reviews in Arc, and it must work on every Chromium browser.** Arc has no
extension icon in a toolbar, and a keyboard command added to an already-installed
extension is registered with **no keys bound** — so a new shortcut is never a safe way in.
Prefer entry points that already exist ([D70](docs/design-principles.md)).

## Reference

| Where | What |
| --- | --- |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Tokens, surfaces, type, icons. Source of truth is `src/sidebar/tokens.css`. Kept at root — it is public-facing for an open-source repo. |
| [docs/design-context.md](docs/design-context.md) | Product, personas, jobs, constraints |
| [docs/design-principles.md](docs/design-principles.md) | Numbered decisions with rationale |
| [docs/open-questions.md](docs/open-questions.md) | Unresolved, ranked by damage |
| [docs/tasks.md](docs/tasks.md) | Now / Next / Done — plus the Figma handoff |
| [docs/panel-implementation-plan.md](docs/panel-implementation-plan.md) | The changes panel, design → code. Phased, with the open decisions called out |
| [docs/edit-screen-implementation-plan.md](docs/edit-screen-implementation-plan.md) | The Edit screen, design → code. Eight phases; `editShape.js` first, mirroring `inspectShape.js` |
| [docs/audit-awwditing-panel.md](docs/audit-awwditing-panel.md) | The panel audit — A/B/C findings, the legibility ruling, what is still open |
| [docs/audit-awwditing-panel.md](docs/audit-awwditing-panel.md) | The awwditing panel audit. Findings A–D, the *Legibility* ruling, and what is still open. Partly superseded inline — read the banner |
| [docs/awwditing-implementation-plan.md](docs/awwditing-implementation-plan.md) | The awwditing screen, design → code. Inspect only; Edit is [Q8](docs/open-questions.md) |
| [docs/session-log.md](docs/session-log.md) | Timestamped trail |
| [docs/BACKLOG.md](docs/BACKLOG.md) | Researched-but-unscheduled problems, long form |
| [docs/superpowers/](docs/superpowers/) | Historical plans + specs, 2026-07-16 → 07-19 |
| `.superpowers/sdd/` | Agent leftovers (gitignored). Not context. |

Key modules:

| File | Owns |
| --- | --- |
| `src/utils/helpers/domPath.js` | The anchoring rule — `resolveAnchor` is the single primitive |
| `src/sidebar/notes/recordOps.js` | Pure ops on the note list; `mergeReview` is the import |
| `src/sidebar/notes/panelRow.js` | `rowShape` — what fills a row's gutter (D39) and whether scope is offered (D17) |
| `src/sidebar/notes/reviewPayload.js` | The `AWWDITS/2:` wire format |
| `src/sidebar/inspect/inspectShape.js` | What Inspect is shaped like. The panel renders it and decides nothing (D19, D51, D52) |
| `src/sidebar/edit/editShape.js` | The same for Edit — sections, rows, units, and whether four sides are linked. **D52 does not apply here:** a control at `0px` is how you add a value |
| `src/sidebar/edit/scrubStep.js` | The drag arithmetic (D65). Pure, so the wiring in `Field.jsx` is the only untestable part |
| `src/sidebar/components/Editor/Field.jsx` | One edit control, four kinds. No spacer, truncate never wrap, and only a real select gets a chevron |
| `src/sidebar/components/Editor/Sides.jsx` | One control for padding, margin and radius (D64). Linked writes the shorthand |
| `src/utils/helpers/elementText.js` | `hasOwnText` (D54) and `textChannel` — which DOM property a text edit writes, including when to refuse |
| `src/content/changesPopover.js` | The changes list, sections, unplaced notes. **The only place Copy lives** |
| `src/content/comment-overlay.js` | Pins and the thread composer |
| `src/sidebar/notes/importedEdits.js` | What an imported review asks the page to become — the plan, and the summary of what missed (D69) |
| `src/content/applyImported.js` | Writes that plan. The one path that changes a page on someone else's say-so, so it resolves every element before writing any of them |
| `src/content/tooltip.js` | The one tooltip system — no native `title=` anywhere |
| `src/content/dialog.js` | The one modal card — scrim, head, actions, the three button ranks. No `window.confirm` anywhere (D48, D49) |
| `src/content/overlayTokens.js` | `RAMP` — every colour as an OKLCH triple. The one knob for the engaged state is `chrome/3-engaged` |
| `src/utils/color/oklch.js` | OKLCH → sRGB, contrast. Pure, so the token locks are testable |

Elsewhere:

| Where | What |
| --- | --- |
| Figma `z3wqLduaMvdMsaTZMu9A7J` | The toolbar as real components + variables. `surface/engaged` retunes the engaged state everywhere |
| `.github/workflows/ci.yml` | Tests + build on every push and PR |
| `.githooks/pre-push` | The same checks locally; refuses a push to `main` |

## Session close

On `/save-context`, follow the `design-context` skill's `references/session-close.md`.
Never write session notes into `CHANGELOG.md` — that file is for releases and users.
