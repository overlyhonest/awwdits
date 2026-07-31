import { describe, it, expect } from 'vitest';
import { describeNote } from './describeNote.js';

const path = [{ tag: 'div', index: 1 }, { tag: 'button', index: 2 }];
const full = {
  selector: 'button.btn.primary',
  path,
  context: {
    locator: {
      text: 'Create new app',
      hook: { kind: 'data-testid', value: 'create-app-btn' },
      component: { name: 'AppCard', source: { file: 'AppCard.jsx', line: 42 } },
    },
  },
};

describe('describeNote', () => {
  it('names every part of a fully-captured note', () => {
    expect(describeNote(full)).toEqual({
      tag: 'button',
      text: 'Create new app',
      component: { name: 'AppCard', file: 'AppCard.jsx', line: 42 },
      hook: { kind: 'data-testid', value: 'create-app-btn' },
      selector: 'button.btn.primary',
      known: true,
    });
  });

  it('takes the tag from the path, which is exact', () => {
    expect(describeNote({ selector: '.wrapper', path }).tag).toBe('button');
  });

  it('falls back to the selector head when there is no path', () => {
    expect(describeNote({ selector: 'button.btn.primary', path: [] }).tag).toBe('button');
    expect(describeNote({ selector: 'section' }).tag).toBe('section');
  });

  // buildSelector returns a BARE `#id` for any element with an id — there is no tag to read.
  it('yields no tag for an id-only selector', () => {
    expect(describeNote({ selector: '#create-app', path: [] }).tag).toBe(null);
  });

  // Production React builds (and React 19) have no _debugSource.
  it('keeps the component name when there is no source', () => {
    const rec = { selector: 'button', context: { locator: { component: { name: 'AppCard', source: null } } } };
    expect(describeNote(rec).component).toEqual({ name: 'AppCard', file: null, line: null });
  });

  it('keeps the file when the line is missing', () => {
    const rec = { selector: 'button', context: { locator: { component: { name: 'AppCard', source: { file: 'AppCard.jsx', line: null } } } } };
    expect(describeNote(rec).component).toEqual({ name: 'AppCard', file: 'AppCard.jsx', line: null });
  });

  // The payload clips text to a length but never trims it.
  it('rejects whitespace-only text and collapses the rest', () => {
    expect(describeNote({ context: { locator: { text: '   \n ' } } }).text).toBe(null);
    expect(describeNote({ context: { locator: { text: ' Create   new\napp ' } } }).text).toBe('Create new app');
  });

  it('drops a hook with no value', () => {
    expect(describeNote({ context: { locator: { hook: { kind: 'id', value: '' } } } }).hook).toBe(null);
  });

  it('reports known:false when nothing survived, so the caller shows the raw selector', () => {
    expect(describeNote({ selector: '#create-app', path: [] })).toEqual({
      tag: null, text: null, component: null, hook: null, selector: '#create-app', known: false,
    });
  });

  // "section" tells a reader less than "section.activity-panel" does. A tag on its own is
  // not a description, so the caller keeps showing the selector.
  it('does not count a bare tag as knowing anything', () => {
    const d = describeNote({ selector: 'button.btn', path });
    expect(d).toEqual({ tag: 'button', text: null, component: null, hook: null, selector: 'button.btn', known: false });
  });

  it('counts a tag as a description once there is text beside it', () => {
    expect(describeNote({ selector: 'button.btn', path, context: { locator: { text: 'Save' } } }).known).toBe(true);
  });

  it('survives being handed nothing', () => {
    expect(describeNote(undefined).known).toBe(false);
    expect(describeNote(undefined).selector).toBe('');
  });
});
