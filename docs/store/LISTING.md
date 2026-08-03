# Chrome Web Store — listing copy (Awwdits v1.3.0)

Everything the Developer Dashboard asks for, ready to paste. This is an **update** to a
live listing, not a first submission — the tabs are already filled in, so only what
changed below needs touching.

**On the shape of the description.** It is short sections and one-line bullets rather than
paragraphs, because a store page is scanned, not read. The structure is borrowed from
CSS Peeper, which Jaseem pointed at as the standard for legibility — **the structure only.**
Its hype is not: no *supercharge your workflow*, no *join 500,000+*, no *👉 Get it Free!*
That is the unearned house style [D-reject](../design-principles.md) exists to catch, and it
would be the first thing anyone reads. Headers stay sentence case (D41).

**What changed in this revision**

- The **"open it with Alt+Shift+A" instruction is gone.** A keyboard shortcut is not a
  reliable way in: browsers do not always bind one, and a command added after install is
  registered with no keys at all. Arc has no extension icon in a toolbar either. The copy
  now points at the extensions menu, which exists everywhere ([D70](../design-principles.md)).
  The *gesture* shortcuts stay — those are real and they work.
- New in 1.3.0: handing a review to someone else, comment threads, the rebuilt panel, and
  the panel standing down on a narrow window.

---

## 1. Package

- **File:** `awwdits-v1.3.0.zip` (repo root, and attached to the GitHub release)
- Manifest V3, version `1.3.0`. No remote code; all JS is bundled and readable, not
  obfuscated — which is what reviewers want.
- **Permissions are unchanged** from the live version (`activeTab`, `scripting`,
  `storage`, host `<all_urls>`), so existing users are **not** prompted to re-approve.

---

## 2. Store listing tab

**Item name**
```
Awwdits — Design Review
```

**Summary** (short description, ≤132 chars — this is 117)
```
Review any live page: comment on elements, tweak the CSS, and hand the whole review to a developer or an LLM as text.
```

**Category:** `Developer Tools`

**Language:** `English`

**Detailed description**
```
"The padding is off here" is not actionable. Awwdits turns a review into something a developer — or a coding agent — can act on directly.

Open it from your browser's extensions menu on any live page. Point at what's wrong, say what's wrong, and copy the whole thing as text someone can use.

What you can do

• Inspect — Cmd/Ctrl-click any element for the properties worth reading. Not every property it has; the ones you came for.
• Comment — pin a note to an element. It stays with that element, not with a screenshot.
• Edit — change the CSS live. Every change is kept as a before and after.
• Measure — hold X and click two elements for the gap between them.
• Copy — the whole review as structured text, ready for a ticket, a pull request, or an LLM.

What a note carries

• Where the element is. Its React component and source file (Button → button.tsx:8), a text snippet, and a stable hook like data-testid, id or aria-label.
• What an edit means in code. A token-backed value follows its var() chain down to the exact file and line you'd edit, instead of a pixel value that appears nowhere in the source.
• Nothing invented. When awwdits can't identify something confidently, it says so rather than guessing — a note pinned confidently to the wrong element is worse than one that visibly didn't land.

Hand it to a person, not just to a ticket

• The text you copy carries the review inside it. Send it in Slack, in email, in a ticket — anywhere text goes.
• Whoever receives it opens awwdits on that page, hits Import comments, and gets the same pins, the same threads, the same proposed CSS edits.
• They reply in the thread and send it back.
• It works across machines and across origins, so a review taken on staging imports onto localhost. Pasting the same review twice does nothing.
• Nothing leaves your machine to make this work. The review travels in your own clipboard.

Comments are conversations

• An element holds a thread, not a single field.
• Messages that arrived from someone else's review are marked, so your notes stay distinguishable from theirs without needing names.
• A note whose element has been deleted or rebuilt still says what it was about — button · "Create new app" — and you can reply to it, or point awwdits at where the thing actually went.

Reviewing a narrow layout

• On a window too small to hold the panel beside the page, the panel stands down instead of covering what you're looking at — and tells you why.
• Hovering, measuring and commenting keep working.
• Widen the window and the panel comes back on whatever you had selected.

Images, icons and video

• Inspect an <img>, a CSS background, an inline <svg>, a <canvas> or a <video>.
• Preview, dimensions, and for hosted assets the file size and a one-click download.

Private by design

• Comments and edits are saved locally in your browser, keyed by page URL.
• Nothing is transmitted. No accounts, no analytics, no servers.

Shortcuts

• Cmd/Ctrl + click — inspect
• Cmd/Ctrl + Shift + click — comment
• Hold X — measure
• Escape — deselect

No design tokens, no framework, or plain HTML? Everything falls back to the class selector and a plain before/after.

Open source (GPL v3): https://github.com/overlyhonest/awwdits
```

**Screenshots** (upload in this order — first is the tile hero, all 1280×800):
- `docs/store/screenshots/01-inspect.png`
- `docs/store/screenshots/02-comment.png`
- `docs/store/screenshots/03-edit.png`
- `docs/store/screenshots/04-handoff.png`

⚠️ **These predate 1.3.0.** The panel in `01-inspect.png` and `03-edit.png` is the old
one — 127 rows, and Edit as a separate layout. They are not wrong enough to block a
submission, but they no longer show the product. Reshoot when convenient.

**Store icon:** 128×128 — `public/icons/icon-128.png` (also inside the zip).

**Promo tiles (optional):** small 440×280, marquee 1400×560. Still none.

---

## 3. Privacy tab

Unchanged from the live listing except the one justification that named a shortcut.

**Single purpose**
```
Awwdits is a design-review tool. It lets you inspect, annotate, and edit elements on any web page you choose, then export that review as structured text for a developer or an LLM. It performs this one function and nothing else.
```

**Permission justifications**

| Permission | Justification to paste |
|---|---|
| `activeTab` | Injects the review interface into the specific tab the user opens Awwdits on. No background access to other tabs. |
| `scripting` | Injects the content script and review overlay into the active tab when the user opens Awwdits. |
| `storage` | Saves the user's comments, CSS edits, and toolbar position locally (chrome.storage.local), keyed by page URL, so a review survives a reload. This data never leaves the device. |
| Host permission `<all_urls>` | Awwdits is a general-purpose review tool that must work on whatever page the user chooses to review; it does not target specific sites and runs its overlay only when the user activates it. It is also used to fetch an inspected image/asset's bytes from the page's own origin to show file size and enable one-click download. |

**Remote code:** **"No, I am not using remote code."**

**Data collection disclosure:** unchanged — review data is stored locally only and nothing
is transmitted, so no categories apply. Leave them unchecked.

**Privacy policy URL**
```
https://github.com/overlyhonest/awwdits/blob/main/PRIVACY.md
```

---

## 4. Submitting an update

1. Bump the version, `npm run build`, re-zip from `dist/`.
2. Developer Dashboard → Awwdits → **Package** → upload the new zip.
3. Paste the summary and detailed description above into **Store listing**.
4. **Submit for review.** Hours to a few business days.

Users update automatically once approved. **A new permission would change that** — Chrome
disables the extension for existing users until they re-approve it — which is why adding
one is a decision, not a detail.
