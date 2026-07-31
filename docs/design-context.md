# Design context

Why awwdits exists and who it is for. Not decisions — those live in
[design-principles.md](design-principles.md).

## Product

A Chrome extension for reviewing live web pages. You open it on any page, comment on
elements, tweak their CSS, and copy the result out as structured text a developer or an
LLM can act on.

The wedge is **specificity**. Generic feedback ("the padding is off here") costs the
receiver a hunt. Awwdits attaches every note to a real element and carries what's needed
to find it again: the CSS selector, a positional DOM path, the text it contained, its
`data-testid`, and — on React dev builds — the component name and source file and line.

Dark-only, monochrome, single-surface. See [../DESIGN_SYSTEM.md](../DESIGN_SYSTEM.md).

## Personas

**The reviewer** — a designer looking at a page someone else built. Working in a browser,
not in Figma, because the thing being reviewed is real and rendered. Wants to point at
things fast and hand the result over without writing a document.

**The receiver** — a developer who was sent a review. Did not choose to open awwdits;
a message arrived. Lands on an empty panel with someone else's review in their clipboard.
Their page may already have moved on from the one that was reviewed.

**Tiebreak:** the receiver wins. The reviewer has full context and chose to be here.
The receiver has neither.

## Jobs to be done

- When I spot something wrong on a live page, I want to attach a note to the exact
  element, so the developer doesn't have to guess which one I meant.
- When I want to show a change rather than describe it, I want to edit the CSS and have
  the before/after captured, so the proposal is unambiguous.
- When I'm done reviewing, I want to hand the whole thing over in one message, so I don't
  have to write a summary document.
- When someone sends me a review, I want it to land on my own page as pins I can work
  through, so I don't have to translate prose into locations.
- When a note arrives for something that no longer exists, I want to understand what it
  was about and answer it, so the conversation doesn't dead-end.

## Constraints

- **No network. Ever.** Reviews travel through the user's clipboard. This is a privacy
  guarantee, not an implementation detail — see [../PRIVACY.md](../PRIVACY.md).
- **Permissions are `activeTab`, `scripting`, `storage`.** Adding one costs a Web Store
  re-review. It has already ruled out clipboard-read (hence the paste box) and
  screenshots (hence text-only element descriptions).
- **The receiving DOM is not the sending DOM.** Different machine, different build,
  different data, possibly a different origin. Every anchoring decision assumes this.
- **The readable text is the product.** The machine-readable trailer sits under text a
  human — or an LLM — actually reads, so it has to stay small and unobtrusive.
- **Tests run in `node`, no jsdom.** Pure logic is testable; DOM code is not.
- **The panel is ~300–340px.** Everything is designed for a narrow column.
- **Overlays live in the host page.** They inherit no stylesheet, must survive strict
  CSPs, and must not be styled by the page they sit on.

## Not doing

- Multi-user accounts, or names on comments. Provenance is "yours" vs "theirs" — a
  magenta rail — and nothing more.
- Light mode.
- Anything that requires a server.
- Mobile / narrow-viewport review — the panels sit inside the viewport being reviewed.
  Known broken, see [BACKLOG.md](BACKLOG.md).
