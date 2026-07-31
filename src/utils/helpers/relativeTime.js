// Compact relative time for comment threads — "now", "5m", "3h", "2d", "6w".
// Pure so it can be unit-tested; `now` is injectable.
//
// Deliberately coarse and abbreviated: these labels sit beside message text in a
// 280px card, where "2 minutes ago" would wrap and steal attention from the words.
// Anything older than a year degrades to "1y+" rather than growing unbounded.
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const YEAR = 365 * DAY;

export function relativeTime(at, now = Date.now()) {
  if (!at || typeof at !== 'number') return '';
  const delta = now - at;
  if (delta < 0) return 'now';            // clock skew across machines — don't show "-3h"
  if (delta < MINUTE) return 'now';
  if (delta < HOUR) return `${Math.floor(delta / MINUTE)}m`;
  if (delta < DAY) return `${Math.floor(delta / HOUR)}h`;
  if (delta < WEEK) return `${Math.floor(delta / DAY)}d`;
  if (delta < YEAR) return `${Math.floor(delta / WEEK)}w`;
  return '1y+';
}
