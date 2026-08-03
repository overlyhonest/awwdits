import { PropRow } from './PropRow.jsx';

// What is drawn on the box — border, gradient, shadow, overflow, transform, opacity.
//
// Background, Border and Effects used to be three headers spending thirteen rows to carry
// four real values on an ordinary button: `Gradient none`, `Image none`, `Size auto`,
// `Position 0% 0%`, a width, a style and a colour on three separate lines. They are one
// idea, so they are one section, and `inspectShape` has already dropped everything that
// had nothing to say (D52).
//
// Radius does not come here. It is stated twice on purpose — spatially on the box-model
// corners and once as a Layout cell — and never a third time (audit B1, withdrawn).
function SurfaceSection({ section }) {
  return (
    <div style={{ paddingBottom: 10 }}>
      {section.rows.map((row) => <PropRow key={row.key} label={row.label} value={row.value} />)}
    </div>
  );
}

export default SurfaceSection;
