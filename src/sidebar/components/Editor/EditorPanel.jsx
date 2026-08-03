// The Edit screen. It draws the shape `editShape` hands it and decides nothing about
// content — which sections exist, which rows are in them, what unit a field carries and
// whether a four-sided value is linked are all answered in a place a test can reach (D19).
//
// What is left here is the part vitest cannot see: the collapse, the link toggle, and the
// wiring from a field to the page. Verified in a harness (D20), not by unit test.
//
// Seventeen local components became four. `DashH`, `DashVRow`, `DimCell`, `CenterBox`,
// `PaddingCross`, `CornerLinkToggle`, `GapRow`, `MarginSection`, `NumericEditRow`,
// `NumericInput`, `TextEditRow`, `ColorEditRow`, `TextContentRow`, `FontWeightSelect` and
// `FontFamilySelect` are all absorbed by `Field` and `Sides`. `BlockedNotice` survives
// unchanged; it is the only part of the old file that was already right.
import { useState } from 'react';
import { IconLink } from '../redesign/icons.jsx';
import { COLOR, FONT } from '../redesign/tokens.js';
import { SectionHeader } from '../Inspector/InspectorPanel.jsx';
import { ContrastGlyph, Pill } from '../Inspector/AuditRow.jsx';
import { contrastVerdict } from '../Inspector/inspectorStyles.js';
import { editShape } from '../../edit/editShape.js';
import { applyEdits, recheckContrast } from '../../edit/applyEdits.js';
import { withUnit } from '../../../utils/helpers/dimensionHelpers.js';
import Field from './Field.jsx';
import Sides from './Sides.jsx';

// Collapse state lives outside the component on purpose. The panel is keyed by selection
// so that a field cannot carry one element's draft onto the next — which also destroys
// every piece of state inside it. Collapse belongs to the SECTION, not to the element: a
// reviewer working down a page should not have to re-close Surface on every click.
const collapsed = new Set();

// Properties travel to the page in kebab-case, and that is the key an edit is recorded
// under — so a struck original is found by the same name the change log uses.
const kebab = (property) => property.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

// Not a style: writing it needs the text channel, not setProperty.
const TEXT_PROPERTIES = new Set(['text', 'placeholder']);

const LABEL = {
  width: 88,
  flexShrink: 0,
  fontFamily: FONT.mono,
  fontSize: 13,
  lineHeight: '17px',
  color: COLOR.foregroundLabel,
};

function EditorPanel({ data, edits = [], onApplyStyle, onApplyText, blocked }) {
  // A user's request to split a value the shape considers linked. It is the one thing the
  // derivation cannot see: `linked` is derived from whether the four sides match, which is
  // right for opening the panel and wrong the moment someone wants to break the symmetry.
  const [forcedSplit, setForcedSplit] = useState(() => new Set());
  const [, redraw] = useState(0);

  if (!data) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, padding: '0 24px' }}>
        <p style={{ fontSize: 13, color: COLOR.foregroundLabel, textAlign: 'center' }}>
          Inspect an element first, then switch to Edit
        </p>
      </div>
    );
  }

  // The page is not re-read after an edit, so the snapshot is patched with the edits that
  // have already landed. Without this the link toggle derives `linked` from sides it just
  // changed and concludes nothing happened (see applyEdits.js).
  const styles = applyEdits(data.styles, edits);
  const { sections } = editShape(styles, recheckContrast(data.contrast, styles));

  const wasOf = (property) => edits.find((e) => e.property === kebab(property))?.before ?? null;
  const isChanged = (property) => edits.some((e) => e.property === kebab(property));

  const apply = (property, value) => {
    if (TEXT_PROPERTIES.has(property)) onApplyText?.(value, property);
    else onApplyStyle?.(property, value);
  };

  const toggle = (id) => {
    if (collapsed.has(id)) collapsed.delete(id); else collapsed.add(id);
    redraw((n) => n + 1);
  };

  return (
    <div style={{ overflowX: 'hidden' }}>
      {sections.map((section) => {
        const isOpen = !collapsed.has(section.id);
        return (
          <div key={section.id} style={{ borderBottom: `1px solid ${COLOR.border}` }}>
            <SectionHeader
              collapsible
              collapsed={!isOpen}
              onToggle={() => toggle(section.id)}
              changed={sectionChanged(section, isChanged)}
              count={section.count}
            >
              {section.label}
            </SectionHeader>

            {isOpen && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '2px 16px 14px' }}>
                {section.rows.map((row) => (
                  <Row
                    key={row.key}
                    row={row}
                    wasOf={wasOf}
                    onApply={apply}
                    split={forcedSplit.has(row.key)}
                    onToggleLink={() => toggleLink(row, forcedSplit, setForcedSplit, apply)}
                  />
                ))}

                {/* Sits in Layout, where width and height are — the constraint it names is
                    the reason one of them will not move. */}
                {section.id === 'layout' && <BlockedNotice blocked={blocked} onApplyStyle={onApplyStyle} />}

                {section.contrast && <ContrastRow contrast={section.contrast} />}

                {section.note && (
                  <p style={{
                    fontFamily: FONT.sans,
                    fontSize: 11,
                    lineHeight: 1.45,
                    color: COLOR.foregroundMuted,
                    margin: '2px 0 0',
                  }}>
                    {section.note}
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function sectionChanged(section, isChanged) {
  return section.rows.some((row) => propertiesOf(row).some(isChanged));
}

// Every property a row can write. A sides row can have been touched through its shorthand
// or through any one side, and either way the section is no longer the page's own.
function propertiesOf(row) {
  if (row.kind === 'sides') return [row.shorthand, ...row.sides.map((s) => s.property)];
  if (row.kind === 'pair') return row.fields.map((f) => f.property);
  return [row.property];
}

// Linking mismatched sides means adopting one value, and the one it adopts is the first —
// a value the user can see on the screen rather than an average nobody typed.
function toggleLink(row, forcedSplit, setForcedSplit, apply) {
  const next = new Set(forcedSplit);
  const isLinked = row.linked && !forcedSplit.has(row.key);
  if (isLinked) {
    next.add(row.key);
  } else {
    next.delete(row.key);
    apply(row.shorthand, withUnit(row.sides[0].value, row.unit));
  }
  setForcedSplit(next);
}

// ── Rows ───────────────────────────────────────────────────────────────────────────────
function Row({ row, wasOf, onApply, split, onToggleLink }) {
  if (row.kind === 'sides') {
    const linked = row.linked && !split;
    return (
      <div style={{ display: 'flex', gap: 10, alignItems: linked ? 'center' : 'flex-start', width: '100%' }}>
        <span style={{ ...LABEL, marginTop: linked ? 0 : 8 }}>{row.label}</span>
        <Sides row={row} linked={linked} wasOf={wasOf} onCommit={onApply} />
        <LinkToggle linked={linked} label={row.label} onToggle={onToggleLink} />
      </div>
    );
  }

  if (row.kind === 'pair') {
    return (
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', width: '100%' }}>
        <span style={LABEL}>{row.label}</span>
        {row.fields.map((f) => (
          <div key={f.key} style={f.fixed ? { width: f.fixed, flexShrink: 0 } : { flex: 1, minWidth: 0 }}>
            <Field
              kind={f.kind}
              label={f.label}
              value={f.value}
              unit={f.unit}
              step={f.step}
              placeholder={f.placeholder}
              dense
              stepper={f.kind === 'numeric'}
              was={wasOf(f.property)}
              onCommit={(v) => onApply(f.property, v)}
            />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', width: '100%' }}>
      <span style={LABEL}>{row.label}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Field
          kind={row.kind}
          value={row.value}
          unit={row.unit}
          step={row.step}
          placeholder={row.placeholder}
          options={row.options}
          stepper={row.kind === 'numeric'}
          was={wasOf(row.property)}
          onCommit={(v) => onApply(row.property, v)}
        />
      </div>
    </div>
  );
}

// Engaged means linked, and engaged is the neutral raised surface — never the info blue,
// which means "the selected element" everywhere else in awwdits.
function LinkToggle({ linked, label, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={linked}
      aria-label={linked ? `Edit each ${label.toLowerCase()} side separately` : `Edit ${label.toLowerCase()} as one value`}
      title={linked ? 'Linked — click to edit each side' : 'Split — click to edit as one value'}
      style={{
        width: 28, height: 28, flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        border: 'none', borderRadius: 6, padding: 0, cursor: 'pointer',
        background: linked ? COLOR.surfaceHigh : 'transparent',
        color: linked ? COLOR.foreground : COLOR.foregroundLabel,
        transition: 'background 100ms cubic-bezier(0.2, 0, 0, 1)',
      }}
    >
      <IconLink size={16} stroke={2} />
    </button>
  );
}

// ── Contrast ───────────────────────────────────────────────────────────────────────────
// It reports and stops. The panel shows what is wrong and the user decides if and how to
// address it — there is no auto-fix here, deliberately (D63).
function ContrastRow({ contrast }) {
  const verdict = contrastVerdict(contrast);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 16 }}>
      <ContrastGlyph text={contrast.textColor} bg={contrast.bgColor} />
      <span style={{ fontFamily: FONT.mono, fontSize: 16, fontWeight: 500, color: COLOR.foreground, lineHeight: '20px' }}>
        {contrast.ratioLabel}
      </span>
      <span style={{ fontFamily: FONT.mono, fontSize: 13, color: COLOR.foregroundLabel, lineHeight: '17px' }}>contrast</span>
      {verdict && (
        <span style={{ marginLeft: 'auto', flexShrink: 0 }}>
          <Pill label={verdict.label} fg={verdict.fg} bg={verdict.bg} />
        </span>
      )}
    </div>
  );
}

// ── BlockedNotice ──────────────────────────────────────────────────────────────────────
/**
 * An inline `!important` edit always wins the cascade, so it shows up in DevTools
 * — but the min/max constraints clamp the used value afterwards and the element
 * never moves. Without this the panel reports success while the page sits still,
 * which reads as a broken editor. Naming the constraint — and offering to override
 * it — is the whole fix: the user can see why, and act on it.
 */
function BlockedNotice({ blocked, onApplyStyle }) {
  if (!blocked?.by) return null;
  const { property, requested, by, byValue, effective } = blocked;
  return (
    <div style={{
      display: 'flex', alignItems: 'flex-start', gap: 8, width: '100%',
      padding: '8px 10px', borderRadius: 8,
      background: COLOR.warningMuted ?? 'rgba(255,193,7,0.12)',
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, lineHeight: '17px', color: COLOR.foreground }}>
          {property} is {requested}, but <code style={{ fontFamily: FONT.mono }}>{by}: {byValue}</code> holds it at {effective}.
        </div>
        <button
          type="button"
          onClick={() => onApplyStyle(by.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), requested)}
          style={{
            marginTop: 6, padding: '4px 8px', borderRadius: 6, border: 'none', cursor: 'pointer',
            fontFamily: 'inherit', fontSize: 13, color: COLOR.infoSolidFg, background: COLOR.infoSolid,
          }}
        >
          Override {by}
        </button>
      </div>
    </div>
  );
}

export default EditorPanel;
