import { FONT, COLOR } from '../redesign/tokens.js';
import { IconChevronDown } from '../redesign/icons.jsx';
import { inspectShape } from '../../inspect/inspectShape.js';
import LayoutSection from './LayoutSection.jsx';
import TypographyProperties from './TypographyProperties.jsx';
import ColorSection from './ColorSection.jsx';
import ImageSection from './ImageSection.jsx';
import SurfaceSection from './SurfaceSection.jsx';

const BODIES = {
  image: ImageSection,
  layout: LayoutSection,
  typography: TypographyProperties,
  color: ColorSection,
  surface: SurfaceSection,
};

// The panel draws the shape it is handed and decides nothing. Which sections exist, which
// rows are in them, and whether the element owns its text are all answered once, in
// `inspectShape` — the only part of this surface a test can reach (D19), and the reason a
// section's visibility can no longer drift apart from its contents (D52).
function InspectorPanel({ data }) {
  // InspectZone only mounts this with a real selection, so an empty state here is
  // unreachable — guard defensively and bail rather than ship dead UI.
  if (!data) return null;

  const { sections } = inspectShape(data.styles, data.contrast);

  return (
    <div>
      {sections.map((section, i) => {
        const Body = BODIES[section.id];
        return (
          <div
            key={section.id}
            style={i < sections.length - 1 ? { borderBottom: `1px solid ${COLOR.border}` } : undefined}
          >
            <SectionHeader>{section.label}</SectionHeader>
            <Body section={section} />
          </div>
        );
      })}
    </div>
  );
}

/**
 * The chevron, the changed dot and the row count are all optional and default OFF, so
 * Inspect — which is settled — is untouched by Edit turning them on.
 *
 * @param collapsible draw a chevron and make the whole header a button
 * @param collapsed   which way the chevron points, and what it says it will do
 * @param changed     a dot beside the title: something in here is no longer the page's own
 * @param count       how many rows the section holds. A closed section carries it, so
 *                    collapsing one is never hiding an unknown quantity
 */
export function SectionHeader({ children, collapsible = false, collapsed = false, onToggle, changed = false, count = null }) {
  const inner = (
    <>
      {collapsible && (
        // One glyph, rotated. Tabler ships no `chevron-up` fill and the outline family is
        // the documented exception; rotating the down chevron also means the direction
        // change IS the motion that explains what happened (D60).
        <IconChevronDown
          size={12}
          stroke={2.5}
          style={{
            flexShrink: 0,
            color: COLOR.foregroundLabel,
            transform: collapsed ? 'rotate(-90deg)' : 'none',
            transition: 'transform 120ms cubic-bezier(0.2, 0, 0, 1)',
          }}
        />
      )}
      {/* Section titles (Layout, Typography, Color, …) sit at label weight, matching the
          field labels in inspectorStyles.js — the heading is furniture, the values are
          the content. Sentence case, because an uppercase letterspaced micro-label is a
          house style nobody asked for (D41). Shared with the edit screen, which imports
          this, so a section is named identically in both modes. */}
      <span style={{
        fontFamily: FONT.display,
        fontSize: 12,
        fontWeight: 400,
        color: COLOR.foregroundLabel,
        lineHeight: 'normal',
      }}>
        {children}
      </span>
      {changed && (
        <span
          aria-hidden
          style={{ width: 5, height: 5, borderRadius: '50%', background: COLOR.foreground, flexShrink: 0 }}
        />
      )}
      <span style={{ flex: 1 }} />
      {count != null && (
        <span style={{ fontFamily: FONT.mono, fontSize: 12, color: COLOR.foregroundMuted, lineHeight: 'normal', flexShrink: 0 }}>
          {count}
        </span>
      )}
    </>
  );

  const frame = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    height: 40,
    padding: '0 10px 0 16px',
    boxSizing: 'border-box',
  };

  if (!collapsible) return <div style={frame}>{inner}</div>;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={!collapsed}
      className="awd-nav"
      style={{ ...frame, background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' }}
    >
      {inner}
    </button>
  );
}

export default InspectorPanel;
