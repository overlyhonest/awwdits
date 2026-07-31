import { describe, it, expect } from 'vitest';
import { relativeTime } from './relativeTime.js';

const NOW = 1_700_000_000_000;
const ago = (ms) => relativeTime(NOW - ms, NOW);

describe('relativeTime', () => {
  it('collapses anything under a minute to "now"', () => {
    expect(ago(0)).toBe('now');
    expect(ago(59_000)).toBe('now');
  });

  it('steps through minutes, hours, days, weeks', () => {
    expect(ago(60_000)).toBe('1m');
    expect(ago(59 * 60_000)).toBe('59m');
    expect(ago(60 * 60_000)).toBe('1h');
    expect(ago(23 * 3600_000)).toBe('23h');
    expect(ago(24 * 3600_000)).toBe('1d');
    expect(ago(6 * 86_400_000)).toBe('6d');
    expect(ago(7 * 86_400_000)).toBe('1w');
    expect(ago(51 * 7 * 86_400_000)).toBe('51w');
  });

  it('caps at "1y+"', () => {
    expect(ago(400 * 86_400_000)).toBe('1y+');
  });

  it('treats a future timestamp as "now" (clocks differ across machines)', () => {
    expect(relativeTime(NOW + 3_600_000, NOW)).toBe('now');
  });

  it('returns an empty string for a missing or non-numeric timestamp', () => {
    expect(relativeTime(undefined, NOW)).toBe('');
    expect(relativeTime(null, NOW)).toBe('');
    expect(relativeTime('yesterday', NOW)).toBe('');
    expect(relativeTime(0, NOW)).toBe('');
  });
});
