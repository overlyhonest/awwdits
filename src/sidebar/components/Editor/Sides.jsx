// One control for padding, margin and radius. They are the same shape of problem — a
// quantity with four sides — so they get the same control, which is what killed the
// nine-field cross that showed the same number for two different properties (audit A3)
// and the dashed connectors that rendered as 10px stubs.
//
// Linked is one field, because uniform is the common case and the common case should be
// one number. It writes the shorthand, so the change log gets one entry instead of four.
//
// Split is two rows of two — `T R / B L`, `TL TR / BL BR` — and the order is the shape's,
// not this file's. Four across does not fit: a Data/16 value plus its side letter will not
// go into a 320px column four times. The split values are Data/13 and carry no stepper: at
// 73px a 12px stepper plus its gap left 23px for the value, and "10px" did not fit.
// Dragging and the arrow keys are the real controls there.
import Field from './Field.jsx';
import { withUnit } from '../../../utils/helpers/dimensionHelpers.js';

/**
 * @param row       a `kind: 'sides'` row from editShape
 * @param linked    whether to draw one field or four — derived from the values, overridable
 *                  by the user for the one case the derivation cannot see: a uniform value
 *                  they want to split
 * @param wasOf     (property) => the value it replaced, or null
 * @param onCommit  (property, value) => apply
 */
export default function Sides({ row, linked, wasOf, onCommit }) {
  if (linked) {
    return (
      <Field
        kind="numeric"
        value={row.value}
        unit={row.unit}
        stepper
        was={wasOf?.(row.shorthand)}
        // The shorthand, not four long-hands: one entry in the change log, and one thing
        // for the developer on the other end to read.
        onCommit={(v) => onCommit(row.shorthand, withUnit(v, row.unit))}
      />
    );
  }

  const [a, b, c, d] = row.sides;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 0 }}>
      <SideRow pair={[a, b]} row={row} wasOf={wasOf} onCommit={onCommit} />
      <SideRow pair={[c, d]} row={row} wasOf={wasOf} onCommit={onCommit} />
    </div>
  );
}

function SideRow({ pair, row, wasOf, onCommit }) {
  return (
    <div style={{ display: 'flex', gap: 6, width: '100%' }}>
      {pair.map((side) => (
        <div key={side.key} style={{ flex: 1, minWidth: 0 }}>
          <Field
            kind="numeric"
            dense
            label={side.label}
            value={side.value}
            unit={row.unit}
            was={wasOf?.(side.property)}
            onCommit={(v) => onCommit(side.property, withUnit(v, row.unit))}
          />
        </div>
      ))}
    </div>
  );
}
