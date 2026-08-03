// The specimen page — every element type the panel has to read, with both modes beside it.
//
// It renders the REAL components over the REAL extractor: each specimen below is an actual
// DOM element on this page, and its panel data comes from `extractElementStyles` reading it
// with `getComputedStyle`, exactly as the content script does. Nothing here is a fixture, a
// mock or a re-typed value, which is the whole point — a specimen page that carries its own
// copy of the data is a second source of truth, and it starts lying the day after it is
// written. The changed state is derived too (`sampleEdits`), for the same reason.
//
// It is also the only place the two modes are seen together. Inspect and Edit answer
// different questions about the same element; `modeDiff` names every place their answers
// differ, so a difference has to be one somebody chose.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/sidebar/tokens.css';
import '../src/sidebar/styles.css';
import './stage.css';
import InspectorPanel from '../src/sidebar/components/Inspector/InspectorPanel.jsx';
import EditorPanel from '../src/sidebar/components/Editor/EditorPanel.jsx';
import { COLOR, FONT } from '../src/sidebar/components/redesign/tokens.js';
import { extractElementStyles } from '../src/utils/extractors/styleExtractor.js';
import { checkContrast } from '../src/utils/analyzers/contrastChecker.js';
import { hasOwnText } from '../src/utils/helpers/elementText.js';
import { modeDiff } from './modeDiff.js';
import { sampleEdits } from './sampleEdits.js';
import { SPECIMENS, EDGE_CASES } from './cases.jsx';

const GROUPS = [
  { id: 'types', label: 'Twelve element types', items: SPECIMENS },
  {
    id: 'edges', label: 'Edge cases', items: EDGE_CASES,
    note: 'The happy path is the easy half. One of something and many; text long enough to truncate; a number at two digits and at four; a group with nothing in it.',
  },
];
const ALL = GROUPS.flatMap((g) => g.items);

// ── One specimen ────────────────────────────────────────────────────────────────────────
function Specimen({ spec, show, onVisible }) {
  const stageRef = useRef(null);
  const sectionRef = useRef(null);
  const [data, setData] = useState(null);
  const [changed, setChanged] = useState(false);

  // Read the element the way the content script does — after layout, off the live DOM.
  useLayoutEffect(() => {
    const read = () => {
      const el = spec.pick(stageRef.current);
      if (!el) return;
      setData({ styles: extractElementStyles(el), contrast: hasOwnText(el) ? checkContrast(el) : null });
    };
    read();
    // An image has no natural size until it decodes, and Rendered vs Source is the whole
    // point of that specimen — so read it again once the page has settled.
    window.addEventListener('load', read);
    return () => window.removeEventListener('load', read);
  }, [spec]);

  // Which specimen the index highlights. Keyed off what is actually on screen rather than
  // off scroll arithmetic, so it stays right when a section is collapsed and the page
  // reflows under the reader.
  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && onVisible(spec.key),
      { rootMargin: '-20% 0px -70% 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [spec.key, onVisible]);

  const edits = useMemo(() => (changed && data ? sampleEdits(data.styles) : []), [changed, data]);
  const diff = useMemo(() => (data ? modeDiff(data.styles, data.contrast) : null), [data]);

  return (
    <section ref={sectionRef} id={spec.key} style={S.specimen}>
      <div style={S.caption}>
        <div style={S.captionHead}>
          <h2 style={S.title}>{spec.title}</h2>
          <label style={S.switch}>
            <input type="checkbox" checked={changed} onChange={(e) => setChanged(e.target.checked)} />
            show as changed
          </label>
        </div>
        <p style={S.note}>{spec.note}</p>
        {diff && <Diff diff={diff} />}
      </div>

      <div style={S.row}>
        {show.page && (
          <Column label="On the page">
            <div className="stage" ref={stageRef}>{spec.render()}</div>
          </Column>
        )}
        {/* The stage always renders — it is the thing being measured. Hiding it means
            moving it out of sight, never unmounting it, or the panels lose their subject. */}
        {!show.page && <div ref={stageRef} style={S.offscreen}>{spec.render()}</div>}

        {show.inspect && (
          <Column label="Inspect · reads">
            <div style={S.panel}>{data && <InspectorPanel data={data} />}</div>
          </Column>
        )}
        {show.edit && (
          <Column label={changed ? 'Edit · changed' : 'Edit · changes'}>
            <div style={S.panel}>
              {data && (
                <EditorPanel data={data} edits={edits} onApplyStyle={() => {}} onApplyText={() => {}} />
              )}
            </div>
          </Column>
        )}
      </div>
    </section>
  );
}

function Column({ label, children }) {
  return (
    <div>
      <div style={S.columnLabel}>{label}</div>
      {children}
    </div>
  );
}

// ── The disagreement, stated ────────────────────────────────────────────────────────────
function Diff({ diff }) {
  const renamed = diff.sections.filter((s) => s.renamed);
  const rows = diff.sections.filter((s) => s.inspectOnly.length || s.editOnly.length);

  return (
    <div style={S.diff}>
      <div style={S.diffHead}>
        <span>Inspect {diff.counts.inspect}</span>
        <span style={{ color: COLOR.foregroundSubtle }}>·</span>
        <span>Edit {diff.counts.edit}</span>
      </div>
      {renamed.map((s) => (
        <p key={s.id} style={{ ...S.diffLine, color: COLOR.warning }}>
          named <b>{s.inspectLabel}</b> in Inspect and <b>{s.editLabel}</b> in Edit
        </p>
      ))}
      {rows.map((s) => (
        <p key={s.id} style={S.diffLine}>
          <span style={S.diffSection}>{s.editLabel || s.inspectLabel}</span>
          {!!s.inspectOnly.length && <> read only: {s.inspectOnly.join(', ')}</>}
          {!!s.inspectOnly.length && !!s.editOnly.length && <span style={{ color: COLOR.foregroundSubtle }}> · </span>}
          {!!s.editOnly.length && <> editable only: {s.editOnly.join(', ')}</>}
        </p>
      ))}
    </div>
  );
}

// ── The index ───────────────────────────────────────────────────────────────────────────
function Index({ current }) {
  return (
    <nav style={S.index}>
      {GROUPS.map((group) => (
        <div key={group.id} style={{ marginBottom: 20 }}>
          <div style={S.indexGroup}>{group.label}</div>
          {group.items.map((spec) => {
            const active = current === spec.key;
            return (
              <a
                key={spec.key}
                href={`#${spec.key}`}
                style={{ ...S.indexItem, color: active ? COLOR.foreground : COLOR.foregroundMuted }}
              >
                <span style={{ ...S.indexMark, opacity: active ? 1 : 0 }} />
                {spec.title}
              </a>
            );
          })}
        </div>
      ))}
      <div style={S.indexFoot}>{ALL.length} specimens</div>
    </nav>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────────────────
const COLUMNS = [
  { key: 'page', label: 'Page' },
  { key: 'inspect', label: 'Inspect' },
  { key: 'edit', label: 'Edit' },
];

function App() {
  const [show, setShow] = useState({ page: true, inspect: true, edit: true });
  const [current, setCurrent] = useState(ALL[0].key);

  // Never all three off — an empty page is not a view, it is a dead end.
  const toggle = (key) => setShow((prev) => {
    const next = { ...prev, [key]: !prev[key] };
    return Object.values(next).some(Boolean) ? next : prev;
  });

  return (
    <div style={S.page}>
      <Index current={current} />

      <main style={S.main}>
        <header style={S.head}>
          <h1 style={S.h1}>awwdits · specimens</h1>
          <p style={S.lede}>
            Every element type the awwditing panel has to read, with both modes beside it. The
            elements are real and the panels are the shipped components reading them through
            the real extractor — so this page cannot drift from the product without breaking.
          </p>
          <p style={S.lede}>
            The panels are live. Collapse a section, drag a number, split a padding: nothing
            reaches a page, but everything behaves.
          </p>
        </header>

        <div style={S.bar}>
          <span style={S.barLabel}>Show</span>
          {COLUMNS.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => toggle(c.key)}
              aria-pressed={show[c.key]}
              style={{ ...S.chip, ...(show[c.key] ? S.chipOn : null) }}
            >
              {c.label}
            </button>
          ))}
        </div>

        {GROUPS.map((group) => (
          <div key={group.id}>
            <h2 style={S.divider}>{group.label}</h2>
            {group.note && <p style={{ ...S.lede, maxWidth: 620, marginBottom: 8 }}>{group.note}</p>}
            {group.items.map((spec) => (
              <Specimen key={spec.key} spec={spec} show={show} onVisible={setCurrent} />
            ))}
          </div>
        ))}
      </main>
    </div>
  );
}

const S = {
  page: {
    display: 'flex', alignItems: 'flex-start', gap: 40,
    background: '#232326', minHeight: '100vh', padding: '48px 40px 160px',
    fontFamily: FONT.sans, WebkitFontSmoothing: 'antialiased',
  },
  index: {
    position: 'sticky', top: 48, width: 190, flexShrink: 0,
    maxHeight: 'calc(100vh - 96px)', overflowY: 'auto',
  },
  indexGroup: {
    fontFamily: FONT.display, fontSize: 11, color: COLOR.foregroundLabel,
    marginBottom: 8, paddingLeft: 14,
  },
  indexItem: {
    display: 'flex', alignItems: 'center', gap: 6,
    fontFamily: FONT.mono, fontSize: 12, lineHeight: '22px',
    textDecoration: 'none', paddingLeft: 4,
  },
  indexMark: {
    width: 4, height: 4, borderRadius: '50%', flexShrink: 0,
    background: COLOR.foreground, transition: 'opacity 120ms cubic-bezier(0.2, 0, 0, 1)',
  },
  indexFoot: { fontFamily: FONT.mono, fontSize: 11, color: COLOR.foregroundSubtle, paddingLeft: 14 },
  main: { flex: 1, minWidth: 0 },
  head: { maxWidth: 620, marginBottom: 28 },
  h1: { fontFamily: FONT.display, fontSize: 24, color: COLOR.foreground, margin: '0 0 16px' },
  lede: { fontSize: 14, lineHeight: 1.55, color: COLOR.foregroundLabel, margin: '0 0 10px' },
  bar: {
    position: 'sticky', top: 0, zIndex: 2,
    display: 'flex', alignItems: 'center', gap: 6,
    padding: '12px 0', background: '#232326',
  },
  barLabel: { fontFamily: FONT.mono, fontSize: 11, color: COLOR.foregroundMuted, marginRight: 4 },
  chip: {
    fontFamily: FONT.mono, fontSize: 12, padding: '4px 10px', borderRadius: 999,
    border: `1px solid ${COLOR.border}`, background: 'transparent',
    color: COLOR.foregroundMuted, cursor: 'pointer',
    transition: 'background 100ms cubic-bezier(0.2, 0, 0, 1), color 100ms cubic-bezier(0.2, 0, 0, 1)',
  },
  chipOn: { background: COLOR.surfaceHigh, color: COLOR.foreground, borderColor: 'transparent' },
  divider: {
    fontFamily: FONT.display, fontSize: 13, color: COLOR.foregroundLabel,
    borderTop: `1px solid ${COLOR.border}`, paddingTop: 16, margin: '32px 0 8px',
  },
  specimen: { padding: '28px 0', borderBottom: `1px solid ${COLOR.border}`, scrollMarginTop: 60 },
  caption: { maxWidth: 660, marginBottom: 16 },
  captionHead: { display: 'flex', alignItems: 'baseline', gap: 16, marginBottom: 6 },
  title: { fontFamily: FONT.mono, fontSize: 15, color: COLOR.foreground, margin: 0 },
  switch: {
    display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer',
    fontFamily: FONT.mono, fontSize: 11, color: COLOR.foregroundMuted,
  },
  note: { fontSize: 13, lineHeight: 1.5, color: COLOR.foregroundMuted, margin: 0 },
  diff: {
    marginTop: 12, paddingLeft: 12, borderLeft: `1px solid ${COLOR.border}`,
    fontFamily: FONT.mono, fontSize: 11, lineHeight: '18px',
  },
  diffHead: { display: 'flex', gap: 6, color: COLOR.foregroundLabel, marginBottom: 2 },
  diffLine: { margin: 0, color: COLOR.foregroundMuted },
  diffSection: { color: COLOR.foregroundLabel, marginRight: 6 },
  row: { display: 'flex', gap: 24, alignItems: 'flex-start', flexWrap: 'wrap' },
  columnLabel: { fontFamily: FONT.mono, fontSize: 11, color: COLOR.foregroundMuted, marginBottom: 8, height: 14 },
  panel: {
    width: 320, background: COLOR.background, border: `1px solid ${COLOR.border}`,
    borderRadius: 14, overflow: 'hidden', fontFamily: FONT.mono,
    boxShadow: '0 26px 64px -18px rgba(0,0,0,0.85)',
  },
  // Measurable but out of the way: `display: none` would give every computed value zero.
  offscreen: { position: 'absolute', left: -10000, top: 0, width: 300 },
};

createRoot(document.getElementById('root')).render(<App />);
