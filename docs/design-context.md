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

## Taste

What *good* looks like here, as opposed to what is correct. The rulings that came out of
this are [D57–D62](design-principles.md); this is the standing frame behind them.

**The reference is Teenage Engineering — specifically its wit.** Not its palette, not its
industrial grid: the part where the surfaces are straight-faced and the character arrives
somewhere you did not expect, without being announced. Character lives in the corners
([D57](design-principles.md)), carried by the drawing, the naming and the timing
([D58](design-principles.md)).

**Reject on sight** — recoiled from before any reasoning about it:

- **Unearned house style.** Uppercase letterspaced micro-labels, decorative eyebrows, a
  convention nobody asked for. Already ruled on once ([D41](design-principles.md)).
- **Bouncy motion.** Springs, overshoot, staggered cascades — movement that draws attention
  to itself instead of explaining a change ([D60](design-principles.md)).
- **Sad or cute empty states.** Frowning documents, mascots, anything that emotes at you
  ([D16](design-principles.md)). Distinct from warmth, which is wanted
  ([D59](design-principles.md)).
- **Muddy hierarchy.** Three greys where two would do; nothing clearly the thing you came
  to read. The system already answers this — there is no third text level, by arithmetic.
- **Unclear IA, overcomplication, cognitive overload.** *Volunteered, unprompted, and the
  through-line of the whole audit.* It is the same instinct as
  [D51](design-principles.md) — legibility beats completeness — and the reason the first
  move on a heavy surface is to cut rows ([D61](design-principles.md)).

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

## Surfaces

The jobs above are split across five floating surfaces ([D34](design-principles.md)).
*Which* surface owns a job is the thing most easily got wrong — the jobs were written down
long before this was.

| Surface | Owns |
| --- | --- |
| Pins + composer | Reading a note in place, answering it. **The detail view.** |
| Edit panel | Changing a value; capturing before/after |
| Changes popover ("Edits") | The home for comments — index, outbox, lost-and-found |

**The changes popover is the index. The page is the detail.**

**The core job is two things: house every comment, and get you to one.** A pin can be
off-screen, behind an overlay, or inside a scrolled container — the list is how you find it
and travel to it. For the reviewer that means reaching a note that is hard to see. For the
receiver it is the route through the whole review: see what is there, then visit each one.

**A row is a target you choose, so it has to be recognisable.** The handle is the note
itself — people remember what they wrote, not which element it hung on — then its number,
which matches the pin ([D9](design-principles.md)). Naming the element does not help: the
receiver has not seen this page before and does not know its copy or its components.

Two more jobs land here because nowhere else can hold them:

- **The outbox.** Copy lives here and nowhere else so that you have to look at the list
  before sending — verification as a feature ([D27](design-principles.md)). Deleting
  something you don't want to send is part of this, but incidental; it is not why the
  screen exists.
- **The lost-and-found.** The only surface that can show a note whose element is missing;
  without a pin they would be invisible. Which is why this is also the only place that
  describes a note in human terms ([D5–D7](design-principles.md)) — there, the description
  is all that is left.

**What it is not:** where you read a full thread or answer it. That happens at the pin
([D8](design-principles.md)).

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

- Multi-user accounts, or names on comments. Provenance is "yours" vs "theirs" and nothing
  more — a side, never a person.
  *2026-07-31: this used to specify a magenta rail as the mechanism. Dropped — in review,
  the rail did not read as provenance to anyone, including its author. The rule is the
  distinction, not the mark that carries it.*
- Light mode.
- Anything that requires a server.
- Mobile / narrow-viewport review — the panels sit inside the viewport being reviewed.
  Known broken, see [BACKLOG.md](BACKLOG.md).
