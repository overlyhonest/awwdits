import { describe, it, expect } from 'vitest';
import { scrubStep, stepValue, stepFor, parseLength, PX_PER_STEP } from './scrubStep.js';

describe('parseLength', () => {
  it('splits a length into number and unit', () => {
    expect(parseLength('16px')).toEqual({ number: 16, suffix: 'px' });
    expect(parseLength('-0.32em')).toEqual({ number: -0.32, suffix: 'em' });
    expect(parseLength('50%')).toEqual({ number: 50, suffix: '%' });
  });

  // A bare number is valid CSS for line-height, and the field says so by passing unit: null.
  it('takes the field unit when the value carries none', () => {
    expect(parseLength('1.5', null)).toEqual({ number: 1.5, suffix: '' });
    expect(parseLength('12', 'px')).toEqual({ number: 12, suffix: 'px' });
  });

  // `auto` is a real state of the page, not a bug — dragging from it has to start somewhere.
  it('starts an unparseable value at zero rather than NaN', () => {
    expect(parseLength('auto', 'px')).toEqual({ number: 0, suffix: 'px' });
    expect(parseLength('', 'px')).toEqual({ number: 0, suffix: 'px' });
    expect(parseLength('calc(100% - 4px)', 'px')).toEqual({ number: 0, suffix: 'px' });
  });
});

describe('stepFor', () => {
  it('is whole pixels for a px length and a tenth for a ratio', () => {
    expect(stepFor('px')).toBe(1);
    expect(stepFor('em')).toBe(0.1);
    expect(stepFor('')).toBe(0.1);
  });

  it('multiplies by ten under shift', () => {
    expect(stepFor('px', true)).toBe(10);
    expect(stepFor('em', true)).toBe(1);
  });

  // A type ramp is specified in hundredths of an em, not tenths.
  it('lets tracking override the default', () => {
    expect(stepFor('em', false, 0.01)).toBe(0.01);
    expect(stepFor('em', true, 0.01)).toBe(0.1);
  });
});

describe('stepValue', () => {
  it('adds and subtracts whole steps', () => {
    expect(stepValue('16px', 1)).toBe('17px');
    expect(stepValue('16px', -4)).toBe('12px');
  });

  // 0.1 × 3 is 0.30000000000000004, and nobody typed that.
  it('rounds to the step precision instead of leaking float error', () => {
    expect(stepValue('1.5', 3, null)).toBe('1.8');
    expect(stepValue('0em', 3, 'em', false, 0.01)).toBe('0.03em');
  });

  it('never prints negative zero', () => {
    expect(stepValue('1px', -1)).toBe('0px');
    expect(stepValue('0.1em', -1, 'em')).toBe('0em');
  });

  it('keeps the unit the value arrived with, not the field default', () => {
    expect(stepValue('50%', 1, 'px')).toBe('51%');
  });

  it('goes negative, because a margin can be', () => {
    expect(stepValue('0px', -8)).toBe('-8px');
  });
});

describe('scrubStep', () => {
  it('takes one step per PX_PER_STEP of drag', () => {
    expect(scrubStep('16px', PX_PER_STEP)).toBe('17px');
    expect(scrubStep('16px', PX_PER_STEP * 5)).toBe('21px');
    expect(scrubStep('16px', -PX_PER_STEP * 2)).toBe('14px');
  });

  // Truncated toward zero, so the value does not jump forward on a twitch.
  it('holds still until a full step of intent has been made', () => {
    expect(scrubStep('16px', PX_PER_STEP - 1)).toBe('16px');
    expect(scrubStep('16px', -(PX_PER_STEP - 1))).toBe('16px');
  });

  it('is symmetric — dragging back returns the value you started from', () => {
    const out = scrubStep('16px', PX_PER_STEP * 7);
    expect(scrubStep(out, -PX_PER_STEP * 7)).toBe('16px');
  });

  it('multiplies by ten under shift', () => {
    expect(scrubStep('16px', PX_PER_STEP * 3, 'px', true)).toBe('46px');
  });

  it('scrubs a unitless line-height in tenths', () => {
    expect(scrubStep('1.5', PX_PER_STEP * 2, null)).toBe('1.7');
  });

  it('scrubs tracking in hundredths of an em', () => {
    expect(scrubStep('0.01em', PX_PER_STEP * 2, 'em', false, 0.01)).toBe('0.03em');
  });
});
