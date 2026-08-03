// Dragging a number sideways to change it — the arithmetic half, which is the half a test
// can reach. The event wiring (pointer capture, the movement threshold, the cursor) lives
// in `Field.jsx` and is verified in a harness (D19, D20).
//
// Why this exists at all: a 22×15px chevron was the only route to changing padding, which
// is the edit screen's main job. The toolbar grip already drags (D29), so the product
// already speaks it — the steppers stay for people who want them, they just stop being the
// only way in.

/**
 * How far you drag for one step. Four pixels, not one: at 1:1 a hand-sized flick crossed
 * 200px of a 320px panel and blew a 16px font size past 200px, and the value stopped
 * reading as something you were placing.
 */
export const PX_PER_STEP = 4;

// Units whose interesting increment is a fraction. A length in px is a whole number of
// pixels; an em, a rem or a bare line-height ratio is not.
const DECIMAL_UNITS = new Set(['', 'em', 'rem', 'ex', 'ch', 'lh', 'vw', 'vh', 'vmin', 'vmax']);

/**
 * Split a CSS length into the number and whatever trails it.
 *
 * A value that does not parse — `auto`, `min-content`, an empty field — is a real state of
 * the page, not a bug, and dragging from it has to start somewhere: it starts at 0 and
 * takes the field's own unit, so the first drag on an `auto` width produces `4px` rather
 * than `NaNpx`.
 */
export function parseLength(value, unit = 'px') {
  const raw = String(value ?? '').trim();
  const match = raw.match(/^(-?(?:\d+\.?\d*|\.\d+))\s*([a-z%]*)$/i);
  if (!match) return { number: 0, suffix: unit ?? '' };
  return { number: parseFloat(match[1]), suffix: match[2] || (unit ?? '') };
}

/**
 * The increment for one step. `⇧` multiplies by ten — the same accelerator every design
 * tool uses, so it is not something to learn here.
 *
 * `override` is how tracking gets 0.01 instead of 0.1: em is a decimal unit, but a
 * hundredth is the granularity a type ramp is actually specified at.
 */
export function stepFor(unit, shift = false, override = null) {
  const base = override ?? (DECIMAL_UNITS.has(String(unit ?? '').toLowerCase()) ? 0.1 : 1);
  return shift ? base * 10 : base;
}

/**
 * Move a value by whole steps. Rounded to the step's own precision, because 0.1 × 3 is
 * 0.30000000000000004 in IEEE 754 and a font size of `1.5000000000000002em` is a value no
 * one typed and no one can read.
 */
export function stepValue(startValue, steps, unit = 'px', shift = false, override = null) {
  const { number, suffix } = parseLength(startValue, unit);
  const step = stepFor(suffix, shift, override);
  const next = number + steps * step;
  return format(next, step, suffix);
}

/**
 * The drag itself: horizontal distance in, a new value out.
 *
 * Truncated toward zero rather than rounded, so the value does not flip a step forward the
 * instant the pointer twitches — the first step lands after a full `PX_PER_STEP` of intent
 * in one direction.
 */
export function scrubStep(startValue, dx, unit = 'px', shift = false, override = null) {
  return stepValue(startValue, Math.trunc(dx / PX_PER_STEP), unit, shift, override);
}

function format(n, step, suffix) {
  const decimals = decimalsOf(step);
  const rounded = decimals ? parseFloat(n.toFixed(decimals)) : Math.round(n);
  // `-0` prints as "-0", which reads as a different number from the 0 beside it.
  return `${rounded === 0 ? 0 : rounded}${suffix}`;
}

function decimalsOf(step) {
  const s = String(step);
  const dot = s.indexOf('.');
  return dot === -1 ? 0 : s.length - dot - 1;
}
