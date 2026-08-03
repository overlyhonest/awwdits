// One edit control, four kinds. Replaces NumericInput, TextEditRow, ColorEditRow,
// TextContentRow, FontWeightSelect, FontFamilySelect and NumericEditRow.
//
// Three rules it exists to hold:
//
//   NO SPACER. The value fills the row and truncates. A fixed spacer plus a hugging value
//   overflowed the field at any width under ~196px — two Size fields side by side gave
//   each 90px, and the stepper was pushed outside its own control.
//
//   TRUNCATE, NEVER WRAP. A 32px field is one line. The ellipsis is CSS, applied to the
//   whole value, so what reaches the clipboard is never what reaches the screen — that is
//   the shadow-and-gradient bug (B5/D4) fixed once, for display and for copy together.
//
//   THE CHEVRON MEANS SOMETHING. Only a real select gets one. On a colour field the
//   swatch is the affordance, and an identical chevron that opened nothing was teaching a
//   false one.
//
// The drag is here because a 22×15px chevron was the only way to change padding, which is
// this screen's main job. The maths is in `scrubStep.js` where a test can reach it; what
// is left here — pointer capture, the threshold, the cursor — is the part vitest cannot
// see and is verified in a harness (D19, D20).
import { useEffect, useRef, useState } from 'react';
import { IconChevronUp, IconChevronDown } from '../redesign/icons.jsx';
import { COLOR, FONT, RADIUS } from '../redesign/tokens.js';
import { withUnit } from '../../../utils/helpers/dimensionHelpers.js';
import { scrubStep, stepValue } from '../../edit/scrubStep.js';

const HEIGHT = 32;

// Below this the pointer is still a click that focuses the field for typing. Without it
// every attempt to place a caret nudged the value by a pixel or two.
const DRAG_THRESHOLD = 3;

const SHELL = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  height: HEIGHT,
  minWidth: 0,
  boxSizing: 'border-box',
  paddingLeft: 8,
  paddingRight: 6,
  borderRadius: RADIUS.md,
  // Raised, not recessed: an input is actionable, not a hole.
  background: COLOR.surfaceHigh,
  overflow: 'hidden',
};

const INSIDE_LABEL = {
  fontFamily: FONT.mono,
  fontSize: 13,
  lineHeight: '17px',
  color: COLOR.foregroundLabel,
  flexShrink: 0,
};

// One control, one size. It was 16 at full width and 13 where two fields shared a row,
// which put two sizes in a single column of controls and made the number's size a fact
// about the layout rather than about the value. Every field value is Data/13; what
// separates it from the label beside it is colour, not scale.
const VALUE_TYPE = { fontFamily: FONT.mono, fontSize: 13, fontWeight: 400, lineHeight: '17px' };

const INPUT_RESET = {
  flex: 1,
  minWidth: 0,
  width: '100%',
  background: 'transparent',
  border: 'none',
  outline: 'none',
  padding: 0,
  color: COLOR.foreground,
  textOverflow: 'ellipsis',
};

/**
 * @param kind      'numeric' | 'text' | 'colour' | 'select'
 * @param label     optional letter inside the field (W, H, T, TL…)
 * @param value     the value as the page currently has it
 * @param unit      unit given to a bare typed number; null where bare is already valid CSS
 * @param step      increment override — tracking wants hundredths, not tenths
 * @param options   [{ value, label }] for the select kind
 * @param stepper   draw the up/down pair. Off on a split side: at 73px a 12px stepper left
 *                  23px for the value, and a target that small was never usable anyway
 * @param dense     the field sits two-up, so the value is Data/13
 * @param was       the value this one replaced, struck through beside it — the panel's
 *                  output is a proposal, so the change is visible where it was made
 * @param onCommit  called with the new value when it should reach the page
 */
export default function Field({
  kind = 'numeric',
  label,
  value = '',
  unit = 'px',
  step = null,
  options,
  stepper = false,
  dense = false,
  was = null,
  placeholder,
  onCommit,
  title,
}) {
  const [draft, setDraft] = useState(value ?? '');
  const editing = useRef(false);
  const drag = useRef(null);
  const inputRef = useRef(null);
  // The last value this field put on the page. It is NOT `value`: applying a style posts a
  // message and does not re-extract the element, so the prop stays at whatever the page
  // read when it was selected. Stepping from the prop meant the second click on `+`
  // produced 17px again — every increment measured from the same stale number.
  const sent = useRef(value ?? '');

  // The selection is still the source of truth, though — re-sync when it moves under us,
  // but never mid-keystroke and never mid-drag.
  useEffect(() => {
    if (editing.current) return;
    setDraft(value ?? '');
    sent.current = value ?? '';
  }, [value]);

  const commit = (next) => {
    if (next === sent.current) return;
    sent.current = next;
    onCommit?.(next);
  };

  // A typed value reaches the page verbatim, so it has to be valid CSS before it leaves
  // here — a bare "12" is silently dropped by setProperty and the edit appears to do
  // nothing.
  const commitTyped = () => {
    editing.current = false;
    const out = kind === 'numeric' ? withUnit(draft, unit) : draft;
    setDraft(out);
    commit(out);
  };

  const nudge = (steps, shift) => {
    const next = stepValue(draft, steps, unit, shift, step);
    setDraft(next);
    commit(next);
  };

  // ── The drag ──────────────────────────────────────────────────────────────────────
  // Deliberately not preventDefault on pointerdown: until the threshold is crossed this
  // is an ordinary click and has to focus the field for typing.
  const onPointerDown = (e) => {
    if (kind !== 'numeric' || e.button !== 0) return;
    drag.current = { x: e.clientX, from: draft, active: false };
  };

  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.active) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      d.active = true;
      editing.current = true; // hold off the re-sync while the drag owns the value
      inputRef.current?.blur();
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const next = scrubStep(d.from, dx, unit, e.shiftKey, step);
    setDraft(next);
    commit(next);
  };

  const endDrag = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.active) return;
    editing.current = false;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter') { e.currentTarget.blur(); return; }
    if (kind !== 'numeric') return;
    if (e.key === 'ArrowUp') { e.preventDefault(); nudge(1, e.shiftKey); }
    if (e.key === 'ArrowDown') { e.preventDefault(); nudge(-1, e.shiftKey); }
  };

  const type = VALUE_TYPE;
  const scrubbable = kind === 'numeric';
  // A dense field is 73–90px wide. A struck original beside a live value does not fit in
  // it, and a struck original that ellipsises to `1.` reads as a broken number rather than
  // as history — worse than not drawing it. The section's changed dot still says something
  // in here moved, the hover says what it was, and the changes panel has it in full.
  const showWas = was != null && !dense;
  const hint = showWas ? undefined : (was != null ? `was ${was}` : title);

  // ── Select ────────────────────────────────────────────────────────────────────────
  if (kind === 'select') {
    return (
      <div style={SHELL} title={hint}>
        {label && <span style={INSIDE_LABEL}>{label}</span>}
        <select
          value={value}
          onChange={(e) => commit(e.target.value)}
          style={{
            ...INPUT_RESET,
            ...type,
            appearance: 'none',
            WebkitAppearance: 'none',
            cursor: 'pointer',
            marginRight: -2,
          }}
        >
          {/* A family the page uses but the list does not carry still has to show, or the
              field would report a font the element is not set in. */}
          {!options?.some((o) => o.value === value) && value && <option value={value}>{value}</option>}
          {options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {showWas && <Was value={was} />}
        <IconChevronDown size={14} stroke={2} style={{ color: COLOR.foregroundLabel, flexShrink: 0 }} />
      </div>
    );
  }

  // ── Colour ────────────────────────────────────────────────────────────────────────
  if (kind === 'colour') {
    return (
      <div style={SHELL} title={hint}>
        <span style={{ position: 'relative', width: 20, height: 20, flexShrink: 0, display: 'block' }}>
          <span style={{
            display: 'block', width: 20, height: 20, borderRadius: 6, boxSizing: 'border-box',
            background: value || 'transparent',
            border: '1px solid rgba(255,255,255,0.1)',
          }} />
          {/* The swatch IS the affordance — the native picker sits invisibly on top of it,
              which is why this kind carries no chevron. */}
          <input
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'}
            onChange={(e) => commit(e.target.value)}
            aria-label={label || 'Colour'}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, border: 'none', padding: 0, cursor: 'pointer' }}
          />
        </span>
        {label && <span style={INSIDE_LABEL}>{label}</span>}
        <input
          ref={inputRef}
          value={draft}
          placeholder={placeholder}
          onFocus={() => { editing.current = true; }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            editing.current = false;
            if (/^#[0-9a-f]{3,8}$/i.test(draft)) commit(draft);
            else setDraft(value ?? '');
          }}
          onKeyDown={onKeyDown}
          style={{ ...INPUT_RESET, ...type }}
        />
        {showWas && <Was value={was} />}
      </div>
    );
  }

  // ── Numeric and text ──────────────────────────────────────────────────────────────
  return (
    <div
      style={{ ...SHELL, cursor: scrubbable ? 'ew-resize' : 'text' }}
      title={hint}
      onPointerDown={scrubbable ? onPointerDown : undefined}
      onPointerMove={scrubbable ? onPointerMove : undefined}
      onPointerUp={scrubbable ? endDrag : undefined}
      onPointerCancel={scrubbable ? endDrag : undefined}
    >
      {label && <span style={INSIDE_LABEL}>{label}</span>}
      <input
        ref={inputRef}
        value={draft}
        placeholder={placeholder}
        onFocus={() => { editing.current = true; }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitTyped}
        onKeyDown={onKeyDown}
        style={{ ...INPUT_RESET, ...type, cursor: 'inherit' }}
      />
      {showWas && <Was value={was} />}
      {stepper && <Stepper dense={dense} onStep={(d, shift) => nudge(d, shift)} />}
    </div>
  );
}

// The value this field replaced. Struck rather than removed, because the panel's whole
// output is a proposal and a proposal has to say what it is proposing to change.
function Was({ value }) {
  return (
    <span
      title={`was ${value}`}
      style={{
        fontFamily: FONT.mono,
        fontSize: 13,
        lineHeight: '17px',
        color: COLOR.foregroundLabel,
        textDecoration: 'line-through',
        flexShrink: 0,
        maxWidth: 56,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
    >
      {value}
    </span>
  );
}

// Two halves of one control. Its slot is 12px on a dense field, which is why the split
// sides have no stepper at all — at 73px it left 23px for the value and "10px" did not
// fit. Dragging and the arrow keys are the real controls there.
function Stepper({ onStep, dense = false }) {
  const half = {
    width: dense ? 14 : 20,
    height: 15,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    color: COLOR.foregroundLabel,
    flexShrink: 0,
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flexShrink: 0, marginRight: dense ? -2 : -4 }}>
      <button
        type="button"
        aria-label="Increase"
        style={{ ...half, marginBottom: -2 }}
        onMouseEnter={(e) => { e.currentTarget.style.color = COLOR.foreground; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = COLOR.foregroundLabel; }}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => onStep(1, e.shiftKey)}
      >
        <IconChevronUp size={12} stroke={2.5} />
      </button>
      <button
        type="button"
        aria-label="Decrease"
        style={half}
        onMouseEnter={(e) => { e.currentTarget.style.color = COLOR.foreground; }}
        onMouseLeave={(e) => { e.currentTarget.style.color = COLOR.foregroundLabel; }}
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => onStep(-1, e.shiftKey)}
      >
        <IconChevronDown size={12} stroke={2.5} />
      </button>
    </div>
  );
}
