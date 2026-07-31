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

## Q3 — Should jsdom be added as a devDependency?

**Damage: medium.** `locateElement`'s strict mode is the single most load-bearing untested
function in the repo — the whole anchoring guarantee ([D1](design-principles.md)) rests on
it, and it is verified only by hand.

Adding jsdom would cover it. Declined mid-feature as scope creep, not on the merits.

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
