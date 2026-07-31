import { describe, it, expect } from 'vitest';
import { pathToSelector, textMatchesSnippet, anchorRef, anchorAccepts } from './domPath.js';

describe('pathToSelector', () => {
  it('builds a unique nth-child path from body', () => {
    expect(pathToSelector([{ tag: 'div', index: 0 }, { tag: 'button', index: 2 }]))
      .toBe('body > div:nth-child(1) > button:nth-child(3)');
  });

  it('returns an empty string for a missing or empty path', () => {
    expect(pathToSelector([])).toBe('');
    expect(pathToSelector(undefined)).toBe('');
  });
});

describe('textMatchesSnippet', () => {
  it('accepts an exact match', () => {
    expect(textMatchesSnippet('Start free trial', 'Start free trial')).toBe(true);
  });

  it('accepts a truncated snippet inside a longer element text', () => {
    expect(textMatchesSnippet('Start free trial — no card needed', 'Start free trial')).toBe(true);
  });

  it('accepts the reverse, since capture truncates', () => {
    expect(textMatchesSnippet('Start free', 'Start free trial — no card needed')).toBe(true);
  });

  it('ignores whitespace and case differences between renders', () => {
    expect(textMatchesSnippet('  START   FREE\n TRIAL ', 'Start free trial')).toBe(true);
  });

  it('rejects an outright different element', () => {
    expect(textMatchesSnippet('Log in', 'Start free trial')).toBe(false);
  });

  it('passes when there is no snippet to check against', () => {
    expect(textMatchesSnippet('anything', '')).toBe(true);
    expect(textMatchesSnippet('anything', undefined)).toBe(true);
  });

  it('rejects an empty element when a snippet was expected', () => {
    expect(textMatchesSnippet('', 'Start free trial')).toBe(false);
  });
});

describe('anchorRef', () => {
  const path = [{ tag: 'button', index: 2 }];

  it('reads the snippet out of a note record', () => {
    const rec = { selector: '.btn', path, received: true, context: { locator: { text: 'Create new app' } } };
    expect(anchorRef(rec)).toEqual({ selector: '.btn', path, received: true, snippet: 'Create new app' });
  });

  it('reads the snippet off a flattened pin entry', () => {
    const entry = { selector: '.btn', path, received: true, snippet: 'Create new app' };
    expect(anchorRef(entry).snippet).toBe('Create new app');
  });

  it('yields an empty snippet when there is no context at all', () => {
    expect(anchorRef({ selector: '.btn', path }).snippet).toBe('');
  });

  it('normalizes a missing path to an array and missing received to false', () => {
    expect(anchorRef({ selector: '.btn' })).toEqual({ selector: '.btn', path: [], received: false, snippet: '' });
    expect(anchorRef(undefined)).toEqual({ selector: '', path: [], received: false, snippet: '' });
  });
});

describe('anchorAccepts', () => {
  it('rejects an imported note whose element no longer carries its text', () => {
    expect(anchorAccepts({ received: true, snippet: 'Create new app' }, 'Something else')).toBe(false);
  });

  it('accepts an imported note when the text still matches', () => {
    expect(anchorAccepts({ received: true, snippet: 'Create new app' }, 'Create new app')).toBe(true);
  });

  // The snippet gate is for imports only. Your own comment's text changing is you editing
  // the page, not a wrong match — gating on it would orphan your notes as you work.
  it('accepts a LOCAL note even when the text no longer matches', () => {
    expect(anchorAccepts({ received: false, snippet: 'Create new app' }, 'Something else')).toBe(true);
  });

  // An icon button, a spacer, an empty container: nothing was captured, so there is
  // nothing to verify and placement rests entirely on the strict lookup.
  it('accepts an imported note that had no text to capture', () => {
    expect(anchorAccepts({ received: true, snippet: '' }, '')).toBe(true);
  });
});
