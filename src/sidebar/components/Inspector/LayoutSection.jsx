import { LABEL } from './inspectorStyles.js';
import { FONT, COLOR } from '../redesign/tokens.js';
import { isStray } from '../../../utils/analyzers/strayDetector.js';
import CopyValue from './CopyValue.jsx';

function parseVal(v) {
  if (!v) return '0';
  const n = parseFloat(v);
  return Number.isNaN(n) ? '0' : Math.round(n) + '';
}

// A per-side spacing number, in its box's own accent (D56). A zero recedes whichever box
// it is in — it is the one value you want out of the way so the real ones read.
//
// The off-grid flag lives HERE, on the numbers it is about. It used to fire from
// `LayoutCell` on whatever it was handed — including Radius, which is shape, not spacing —
// while these five genuinely off-grid values carried no flag at all. The dot says *off the
// 4px grid*, which is a fact; it may never say *wrong* (D53), which is why it carries a
// tooltip now rather than being an unexplained amber dot.
function EdgeNum({ value, accent }) {
  if (value == null) return null;
  const n = parseVal(value);
  const zero = n === '0';
  const stray = !zero && isStray(value);
  return (
    <span
      title={stray ? 'Off the 4px grid' : undefined}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 3,
        fontFamily: FONT.mono, fontSize: 13, lineHeight: 1,
        color: zero ? COLOR.foregroundMuted : accent,
      }}
    >
      {n}
      {stray && <span style={{ width: 4, height: 4, borderRadius: '50%', backgroundColor: COLOR.warning, flexShrink: 0 }} />}
    </span>
  );
}

// Box-label ("margin" / "padding"), top-left of each box, in the box's own accent.
const TAG_BASE = {
  position: 'absolute', top: 6, fontFamily: FONT.mono, fontSize: 12,
  lineHeight: 1, letterSpacing: '0.01em',
};

// Corner radius numbers at the outer box's corners. Neutral on purpose: radius is shape,
// not spacing, and colouring it would file it under one of the two boxes (D56).
function parseRadius(v) {
  if (!v) return null;
  const parts = v.trim().split(/\s+/).map(p => Math.round(parseFloat(p)) || 0);
  if (parts.every(n => n === 0)) return null;
  let tl, tr, br, bl;
  switch (parts.length) {
    case 1: tl = tr = br = bl = parts[0]; break;
    case 2: tl = br = parts[0]; tr = bl = parts[1]; break;
    case 3: tl = parts[0]; tr = bl = parts[1]; br = parts[2]; break;
    default: [tl, tr, br, bl] = parts;
  }
  return { tl, tr, br, bl };
}
const R_BASE = { position: 'absolute', fontFamily: FONT.mono, fontSize: 12, color: COLOR.foregroundLabel, lineHeight: 1 };
const R_TL = { ...R_BASE, top: 11, left: 11 };
const R_TR = { ...R_BASE, top: 11, right: 11 };
const R_BR = { ...R_BASE, bottom: 11, right: 11 };
const R_BL = { ...R_BASE, bottom: 11, left: 11 };

const COL = { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' };
const ROW = { display: 'flex', gap: 16, alignItems: 'center', justifyContent: 'center' };

function BoxModel({ spacing, dimensions, radius: radiusValue }) {
  const pad = spacing?.padding ?? {};
  const mar = spacing?.margin ?? {};
  const width  = dimensions ? Math.round(parseFloat(dimensions.width))  : null;
  const height = dimensions ? Math.round(parseFloat(dimensions.height)) : null;
  const hasDims = Number.isFinite(width) && Number.isFinite(height);
  const radius = parseRadius(radiusValue);

  return (
    // Outer (margin) box — dashed, rounded-16, coral edge/label/numbers, radius at corners.
    <div style={{ ...COL, position: 'relative', gap: 10, padding: '16px 41px', border: `1px dashed ${COLOR.boxMargin}`, borderRadius: 16 }}>
      <span style={{ ...TAG_BASE, left: 32, color: COLOR.boxMargin }}>margin</span>
      {radius && (
        <>
          {radius.tl > 0 && <span style={R_TL}>{radius.tl}</span>}
          {radius.tr > 0 && <span style={R_TR}>{radius.tr}</span>}
          {radius.br > 0 && <span style={R_BR}>{radius.br}</span>}
          {radius.bl > 0 && <span style={R_BL}>{radius.bl}</span>}
        </>
      )}

      <EdgeNum value={mar.top} accent={COLOR.boxMargin} />
      <div style={ROW}>
        <EdgeNum value={mar.left} accent={COLOR.boxMargin} />

        {/* Padding box — a wash of its own accent, dashed, rounded-8. */}
        <div style={{ ...COL, position: 'relative', gap: 16, padding: '7px 16px', background: COLOR.boxFill, border: `1px dashed ${COLOR.boxPadding}`, borderRadius: 8 }}>
          <span style={{ ...TAG_BASE, top: 5, left: 5, color: COLOR.boxPadding }}>padding</span>
          <EdgeNum value={pad.top} accent={COLOR.boxPadding} />
          <div style={ROW}>
            <EdgeNum value={pad.left} accent={COLOR.boxPadding} />
            {/* Content box — neutral: it is the element itself, not spacing around it. */}
            <div style={{ width: 104, height: 44, background: COLOR.surfaceHigh, border: `1px solid ${COLOR.borderStrong}`, borderRadius: 2, display: 'grid', placeItems: 'center' }}>
              {hasDims
                ? <CopyValue value={`${width}×${height}`} copyText={`${width}px × ${height}px`} style={{ fontFamily: FONT.mono, fontSize: 13, color: COLOR.foreground, lineHeight: 1 }} />
                : <span style={{ fontFamily: FONT.mono, fontSize: 13, color: COLOR.foregroundLabel }}>—</span>}
            </div>
            <EdgeNum value={pad.right} accent={COLOR.boxPadding} />
          </div>
          <EdgeNum value={pad.bottom} accent={COLOR.boxPadding} />
        </div>

        <EdgeNum value={mar.right} accent={COLOR.boxMargin} />
      </div>
      <EdgeNum value={mar.bottom} accent={COLOR.boxMargin} />
    </div>
  );
}

// One cell of the Display / Gap / Radius row. Two columns of ~136px, which is wide enough
// that `inline-flex` never hyphen-breaks and drags the grid onto a misaligned third row
// (audit C1). No stray check here: a 10px radius is a normal design-system value.
function LayoutCell({ label, value, stray, wide }) {
  // A wide cell takes the whole row and wraps rather than truncates — the values that ask
  // for it are phrases, not numbers, and a clipped constraint is worse than a second line.
  const valueStyle = {
    fontFamily: FONT.mono, fontSize: 16, fontWeight: 500, color: COLOR.foreground,
    lineHeight: '20px', display: 'block',
    ...(wide
      ? { overflowWrap: 'anywhere' }
      : { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }),
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, gridColumn: wide ? '1 / -1' : undefined }}>
      <span style={LABEL}>{label}</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0 }} title={stray ? 'Off the 4px grid' : undefined}>
        <CopyValue value={value} style={valueStyle} />
        {stray && <span style={{ width: 5, height: 5, borderRadius: '50%', backgroundColor: COLOR.warning, flexShrink: 0 }} />}
      </span>
    </div>
  );
}

// Layout is the box model plus a short row of cells — except on an image, where the
// preview above has already answered "how big" and `inspectShape` sends radius and margin
// as cells instead. Neither decision is made here; this file only draws what it is given.
function LayoutSection({ section }) {
  const { boxModel, cells } = section;

  return (
    <div>
      {boxModel && (
        <div style={{ padding: '4px 16px 0' }}>
          <BoxModel spacing={boxModel.spacing} dimensions={boxModel.dimensions} radius={boxModel.radius} />
        </div>
      )}

      {cells.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', padding: 16 }}>
          {cells.map((cell) => (
            <LayoutCell key={cell.key} label={cell.label} value={cell.value} stray={cell.stray} wide={cell.wide} />
          ))}
        </div>
      )}
    </div>
  );
}

export default LayoutSection;
