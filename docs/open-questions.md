# Open questions

Unresolved. Ranked by damage if shipped wrong.

Long-form investigations live in [BACKLOG.md](BACKLOG.md); this file is the short list.

---

## Q1 — Deleting an imported note doesn't survive the next import

**Damage: high.** "They send v2 of the review" is the normal case, and it resurrects
everything the receiver already triaged. Silent, and it looks like the app forgot.

`mergeReview` builds its `seen` set from *current* state, deliberately — you shouldn't
lose a message just because you once cleared it. The fix is a tombstone store (persisted
dismissed message ids, unioned into `seen`, plus somewhere to see and restore them), and
the storage shape is the real work: it has to survive `migrateRecords`, and a tombstone
that outlives the note it refers to is a slow leak.

Mitigated for now by [D10](design-principles.md) — the tooltip says what happens.
Full write-up in [BACKLOG.md](BACKLOG.md).

## Q2 — Export numbers don't match pin numbers

**Damage: medium.** Someone says "look at note 3" and the other person looks at a
different note. Predates this work — `formatAll` numbers over *all* records including
edit-only ones; pins number only records with a thread.

Fix is to pass the same `numberNotes` map into `formatAll`. Small, but it changes the text
of every export and `exportNotes.test.js` snapshots that prose — needs a deliberate call.

*2026-07-31:* the panel review found the same root on a third surface — the panel drew the
number as 11px grey mono while the page drew a gradient disc, so the two did not read as the
same object at all. Fixed by [D39](design-principles.md). Q2 is still open for the *export*.

## Q3 — Should jsdom be added as a devDependency?

**Damage: medium, and rising.** `locateElement`'s strict mode is the single most
load-bearing untested function in the repo — the whole anchoring guarantee
([D1](design-principles.md)) rests on it, and it is verified only by hand.

Adding jsdom would cover it. Declined mid-feature as scope creep, not on the merits.

*2026-07-31:* the toolbar audit added more untestable DOM — the focus ring, the ARIA
state, the grip's keyboard handler. They were verified by dispatching real events in a
headless browser harness, which worked well (it caught a live bug — see
[D20](design-principles.md)) but is not run by `vitest` and so protects nothing on the next
change. Either jsdom, or that harness becomes a checked-in test.

## Q6 — Should the drift guard cover `src/sidebar/` too?

**Damage: medium.** The page-context overlays are now OKLCH and guarded
([D21–D23](design-principles.md)). `src/sidebar/` is not: `tokens.css` holds 35 hex values,
five components hold more, and `overlayTokens.test.js` only ever scans `src/content/`.

So half the product is systematised and half is not, and nothing stops the unguarded half
drifting — which is precisely the condition the guard was written for in the first place.
The panel reads `tokens.css` as a stylesheet rather than a JS module, so the guard needs a
second shape to cover it.

## Q7 — Travelling to a note dead-ends

**Damage: medium.** Clicking a row scrolls to the element, pulses the pin, and closes the
panel (`content-script.js:250`). The close is defensible — 340px of chrome would cover the
thing you just travelled to. But the popover is destroyed and rebuilt on every open, so the
list's scroll position goes with it.

Working through a review therefore reads: open, click note 5, panel closes, look, reopen,
and you are back at the top hunting for note 6. That obstructs the job the panel exists for
([D36](design-principles.md)).

Two candidates, and this needs a decision rather than a guess:
**(a)** remember the list scroll position and last-visited row across close/open — cheap,
keeps today's behaviour. **(b)** don't close; move the panel clear of the target and put
next/previous on it, so traversal never leaves the list — the better answer to "travel to
each comment", and the larger change.

Raised by the 2026-07-31 panel review.

## Q8 — Two designs exist for the edit screen, and they contradict each other

**Damage: medium, and it compounds.** Two Figma pages now describe the same surface, from
two sessions that ran in parallel on 2026-08-03 without seeing each other.

- **`Edit Panel`** (`109:77`) — documented in the Handoff section of
  [tasks.md](tasks.md) as 8 components, with the calls *corners moved out of Layout*,
  *W and H are ordinary rows, not the centre of the padding cross*, and a box model with
  *corners and W/H removed*.
- **`Awwditing Panel`** (`135:77`) — 14 components, with the padding cross **keeping** the
  four radius corners and the W/H box in the centre, per the user's explicit call that
  radius is a layout property and belongs on the corners of the box.

Those two cannot both be built. The disagreement is real and worth resolving on the merits
rather than by whichever is touched next.

**Complicating it:** the `Edit Panel` page currently holds **one pasted image and no
components** (verified 2026-08-03 15:26). So the tasks.md entry describes intent, a
different file, or work still in flight — but not what is in `z3wqLduaMvdMsaTZMu9A7J`
right now. Confirm which before merging anything.

## Q9 — Is the 12px type floor product-wide, or only the awwditing panel?

**Damage: low, but it decides three surfaces.** [D55](design-principles.md) put a 12px
floor on the awwditing panel and added `Display/Label 12` and `Data/12 Medium` to hold it.

`Data/11`, `Data/11 Medium` and `Body/11` are untouched and still used by the Changes Panel
and the toolbar — so the product now has two floors. Raising it everywhere re-flows shipped
surfaces (the panel row's address line, the tooltip detail, the toolbar chip count) and is a
bigger change than it looks. Leaving it split is the drift the token system exists to
prevent.

*2026-08-03, seen rendering rather than read:* the changes panel's **Import edits** button is
11px JetBrains Mono — `.awd-ghost` is `SIZE.sm` mono, and `.awd-plain` beside it is the same.
So the split is not confined to quiet metadata as the paragraph above implies; it reaches a
**primary button label on the empty state**, which is the first thing a receiver sees. That
makes the question a little sharper than "low damage", though still not urgent.

## Q4 — Is `AWWDITS/2:` allowed to change again before release?

**Damage: low now, high after release.** Nothing has shipped, so the format has been
changed freely twice. Once it ships, [D12a](design-principles.md) (reject unknown
versions) means every change strands reviews in flight.

Worth deciding *before* the first Web Store submission whether the decoder gets a
compatibility path.

## Q5 — Mobile / responsive review

**Damage: low for now** — it is a known no-go rather than a silent failure. The toolbar,
properties panel and edit panel all live inside the viewport being reviewed and cover the
thing you're looking at. Researched, not scheduled. Full write-up in
[BACKLOG.md](BACKLOG.md).
