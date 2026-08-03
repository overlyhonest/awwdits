# Chrome Web Store — listing copy (Awwdits v1.3.0)

Everything the Developer Dashboard asks for, ready to paste. This is an **update** to a
live listing, not a first submission — the tabs are already filled in, so only what
changed below needs touching.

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
Awwdits turns "the padding is off here" into something a developer — or a coding agent — can act on directly.

Open it on any live web page from your browser's extensions menu. Hold Cmd/Ctrl and click an element to inspect it, add Shift to leave a comment, or tweak its CSS and watch every change tracked as a before/after pair. Hold X and click two elements to measure the gap between them, the way Chrome's inspector does.

Then hand it off. Copy your review as structured text and paste it into a ticket, a pull request, or an LLM. Each note leads with what's needed to FIND the element — its React component and source file (Button → button.tsx:8), a text snippet, and a stable hook (data-testid / id / aria-label). Each edit RESOLVES to source: a token-backed value follows its var() chain down to the exact file and line you'd edit, instead of a leaf pixel that appears nowhere in the code.

New: hand a review to another person, not just to a ticket.

The text you copy now carries a compact machine-readable copy of the same notes on its last line. Send the whole message anywhere — Slack, a ticket, email — and whoever receives it opens Awwdits on that page, hits Import comments, and gets the same pins, the same threads, and the same proposed CSS edits. They reply in the thread and send it back. It works across machines and across origins, so a review taken on staging imports onto localhost, and pasting the same review twice does nothing.

Nothing leaves your machine to make that work. The review travels in your own clipboard.

Comments are threads. An element holds a conversation rather than a single field, and messages that arrived from someone else's review are marked, so your notes stay distinguishable from theirs without needing names. A note whose element has since been deleted or rebuilt is not a dead end either: it says what it was about — button · "Create new app" — and you can still read it, reply to it, or point Awwdits at where the thing actually went.

The panel has been rebuilt around what you can act on. It used to show every property it could find; that is what DevTools already does better, and the rows you came for got lost among them. It now shows the ones worth reading — no row for a value that is plain on the page, none for a default like none, auto or 0px. Editing is the same panel rather than a separate one: anything with four sides (padding, margin, corner radius) is one control instead of four fields, and any number can be dragged as well as typed.

Reviewing something narrow works too. On a window too small to hold the panel beside the page, the panel stands down instead of covering what you are looking at — and says so. Hovering, measuring and commenting keep working, so a mobile layout can still be reviewed; widen the window and the panel comes back on whatever you had selected.

Inspect any visual as well — an <img>, a CSS background, an inline <svg>, a <canvas>, or a <video>. The panel shows a preview plus dimensions, and for hosted assets, its file size and a one-click download.

Everything degrades gracefully: no design tokens, no framework, or plain HTML falls back to the class selector and a plain before/after.

Private by design: your comments and edits are saved locally in your browser, keyed by page URL, and never leave your device. No accounts, no analytics, no servers.

Shortcuts
- Cmd/Ctrl + click — inspect
- Cmd/Ctrl + Shift + click — comment
- Hold X — measure
- Escape — deselect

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
