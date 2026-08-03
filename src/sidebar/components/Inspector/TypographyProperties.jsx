import { FONT, COLOR } from '../redesign/tokens.js';
import CopyValue from './CopyValue.jsx';

// A specimen over a metric grid. The specimen is the one thing here DevTools cannot do —
// the family name set IN the family — and it carries the weight, so the grid does not
// repeat it (audit B7). Dropping Weight from the grid also freed the cell that was
// stranding Align alone on a misaligned third row, so one deletion fixed two problems.
//
// The 35px "Aa" and the 17px family name are the inspected page's own typeface, not ours,
// and are exempt from the 12px floor by definition (D55).
function TypographyProperties({ section }) {
  const { specimen, metrics } = section;
  const faceStack = `"${specimen.family}", system-ui, sans-serif`;

  return (
    <div style={{ padding: '4px 16px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, paddingBottom: 16, minWidth: 0 }}>
        <span style={{ fontFamily: faceStack, fontSize: 30, fontWeight: 500, color: COLOR.foreground, lineHeight: 1, flexShrink: 0 }}>Aa</span>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <CopyValue
            value={specimen.family}
            style={{ fontFamily: faceStack, fontSize: 17, fontWeight: 500, color: COLOR.foreground, lineHeight: '21px', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
          />
          <span style={{ fontFamily: FONT.mono, fontSize: 12, color: COLOR.foregroundLabel, lineHeight: '16px' }}>
            {specimen.weightLabel} · {specimen.weight}
          </span>
        </div>
      </div>

      {/* Size · Line height · Tracking. Each in its own cell, so nothing truncates. */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {metrics.map((m) => (
          <div key={m.key} style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <span style={{ fontFamily: FONT.mono, fontSize: 13, color: COLOR.foregroundLabel, lineHeight: '17px' }}>
              {m.label}
            </span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
              <CopyValue
                value={m.value}
                style={{ fontFamily: FONT.mono, fontSize: 16, fontWeight: 500, color: COLOR.foreground, lineHeight: '20px', display: 'inline-block', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'bottom' }}
              />
              {m.suffix && (
                <span style={{ fontFamily: FONT.mono, fontSize: 13, color: COLOR.foregroundLabel, lineHeight: '17px', flexShrink: 0 }}>
                  {m.suffix}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default TypographyProperties;
