# Changelog

All notable changes to Awwdits are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.3.0] — 2026-08-04

### Added
- **Hand a review to someone else.** The text you copy now carries a compact, machine-readable copy of the same notes on its last line. Send the whole message anywhere — Slack, a ticket, email — and whoever receives it opens awwdits on that page, hits **Import comments** in the changes popover, and imports it: same pins, same threads, same proposed style edits. They reply in the thread and send it back. It works across machines and across origins (a review taken on staging imports onto `localhost`), pasting the same review twice is a no-op, and nothing leaves your machine to make it work — the review travels in your own clipboard. No new browser permission.
- **Comments are threads.** An element holds a conversation rather than one field: click its pin to see every message and every style edit made to it, in order, with a reply box underneath. Messages that arrived from someone else's review carry a magenta rail, so your notes stay distinguishable from theirs without needing names. Existing comments migrate silently into single-message threads.
- **Imported edits are a proposal, not an action.** A pasted review lists the other person's style edits in the thread and the changes popover; it never touches the live page.
- **Imported notes that can't be placed say so.** A DOM path from another machine can match the wrong element on yours — worse than matching nothing. Imported pins are anchored strictly and verified against the text that was annotated; one that can't be placed with confidence shows as "not on this page" in the changes popover instead of pinning itself somewhere plausible but wrong.
- **A note whose element is gone is no longer a dead end.** By the time a review reaches a developer, the thing it was about may have been deleted or rebuilt. Those notes now gather under **Not on this page** in the changes popover, and each one says what it was about — `button · "Create new app"`, `was <AppCard> · AppCard.jsx:42` — instead of a raw DOM path that describes a page nobody has any more. You can read the whole thread, **reply to it** so the answer travels back with your Copy, or click **Point at element** and show awwdits where the thing actually went. Notes re-place themselves the moment their element returns, so nothing needs undoing after a reload. Your own notes join the same group when the page moves on under them.
- **The machine-readable line at the end of a copied review is now compressed.** It sat under text you actually want people to read, and it grew with every note. A real two-note review went from 900 characters to 496; fifty notes now take under 900 instead of roughly 22,500, because a long review repeats itself and repetition is what compresses. The readable part above it is untouched.
- **A style edit can be deleted from the thread it appears in.** Edits already showed up in an element's thread alongside the comments, in the order they happened — but only comments had a delete on them, so the one place you were reading about a change was the one place you couldn't undo it.
- **Tooltips are the same everywhere.** The toolbar had proper designed tooltips; every other surface fell back to the browser's own — a slow, yellow, unstyleable box that appeared at the cursor and looked like a bug inside dark chrome. All of them now match, and the ones with a caveat to give ("Importing the same review again will bring it back") get a second, quieter line for it instead of running two sentences together.
- **Copy and Import are named for what they do, and only appear when they can do it.** "Paste" is now **Import comments**. Copy hides itself when there is nothing to copy, the way the clear button already did. Import sits in the header once you have notes, and becomes a full-size button in the empty state — one action, one place, never both at once.
- **The empty changes list no longer looks like an error.** It led with a frowning document icon, the largest thing in the panel, for what is simply the normal first-run state. It now shows the two glyphs it actually names — the same pencil and speech-bubble chips your notes will appear with.
- **A note keeps its number when it can't be placed.** Pin numbers used to be an accident of render order, so one note going missing silently renumbered every pin after it. Numbers are now fixed, and the gap on the page is explained by the same number appearing on the note's row in the popover.

- **The panel that opens on an element has been rebuilt.** It used to show everything it could find — 127 rows across the element types it handles. That is what DevTools already does better, and every row spent on it made the rows you actually came for harder to find. It now shows 66, chosen rather than collected: no row for a value you can see on the page, none for a default like `none`, `auto` or `0px`, and none repeating something stated elsewhere in the panel.
- **Editing is the same panel, not a different one.** Inspect and Edit are two modes of one surface rather than two layouts that drifted apart. Anything with four sides — padding, margin, corner radius — is one control instead of four fields, any number can be changed by dragging across it as well as typing, and the contrast row reports what it measures without telling you what to do about it.
- **The changes list has been redesigned.** It is the index of your review, the thing you copy from, and where notes go when their element can no longer be found — so it now looks like one surface with those three jobs instead of a list that grew.
- **Confirmations are part of awwdits now.** Clearing a review used to raise the browser's own grey dialog box, which appears at the top of the screen, cannot be styled, and looks like the page is warning you rather than the extension. Those are now awwdits' own cards.
- **On a narrow window, the panel stands down instead of covering the page.** Below roughly 860px a 300px panel takes most of the screen it is meant to sit beside — on a phone width it covers 83% of it. It no longer opens there, and says so once rather than leaving a click with no result. **Hovering, measuring and commenting all keep working**, so a narrow layout can still be reviewed; widen the window and the panel comes back on whatever you had selected.

### Fixed
- **A second comment on an element no longer replaces the first.** `Cmd`/`Ctrl`+`Shift`-clicking an already-commented element opened a blank composer, so saving overwrote the existing comment with no warning. It now continues the thread.
- **Closing the comment composer no longer sends what you typed.** Clicking away used to save — harmless for a private note, but in a thread it posts a half-written message someone else reads. Click-away and `Escape` now close without sending, and keep the draft for when you reopen.
- **Clicking a note in the changes popover no longer jumps to the wrong element.** The row used to re-find its element loosely — no strict matching, no check against the text that was annotated — so a note marked "not on this page" could still scroll to and select something that merely looked similar. The row now uses exactly the rule that decided whether the note could be placed at all, so the two can't disagree.

## [1.2.1] — 2026-07-20

### Fixed
- **Typed values in the editor now apply.** Typing a number into a corner radius, padding, margin, or gap field sent the bare number to the page — `border-top-left-radius: 12` is invalid CSS and was dropped silently, so the edit looked like it did nothing. Only the steppers worked, because they re-appended the unit. Typed values are now given a unit, and **Enter** commits an edit (previously only clicking away did).
- **Stepping line height no longer appends `px`.** A unitless line height is a ratio, so `1.5` stepped to `1.6px` and changed meaning. The stepper now keeps the field's own unit convention.
- **Gap is offered on every flex and grid container.** The control was keyed off the current gap value, so a container with no gap yet — exactly when you want to add one — showed nothing. Now keyed off `display`, in both the inspect and edit panels.

### Added
- **Blocked-edit detection for width and height.** An inline `!important` edit always wins the cascade, so it shows up in DevTools — but `min-height`/`max-height` clamp the used value afterwards and the element never moves. A height edit on a constrained element therefore looked broken with no explanation anywhere. The editor now detects that the element did not actually resize, names the constraint responsible (`min-height: 56px holds it at 56px`), and offers to override it. It reports only a constraint it can identify, so an element stalled by something else is never blamed on the wrong property.
- **Linked corner radii.** A link toggle on the corner row ties all four corners together: typing in one mirrors to the rest and commits as a single `border-radius`, so the change log gets one entry instead of four. An element that already has mismatched corners opens unlinked, so entering edit mode can't flatten a deliberate asymmetry.

## [1.2.0] — 2026-07-19

### Added
- **Contrast in the inspect card.** Hovering or inspecting a text element now shows its WCAG contrast ratio and grade as a color-coded pill — green for pass (AA/AAA), amber for marginal, red for fail. Computed against the effective background, using the element's real large-text threshold.

### Fixed
- **Text properties no longer appear on containers.** Font, line height, color, and contrast (overlay card), plus the Typography and Contrast sections (side panel), are shown only for elements that render their own text — not for containers that merely wrap text-bearing children. Mixed content like `<p>Hello <a>link</a> world</p>` still counts as text.

## [1.1.2] — 2026-07-18

### Changed
- Comment pin tail moved to the bottom-right corner (was bottom-left).

## [1.1.1] — 2026-07-18

### Fixed
- **Stable annotation numbering.** Notes are numbered in creation order, so the first note added is always `[1]`. Previously the list was recency-sorted, so a newly added comment jumped to `[1]` and renumbered the rest.

### Changed
- Em-dash-free export preamble, matching the repo's doc style.
- README updated to the current export format (locators, resolved chains, scope, previews).

## [1.1.0] — 2026-07-18

Theme: make a design-review handoff something a developer or a coding agent can act on directly — locate the exact element and, for edits, resolve the change back to the token and file you'd edit.

### Added
- **Edits resolve to source.** A token-backed change (e.g. `border-radius`) exports its `var()` chain down to the file and line — `var(--radius-md) → theme.css:109` on a Vite dev server — including the shorthand→longhand case the CSSOM can't expand.
- **Component locators.** Every note leads with the strongest available handle for finding the element: the React component name + source (`Button → button.tsx:8`), a text snippet, and a stable DOM hook (`data-testid` / `id` / `aria-label` / `data-slot`). Framework-agnostic, degrades gracefully.
- **Scope toggle.** Mark any note **this element** or **all similar** so whoever applies it knows the intended reach.
- **Explanatory export preamble.** The export opens with what it is, the page/theme it came from, and how to read each block.
- **Page-aware theme** in the export header, detected from the real theme carrier.
- **Image-focused inspector view.** Inspecting an image hides the box model and shows the visual + effects.
- **Previews for every visual** — `<img>`, CSS backgrounds, inline `<svg>` (currentColor resolved), `<canvas>`, and `<video>` posters, rendered on a checkerboard so transparency reads.

### Changed
- Comments locate but don't resolve — they carry layout + locators; interpreting the CSS is left to the reader.

## [1.0.1] — 2026-07-17

### Fixed
- **Brand fonts silently fell back to Arial on strict-CSP sites** (GitHub, GitLab, Linear, most admin/banking apps). The three faces are now vendored into the extension (latin subsets, ~66 KB) and loaded from `chrome-extension://` URLs, which also removes a third-party request to `fonts.googleapis.com` from every reviewed page. Both families ship under SIL OFL 1.1 (`fonts/OFL.txt`).
- Non-numeric dimensions (e.g. `width: auto`) rendered the literal string "NaN" in the panel instead of an em-dash.

## [1.0.0] — 2026-07-17

First release. Review any live page:
- **Inspect** — ⌘/Ctrl-click any element for its computed styles, contrast, and box model.
- **Comment** — ⌘/Ctrl+Shift+click to pin a comment to an element.
- **Measure** — hold **X** and click two elements for the gap between them.
- **Edit** — change CSS live; every change is tracked.
- **Changes** — export the whole review as structured text a developer or an LLM can act on.

[1.3.0]: https://github.com/overlyhonest/awwdits/releases/tag/v1.3.0
[1.2.1]: https://github.com/overlyhonest/awwdits/releases/tag/v1.2.1
[1.2.0]: https://github.com/overlyhonest/awwdits/releases/tag/v1.2.0
[1.1.2]: https://github.com/overlyhonest/awwdits/releases/tag/v1.1.2
[1.1.1]: https://github.com/overlyhonest/awwdits/releases/tag/v1.1.1
[1.1.0]: https://github.com/overlyhonest/awwdits/releases/tag/v1.1.0
[1.0.1]: https://github.com/overlyhonest/awwdits/releases/tag/v1.0.1
[1.0.0]: https://github.com/overlyhonest/awwdits/releases/tag/v1.0.0
