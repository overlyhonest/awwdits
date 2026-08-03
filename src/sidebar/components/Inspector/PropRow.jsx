// The Surface row: label left, value right. There is no muted "none" state by design —
// a property with no value is not rendered at all (D52), so a row on screen always
// carries something worth reading.

import { FONT, COLOR } from '../redesign/tokens.js';
import CopyValue from './CopyValue.jsx';

const ROW = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 10,
  minHeight: 38,
  padding: '6px 16px',
  boxSizing: 'border-box',
};

const LABEL_LEFT = { fontFamily: FONT.mono, fontSize: 13, color: COLOR.foregroundLabel, lineHeight: '17px', flexShrink: 0 };
const VALUE_RIGHT = {
  fontFamily: FONT.mono, fontSize: 16, fontWeight: 500, color: COLOR.foreground, lineHeight: '20px',
  textAlign: 'right', flexShrink: 1, minWidth: 0,
  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
};

export function PropRow({ label, value }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <div style={ROW}>
      <span style={LABEL_LEFT}>{label}</span>
      <CopyValue value={value} style={VALUE_RIGHT} />
    </div>
  );
}

export default PropRow;
