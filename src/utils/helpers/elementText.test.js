import { describe, it, expect } from 'vitest';
import { hasOwnText, textChannel } from './elementText.js';

// The DOM contract hasOwnText reads: nodeType 3 = text node, 1 = element node.
const textNode = (s) => ({ nodeType: 3, textContent: s });
const elementNode = () => ({ nodeType: 1 });

describe('hasOwnText', () => {
  it('is true for an element that renders its own text', () => {
    expect(hasOwnText({ childNodes: [textNode('Hello')] })).toBe(true);
  });

  it('is false for a container whose text lives only in child elements', () => {
    // The bug: <div><span>text</span></div> — textContent is truthy, but the div
    // renders no text of its own.
    expect(hasOwnText({ childNodes: [elementNode(), elementNode()] })).toBe(false);
  });

  it('is true for mixed content — own text alongside child elements', () => {
    // <p>Some <a>link</a> text</p> is a real text element; the leaf check would drop it.
    expect(hasOwnText({ childNodes: [textNode('Some '), elementNode(), textNode(' text')] })).toBe(true);
  });

  it('ignores whitespace-only text between child elements', () => {
    expect(hasOwnText({ childNodes: [textNode('\n  '), elementNode(), textNode('\n')] })).toBe(false);
  });

  it('is false for an empty element and for nullish input', () => {
    expect(hasOwnText({ childNodes: [] })).toBe(false);
    expect(hasOwnText(null)).toBe(false);
    expect(hasOwnText(undefined)).toBe(false);
  });
});

// D54. A form control has no child nodes, so the direct-text-node rule said false on the
// element whose whole job is displaying text — and Typography, the text swatch and the
// contrast verdict all disappeared with it.
describe('hasOwnText — form controls (D54)', () => {
  const control = (tag) => ({ tagName: tag, childNodes: [] });

  it('is true for input, textarea and select even with no child nodes', () => {
    expect(hasOwnText(control('INPUT'))).toBe(true);
    expect(hasOwnText(control('TEXTAREA'))).toBe(true);
    expect(hasOwnText(control('SELECT'))).toBe(true);
  });

  it('does not extend the clause to other empty elements', () => {
    expect(hasOwnText(control('DIV'))).toBe(false);
    expect(hasOwnText(control('IMG'))).toBe(false);
  });
});

// D2 / D25a. An <input>'s words live in `value` and `placeholder`, so a text edit has to
// know which property to write — and, more importantly, when to refuse.
describe('textChannel', () => {
  it('writes an ordinary leaf through textContent', () => {
    expect(textChannel('p', 'text', 0)).toBe('textContent');
  });

  // Setting textContent on an element with children deletes them, and there is no undo on
  // someone else's page.
  it('refuses an element that has children', () => {
    expect(textChannel('div', 'text', 2)).toBe(null);
  });

  it('writes a form control through value', () => {
    expect(textChannel('input', 'text', 0)).toBe('value');
    expect(textChannel('textarea', 'text', 0)).toBe('value');
  });

  it('brings the placeholder into reach, but only where one exists', () => {
    expect(textChannel('input', 'placeholder', 0)).toBe('placeholder');
    expect(textChannel('p', 'placeholder', 0)).toBe(null);
  });

  // A <select> displays text it does not own — its words belong to its options, and
  // writing `value` would pick a different one rather than change any copy.
  it('refuses a select', () => {
    expect(textChannel('select', 'text', 0)).toBe(null);
    expect(textChannel('select', 'placeholder', 0)).toBe(null);
  });

  it('defaults to the text channel when no field is named', () => {
    expect(textChannel('span')).toBe('textContent');
  });
});
