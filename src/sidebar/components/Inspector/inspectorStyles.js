// Shared text styles for the inspect detail panels, so every property label and
// value reads consistently. All values trace back to tokens.js.

import { FONT, COLOR } from '../redesign/tokens.js';

// Two text levels, which is all the canvas affords: below `foregroundLabel` (5.77:1)
// you hit the 4.5:1 AA floor almost immediately, so a third "annotation" tier would be
// too close to LABEL to see. Secondary meaning is carried by size, mono/sans, and
// strike-through instead of by a dimmer grey.

// Field labels (Width, Font size, Display, …). Mono, 13px — one panel-wide rule.
export const LABEL = {
  fontFamily: FONT.mono,
  fontSize: 13,
  fontWeight: 400,
  color: COLOR.foregroundLabel,
  lineHeight: '17px',
};

// Primary values (the data). Mono, 16px.
export const VALUE = {
  fontFamily: FONT.mono,
  fontSize: 16,
  fontWeight: 500,
  color: COLOR.foreground,
  lineHeight: '20px',
};

// WCAG contrast verdict → semantic tone. One place, so the two panels that show
// a ratio (ColorSection, EditorPanel) can never disagree.
//
// It takes the whole contrast object, not the bare ratio. Re-deriving a verdict from the
// ratio alone called a 15px/600 label at 3.12:1 "AA Large" and coloured it amber —
// borderline-acceptable, so a designer ships it. WCAG large text needs ≥24px, or ≥18.66px
// AND weight ≥700, and `checkContrast` has already measured both: it returns
// `grade: 'Fail'` in the same object the panel was ignoring. This is the one judgement the
// panel makes (D53), so it has to be the computed one.
export function contrastVerdict(contrast) {
  if (!contrast) return null;
  if (contrast.grade === 'AAA') return { label: 'AAA Pass', fg: COLOR.success, bg: COLOR.successMuted };
  if (contrast.grade === 'AA') {
    // A pass, but only via the large-text exemption — which is worth saying out loud.
    return contrast.isLargeText
      ? { label: 'AA Large', fg: COLOR.warning, bg: COLOR.warningMuted }
      : { label: 'AA Pass', fg: COLOR.success, bg: COLOR.successMuted };
  }
  return { label: 'Fail', fg: COLOR.danger, bg: COLOR.dangerMuted };
}
