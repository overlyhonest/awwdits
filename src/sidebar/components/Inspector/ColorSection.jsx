import { swatchBorder } from '../../../utils/helpers/colorHelpers.js';
import { FONT, COLOR } from '../redesign/tokens.js';
import { contrastVerdict } from './inspectorStyles.js';
import { ContrastGlyph, Pill } from './AuditRow.jsx';
import CopyValue from './CopyValue.jsx';

// A colour and what it is. The role line carries the token that produced it — and a value
// with no token under it is the finding, which is why the CSS-variable list could be
// deleted outright rather than rehoused (D52).
function SwatchCard({ hex, role }) {
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ height: 46, borderRadius: 6, backgroundColor: hex, border: `1px solid ${swatchBorder(hex)}`, boxSizing: 'border-box' }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3, paddingTop: 7 }}>
        <CopyValue value={hex} style={{ fontFamily: FONT.mono, fontSize: 16, fontWeight: 500, color: COLOR.foreground, lineHeight: '20px', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} />
        {role && <span style={{ fontFamily: FONT.mono, fontSize: 13, color: COLOR.foregroundLabel, lineHeight: '17px' }}>{role}</span>}
      </div>
    </div>
  );
}

// Which swatches exist and whether there is a verdict at all are decided in inspectShape —
// the same `ownsText` answer that governs Typography, so a card can no longer show an
// inherited colour labelled *text* with no verdict beside it (D54).
function ColorSection({ section }) {
  const { swatches, contrast } = section;
  const verdict = contrastVerdict(contrast);

  return (
    <div style={{ padding: '4px 16px 16px' }}>
      {swatches.length > 0 && (
        <div style={{ display: 'flex', gap: 8 }}>
          {swatches.map((s) => <SwatchCard key={s.key} hex={s.hex} role={s.role} />)}
        </div>
      )}

      {/* The only judgement the panel makes, because WCAG is a standard outside the
          product (D53) — and it is the grade the checker computed from size and weight,
          not a second opinion re-derived from the bare ratio. */}
      {contrast && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingTop: 14 }}>
          <ContrastGlyph text={contrast.textColor} bg={contrast.bgColor} />
          <CopyValue value={contrast.ratioLabel} style={{ fontFamily: FONT.mono, fontSize: 16, fontWeight: 500, color: COLOR.foreground, lineHeight: '20px' }} />
          <span style={{ fontFamily: FONT.mono, fontSize: 13, color: COLOR.foregroundLabel, lineHeight: '17px' }}>contrast</span>
          <Pill label={verdict.label} fg={verdict.fg} bg={verdict.bg} />
        </div>
      )}
    </div>
  );
}

export default ColorSection;
