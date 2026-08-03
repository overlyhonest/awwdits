import { useState, useEffect, useCallback, useRef } from 'react';
import { MESSAGES } from '../utils/constants.js';
import InspectZone from './components/Inspect/InspectZone.jsx';
import { FONT, COLOR } from './components/redesign/tokens.js';
import { IconGripVertical, IconPencil, IconCheck, IconMessage, IconCaretRight, XIcon } from './components/redesign/icons.jsx';
import { upsertEdit, addMessage, editMessage, removeMessage, mergeReview, threadOf, editsOf, clearEdits, removeEmpty, findRecord, removeEdit, removeRecord, recordKey, setScope, reanchorRecord } from './notes/recordOps.js';
import { loadNotes, saveNotes } from './notes/notesStorage.js';
import { numberNotes } from './notes/noteNumbers.js';

function App() {
  const [selectedElement, setSelectedElement] = useState(null);
  const [selectionId, setSelectionId] = useState(0);
  const [editMode, setEditMode] = useState(false);
  const [manualArmed, setManualArmed] = useState(false);
  // Last edit that landed in the DOM but was overridden at layout time, if any.
  const [blocked, setBlocked] = useState(null);
  const [notes, setNotes] = useState([]);
  const [pageUrl, setPageUrl] = useState('');
  const pageUrlRef = useRef('');
  const hydratedUrlRef = useRef(null);

  const postToContent = useCallback((type, data = {}) => {
    window.parent.postMessage({ type, ...data }, '*');
  }, []);

  useEffect(() => {
    // Load notes for a URL exactly once per URL. Guarded via a ref, not the
    // `pageUrl` state, because handleMessage is created once (effect deps are
    // [postToContent], a stable callback) — a captured `pageUrl` would be
    // permanently stale. Shared by PAGE_DATA (scan ok) and SCAN_ERROR (scan
    // failed) so notes still load/persist when the page scan throws.
    function loadNotesForUrl(url) {
      if (url && url !== pageUrlRef.current) {
        pageUrlRef.current = url;
        setPageUrl(url);
        loadNotes(url).then(records => {
          if (url !== pageUrlRef.current) return; // superseded by a newer navigation
          hydratedUrlRef.current = url; // notes for this URL are now loaded
          setNotes(records);
        });
      }
    }
    function handleMessage(e) {
      if (!e.data || !e.data.type) return;
      switch (e.data.type) {
        case MESSAGES.PAGE_DATA:
          loadNotesForUrl(e.data.data?.url);
          break;
        case 'AWWDITS_SCAN_ERROR':
          loadNotesForUrl(e.data.data?.url);
          break;
        case MESSAGES.ELEMENT_SELECTED:
          setSelectedElement(e.data.data);
          setSelectionId(c => c + 1);
          setManualArmed(false);
          setBlocked(null);
          // Edit mode persists as you move between elements.
          break;
        case MESSAGES.CLEAR_SELECTION:
          setSelectedElement(null);
          setEditMode(false);
          setManualArmed(false);
          break;
        case MESSAGES.CHANGE_APPLIED:
          setNotes(prev => removeEmpty(upsertEdit(prev, e.data.data)));
          // An edit that won the cascade but was clamped by min-*/max-* looks
          // identical to a no-op from the panel — carry the reason so the editor
          // can say what happened instead of appearing broken.
          setBlocked(e.data.data.blocked
            ? { ...e.data.data.blocked, property: e.data.data.property, requested: e.data.data.after }
            : null);
          break;
        case MESSAGES.CHANGES_CLEARED:
          setNotes(prev => removeEmpty(clearEdits(prev, recordKey(e.data.data))));
          break;
        case MESSAGES.COMMENT_SAVED: {
          // Appends to the element's thread — never overwrites. `id`/`at` are minted
          // by the composer so an optimistically-rendered reply reconciles by id
          // instead of appearing twice.
          const { selector, path, label, text, context, id, at } = e.data.data;
          setNotes(prev => removeEmpty(addMessage(prev, { selector, path, label, context }, text, { id, at })));
          break;
        }
        case MESSAGES.CLEAR_ALL_CHANGES:
          setNotes([]);
          break;
        case MESSAGES.DELETE_RECORD:
          setNotes(prev => removeEmpty(removeRecord(prev, recordKey(e.data.data))));
          break;
        case MESSAGES.DELETE_EDIT:
          setNotes(prev => removeEmpty(removeEdit(prev, recordKey(e.data.data), e.data.data.property)));
          break;
        case MESSAGES.DELETE_MESSAGE:
          setNotes(prev => removeEmpty(removeMessage(prev, recordKey(e.data.data), e.data.data.messageId)));
          break;
        case MESSAGES.EDIT_MESSAGE:
          setNotes(prev => removeEmpty(editMessage(prev, recordKey(e.data.data), e.data.data.messageId, e.data.data.text)));
          break;
        case MESSAGES.IMPORT_REVIEW:
          // One line is the whole import: the persist effect writes it to storage and
          // the broadcast effect re-renders the pins and the changes list for free.
          setNotes(prev => removeEmpty(mergeReview(prev, e.data.data?.records || [])));
          break;
        case MESSAGES.SET_SCOPE:
          setNotes(prev => setScope(prev, recordKey(e.data.data), e.data.data.scope));
          break;
        case MESSAGES.REANCHOR_NOTE:
          setNotes(prev => reanchorRecord(prev, e.data.data?.key, e.data.data));
          break;
      }
    }
    window.addEventListener('message', handleMessage);
    postToContent(MESSAGES.SIDEBAR_READY);
    return () => window.removeEventListener('message', handleMessage);
  }, [postToContent]);

  // Persist notes (empties pruned) whenever they change — but only once notes
  // for the current URL have loaded (hydratedUrlRef === pageUrl), so we never
  // overwrite stored notes with a pre-hydration snapshot (mount) or the prior
  // URL's notes (SPA nav) before loadNotes resolves.
  useEffect(() => {
    if (!pageUrl || hydratedUrlRef.current !== pageUrl) return;
    saveNotes(pageUrl, removeEmpty(notes));
  }, [notes, pageUrl]);

  // Mirror commented elements to the on-page pins AND push a changes summary to
  // the toolbar (count + full records) whenever notes change. Gated on hydration so
  // the mount-time empty snapshot doesn't post a 0→N flicker before notes load.
  useEffect(() => {
    if (!pageUrl || hydratedUrlRef.current !== pageUrl) return;
    // Creation order (records are appended on first touch, never reordered) so the export
    // numbers them stably: the first annotation is always [1]. NOT recency-sorted, which
    // made the newest jump to [1].
    const shown = removeEmpty(notes);
    // One numbering for both surfaces (noteNumbers), so a note that can't be placed keeps
    // its number instead of silently renumbering the pins after it. The changes popover
    // shows the same number, which is what explains the gap on the page.
    const numbers = numberNotes(shown);
    postToContent(MESSAGES.RENDER_COMMENTS, {
      comments: shown
        .filter(n => threadOf(n).length > 0)
        // `received`/`snippet` travel with the pin so the overlay can anchor an
        // imported note strictly — a note pinned to the wrong element on the dev's
        // differently-shaped DOM is worse than one that visibly didn't land.
        .map(n => ({
          selector: n.selector,
          path: n.path,
          thread: threadOf(n),
          received: !!n.received,
          snippet: n.context?.locator?.text || '',
          number: numbers.get(recordKey(n)),
        })),
    });
    postToContent(MESSAGES.CHANGES_SUMMARY, { count: shown.length, records: shown });
  }, [notes, postToContent]);

  const currentTarget = useCallback(() => {
    const el = selectedElement?.styles?.element;
    if (!el) return null;
    return { selector: el.selector, path: el.path || [], label: el.selector };
  }, [selectedElement]);

  const currentRecord = (() => {
    const t = currentTarget();
    return t ? findRecord(notes, recordKey(t)) : null;
  })();
  const currentThreadCount = threadOf(currentRecord).length;
  // What the edit screen struck through, and what Reset would undo. The panel's whole
  // output is a proposal, so the proposal is visible where it was made.
  const currentEdits = editsOf(currentRecord);

  const handleClearSelection = useCallback(() => {
    setSelectedElement(null);
    setEditMode(false);
    setManualArmed(false);
    postToContent(MESSAGES.CLEAR_SELECTION);
  }, [postToContent]);

  const handleManualPick = useCallback(() => {
    setManualArmed(true);
    postToContent(MESSAGES.ARM_MANUAL_PICK);
  }, [postToContent]);

  const toggleEdit = useCallback(() => {
    if (!selectedElement) return;
    setEditMode(v => !v);
  }, [selectedElement]);

  const selectAncestor = useCallback((steps) => {
    postToContent(MESSAGES.SELECT_ANCESTOR, { steps });
  }, [postToContent]);

  const applyStyle = useCallback((property, value) => {
    postToContent(MESSAGES.APPLY_STYLE, { property, value });
  }, [postToContent]);

  const applyText = useCallback((value, field = 'text') => {
    postToContent(MESSAGES.APPLY_TEXT, { value, field });
  }, [postToContent]);

  // Reset restores the element, not just the stylesheet. `RESET_STYLES` drops the inline
  // style attribute, which is every CSS edit — but a text or placeholder edit is not an
  // inline style and would survive it. Putting the originals back first is what stops
  // Reset from reporting success while the page keeps the new words, which is the same
  // silent-no-op failure BlockedNotice exists to prevent.
  const resetStyles = useCallback(() => {
    for (const edit of currentEdits) {
      if (edit.property === 'text' || edit.property === 'placeholder') {
        postToContent(MESSAGES.APPLY_TEXT, { value: edit.before, field: edit.property });
      }
    }
    postToContent(MESSAGES.RESET_STYLES);
  }, [currentEdits, postToContent]);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      overflow: 'hidden',
      borderRadius: 16,
      background: COLOR.background,
      fontFamily: FONT.mono,
      fontSize: 12,
      lineHeight: '16px',
      WebkitFontSmoothing: 'antialiased',
      MozOsxFontSmoothing: 'grayscale',
      fontSynthesis: 'none',
    }}>

      {/* Header — back, wordmark, comment, edit (pencil). Whole-widget close lives
          in the toolbar now; the back chevron already deselects. Drag handle
          lives outside the iframe. */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexShrink: 0,
        height: 56,
        padding: '0 8px',
        borderBottom: `1px solid ${COLOR.border}`,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            onMouseDown={(e) => { e.preventDefault(); postToContent(MESSAGES.PANEL_DRAG_START, { screenX: e.screenX, screenY: e.screenY }); }}
            title="Drag to move"
            style={{ display: 'flex', alignItems: 'center', color: COLOR.foregroundWeak, flexShrink: 0, cursor: 'grab' }}
          >
            <IconGripVertical size={18} stroke={1.75} />
          </span>
          {/* Wordmark, then a breadcrumb crumb for the screen you're on. Edit is a mode
              layered over the selection, so it earns a crumb; inspect is the resting
              state and doesn't. The caret is muted — it's punctuation, not a step. */}
          <span style={{
            fontFamily: FONT.display,
            fontWeight: 400,
            fontSize: 13,
            color: COLOR.foreground,
          }}>
            {selectedElement ? 'awwditing' : 'awwdits'}
          </span>
          {editMode && (
            <>
              <IconCaretRight size={12} style={{ color: COLOR.foregroundMuted, flexShrink: 0 }} />
              <span style={{
                fontFamily: FONT.display,
                fontWeight: 400,
                fontSize: 13,
                color: COLOR.foreground,
              }}>
                Edit
              </span>
            </>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
          {/* Reset appears only once there is something to reset (D17) — and it is the
              only way out of a set of edits without undoing them one field at a time. */}
          {editMode && currentEdits.length > 0 && (
            <button
              onClick={resetStyles}
              title="Undo every change to this element"
              className="awd-nav"
              style={{
                marginRight: 6,
                padding: '5px 8px',
                borderRadius: 6,
                border: 'none',
                cursor: 'pointer',
                background: COLOR.surfaceHigh,
                color: COLOR.foreground,
                fontFamily: FONT.sans,
                fontSize: 11,
                lineHeight: 1.45,
                flexShrink: 0,
              }}
            >
              Reset {currentEdits.length}
            </button>
          )}
          {/* Commenting is an inspect-screen action — the edit screen keeps only the
              check that leaves it. */}
          {selectedElement && !editMode && (
            <button
              onClick={() => postToContent(MESSAGES.OPEN_COMMENT_COMPOSER)}
              title={currentThreadCount ? `Comments (${currentThreadCount})` : 'Add comment'}
              className="awd-iconbtn"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0, color: currentThreadCount ? COLOR.foreground : COLOR.foregroundMuted }}
            >
              {/* Always the filled glyph (the design system's variant); the
                  has-comment state reads from colour above, not the icon. */}
              <IconMessage size={20} />
            </button>
          )}
          {selectedElement && (
            <button
              onClick={toggleEdit}
              title={editMode ? 'Done editing' : 'Edit styles'}
              className="awd-iconbtn"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 28,
                height: 28,
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                flexShrink: 0,
                color: editMode ? COLOR.foreground : COLOR.foregroundMuted,
              }}
            >
              {editMode
                ? <IconCheck size={20} stroke={1.75} />
                : <IconPencil size={20} stroke={1.75} />}
            </button>
          )}
          {selectedElement && (
            <button
              onClick={handleClearSelection}
              title="Close"
              className="awd-iconbtn"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0, color: COLOR.foregroundMuted }}
            >
              <XIcon size={20} />
            </button>
          )}
        </div>
      </div>

      {/* Body — the panel only shows content while an element is selected; the
          toolbar is the resting UI, and tracked changes live in its popover. */}
      <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
        {selectedElement && (
          <InspectZone
            selected={selectedElement}
            selectionId={selectionId}
            editMode={editMode}
            manualArmed={manualArmed}
            onManualPick={handleManualPick}
            onSelectAncestor={selectAncestor}
            onApplyStyle={applyStyle}
            onApplyText={applyText}
            edits={currentEdits}
            blocked={blocked}
          />
        )}
      </div>
    </div>
  );
}

export default App;
