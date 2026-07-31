# CLAUDE.md

## What this is

Awwdits — a Chrome extension (Manifest V3) for reviewing live web pages. Comment on
elements, tweak their CSS, and hand the result to a developer or an LLM as structured
text. Open source, not yet on the Chrome Web Store.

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
  import from `overlayTokens.js`; `overlayTokens.test.js` scans the directory and fails
  the build on a hand-written hex or font-family string.
- **`COLORS.muted` and `COLORS.weak` are for icons only** (3.15:1 / 3.28:1). Any text
  under ~14px uses `COLORS.label` or `COLORS.fg`.
- **Content-script files stay logic-free.** Vitest runs in `node` with no jsdom, so
  anything DOM-touching cannot be unit-tested. Every decision a content-script file makes
  should be a call into a tested pure function.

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
- To verify a page-context overlay visually: `npx vite --port 5199`, then a throwaway
  harness page that imports the real module with `window.chrome` stubbed for
  `runtime.getURL`. Delete the harness afterwards.
- Match the surrounding comment density. This codebase explains *why*, not *what*.

**Mandatory skills:**

- `interface-craft` — for any visual or motion work.
- `design-context` — before design work that isn't fully specified.

## What we are doing right now

**Portable reviews** — the copied text carries a compressed `AWWDITS/2:` payload that
another awwdits can import. Comments are threads; edits are proposals. Shipped into the
working tree, unreleased.

**Uncommitted:** as of 2026-07-31 the entire portable-review feature is in the working
tree with nothing committed. See [docs/tasks.md](docs/tasks.md).

## Reference

| Where | What |
| --- | --- |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Tokens, surfaces, type, icons. Source of truth is `src/sidebar/tokens.css`. Kept at root — it is public-facing for an open-source repo. |
| [docs/design-context.md](docs/design-context.md) | Product, personas, jobs, constraints |
| [docs/design-principles.md](docs/design-principles.md) | Numbered decisions with rationale |
| [docs/open-questions.md](docs/open-questions.md) | Unresolved, ranked by damage |
| [docs/tasks.md](docs/tasks.md) | Now / Next / Done |
| [docs/session-log.md](docs/session-log.md) | Timestamped trail |
| [docs/BACKLOG.md](docs/BACKLOG.md) | Researched-but-unscheduled problems, long form |
| [docs/superpowers/](docs/superpowers/) | Historical plans + specs, 2026-07-16 → 07-19 |
| `.superpowers/sdd/` | Agent leftovers (gitignored). Not context. |

Key modules:

| File | Owns |
| --- | --- |
| `src/utils/helpers/domPath.js` | The anchoring rule — `resolveAnchor` is the single primitive |
| `src/sidebar/notes/recordOps.js` | Pure ops on the note list; `mergeReview` is the import |
| `src/sidebar/notes/reviewPayload.js` | The `AWWDITS/2:` wire format |
| `src/content/changesPopover.js` | The changes list, sections, unplaced notes |
| `src/content/comment-overlay.js` | Pins and the thread composer |
| `src/content/tooltip.js` | The one tooltip system — no native `title=` anywhere |

## Session close

On `/save-context`, follow the `design-context` skill's `references/session-close.md`.
Never write session notes into `CHANGELOG.md` — that file is for releases and users.
