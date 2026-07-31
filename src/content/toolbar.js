// Floating toolbar (vanilla DOM, PAGE context — explicit hex, dark chrome, like the
// other overlays). The persistent hub: a drag grip, inspect / comment / measure
// modes, and a Changes chip. Layout follows the Figma design (node 2114:2257);
// colors are awwdits' own dark tokens (see COLORS). Icons are Tabler *filled*
// silhouettes. All behavior is delegated through callbacks; the content script owns
// the modes/state.
import { loadToolbarPos, saveToolbarPos } from './toolbarStorage.js';
import { clampToolbarPos, defaultToolbarPos } from './toolbarGeometry.js';
import { attachTooltip, destroyTooltip } from './tooltip.js';
import { COLORS, FONT, SHADOW, SIZE, ensureOverlayFonts } from './overlayTokens.js';

const BAR_ID = 'awwdits-toolbar';
const STYLE_ID = 'awwdits-toolbar-style';
const Z = 2147483646;

// Tabler filled icon silhouettes (verbatim paths from @tabler/icons). grip-vertical
// has no filled variant, so it stays outline. All use currentColor.
const SVG = {
  grip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" /><path d="M8 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" /><path d="M8 19a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" /><path d="M14 5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" /><path d="M14 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" /><path d="M14 19a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" /></svg>',
  inspect: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1a1 1 0 0 1 1 1v1.055a9.004 9.004 0 0 1 7.946 7.945h1.054a1 1 0 0 1 0 2h-1.055a9.004 9.004 0 0 1 -7.944 7.945l-.001 1.055a1 1 0 0 1 -2 0v-1.055a9.004 9.004 0 0 1 -7.945 -7.944l-1.055 -.001a1 1 0 0 1 0 -2h1.055a9.004 9.004 0 0 1 7.945 -7.945v-1.055a1 1 0 0 1 1 -1m0 4a7 7 0 1 0 0 14a7 7 0 0 0 0 -14m0 3a4 4 0 1 1 -4 4l.005 -.2a4 4 0 0 1 3.995 -3.8" /></svg>',
  comment: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18 3a4 4 0 0 1 4 4v8a4 4 0 0 1 -4 4h-4.724l-4.762 2.857a1 1 0 0 1 -1.508 -.743l-.006 -.114v-2h-1a4 4 0 0 1 -3.995 -3.8l-.005 -.2v-8a4 4 0 0 1 4 -4zm-4 9h-6a1 1 0 0 0 0 2h6a1 1 0 0 0 0 -2m2 -4h-8a1 1 0 1 0 0 2h8a1 1 0 0 0 0 -2" /></svg>',
  measure: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.707 3.293a1 1 0 0 1 .083 1.32l-.083 .094l-1.292 1.293h4.585a1 1 0 0 1 .117 1.993l-.117 .007h-4.585l1.292 1.293a1 1 0 0 1 .083 1.32l-.083 .094a1 1 0 0 1 -1.32 .083l-.094 -.083l-3 -3a1.008 1.008 0 0 1 -.097 -.112l-.071 -.11l-.054 -.114l-.035 -.105l-.025 -.118l-.007 -.058l-.004 -.09l.003 -.075l.017 -.126l.03 -.111l.044 -.111l.052 -.098l.064 -.092l.083 -.094l3 -3a1 1 0 0 1 1.414 0z" /><path d="M18.613 3.21l.094 .083l3 3a.927 .927 0 0 1 .097 .112l.071 .11l.054 .114l.035 .105l.03 .148l.006 .118l-.003 .075l-.017 .126l-.03 .111l-.044 .111l-.052 .098l-.074 .104l-.073 .082l-3 3a1 1 0 0 1 -1.497 -1.32l.083 -.094l1.292 -1.293h-4.585a1 1 0 0 1 -.117 -1.993l.117 -.007h4.585l-1.292 -1.293a1 1 0 0 1 -.083 -1.32l.083 -.094a1 1 0 0 1 1.32 -.083z" /><path d="M18 13h-12a3 3 0 0 0 -3 3v2a3 3 0 0 0 3 3h12a3 3 0 0 0 3 -3v-2a3 3 0 0 0 -3 -3z" /></svg>',
  x: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.707 5.293l5.293 5.292l5.293 -5.292a1 1 0 0 1 1.414 1.414l-5.292 5.293l5.292 5.293a1 1 0 0 1 -1.414 1.414l-5.293 -5.292l-5.293 5.292a1 1 0 1 1 -1.414 -1.414l5.292 -5.293l-5.292 -5.293a1 1 0 0 1 1.414 -1.414" /></svg>',
};

let bar = null, cb = {}, dragMove = null, dragUp = null;

// Keyboard focus. Inline styles can't express :focus-visible, and before this existed
// tabbing through the toolbar showed nothing at all — the controls are all `border:none`
// with no outline. Two rings: the inner one is the bar's own surface, so the outer ring
// reads whether the control underneath is transparent, hovered or engaged.
function ensureToolbarStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent =
    `#${BAR_ID} button:focus-visible,#${BAR_ID} [role="button"]:focus-visible{` +
      `outline:none;box-shadow:0 0 0 2px ${COLORS.bg},0 0 0 4px ${COLORS.focusRing};` +
      'position:relative;z-index:1}' +
    `#${BAR_ID} button::-moz-focus-inner{border:0}`;
  (document.head || document.documentElement).appendChild(s);
}

export function initToolbar(callbacks = {}) {
  cb = callbacks;
  if (bar) return handle();
  ensureOverlayFonts();
  ensureToolbarStyle();

  bar = document.createElement('div');
  bar.id = BAR_ID;
  // role=toolbar so assistive tech announces this as one control group rather than
  // seven loose buttons floating over the page.
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Awwdits');
  bar.style.cssText =
    `position:fixed;left:0;top:0;z-index:${Z};display:flex;align-items:center;gap:4px;box-sizing:border-box;` +
    `padding:6px 8px;border-radius:14px;background:${COLORS.bg};border:1px solid ${COLORS.border};` +
    `box-shadow:${SHADOW.toolbar};` +
    `font:${SIZE.base} ${FONT.sans};color:${COLORS.fg};user-select:none`;

  bar.appendChild(makeGrip());
  bar.appendChild(divider());

  const tools = document.createElement('div');
  tools.setAttribute('role', 'group');
  tools.style.cssText = 'display:flex;align-items:center;gap:2px';
  tools.appendChild(toolBtn('inspect', SVG.inspect, { label: 'Inspect', keys: ['⌘'], click: true }));
  tools.appendChild(toolBtn('comment', SVG.comment, { label: 'Comment', keys: ['⌘', '⇧'], click: true }));
  tools.appendChild(toolBtn('measure', SVG.measure, { label: 'Measure', keys: ['X'], click: true }));
  bar.appendChild(tools);

  bar.appendChild(divider());
  bar.appendChild(makeChip());
  // No Copy button here by design. Copying happens inside the changes popover, so you
  // open the list and see what you are sending before you send it — and because nothing
  // appears or disappears, the bar is a fixed width and no control ever shifts under the
  // pointer.
  bar.appendChild(divider());
  bar.appendChild(iconBtn(SVG.x, { label: 'Close', aria: 'Close awwdits' }, () => cb.onClose && cb.onClose()));

  document.body.appendChild(bar);
  positionInitial();
  // No tool is highlighted at rest — a tool lights up only when its mode is engaged.
  return handle();
}

// ---- pieces ----
function svgBox(markup, size = 20) {
  const s = document.createElement('span');
  s.style.cssText = `width:${size}px;height:${size}px;display:block;flex:none`;
  s.innerHTML = markup;
  return s;
}

// Resting icons use `label`, not `weak`. A tool icon carries a button label's whole
// meaning with no text beside it, so it is held to a label's contrast (5.77:1) rather
// than the icons-only floor (3.28:1), where it read as disabled.
function baseBtn() {
  const b = document.createElement('button');
  b.type = 'button';
  b.style.cssText =
    `width:40px;height:40px;border-radius:9px;border:none;background:transparent;color:${COLORS.label};` +
    'display:grid;place-items:center;cursor:pointer;position:relative;transition:background .12s,color .12s;flex:none';
  b.addEventListener('mouseenter', () => { if (!b.dataset.on) { b.style.background = COLORS.hover; b.style.color = COLORS.fg; } });
  b.addEventListener('mouseleave', () => { if (!b.dataset.on) { b.style.background = 'transparent'; b.style.color = COLORS.label; } });
  return b;
}
// aria-label for a11y + the custom (styled) tooltip in place of a native `title`.
function setTip(el, spec) { el.setAttribute('aria-label', spec.aria || spec.label); attachTooltip(el, spec); return el; }
function iconBtn(svg, spec, onClick) { const b = baseBtn(); setTip(b, spec); b.appendChild(svgBox(svg)); b.addEventListener('click', onClick); return b; }
// 20px, not 24: at 24 the rule ran nearly the full height of the row and still barely
// registered. Shorter and one step lighter reads as deliberate.
function divider() { const d = document.createElement('div'); d.style.cssText = `width:1px;height:20px;background:${COLORS.divider};flex:none;margin:0 2px`; return d; }

// aria-pressed is what tells a screen reader which mode is engaged — the fill alone is
// invisible to it. Kept in sync by setActiveTool.
function toolBtn(name, svg, spec) {
  const b = baseBtn(); setTip(b, spec); b.dataset.tool = name; b.appendChild(svgBox(svg));
  b.setAttribute('aria-pressed', 'false');
  const key = { inspect: 'onInspect', comment: 'onComment', measure: 'onMeasure' }[name];
  b.addEventListener('click', () => { const fn = cb[key]; if (fn) fn(); });
  return b;
}

// A button, not a div: the grip is the only way to move the toolbar, so it has to be
// reachable from the keyboard. Arrow keys nudge it; the pointer drag is unchanged.
function makeGrip() {
  const g = document.createElement('button');
  g.type = 'button';
  g.id = 'awwdits-toolbar-grip';
  setTip(g, { label: 'Drag to move', detail: 'Or focus it and use the arrow keys.' });
  g.style.cssText = `width:24px;height:40px;display:grid;place-items:center;cursor:grab;color:${COLORS.label};` +
    'flex:none;border:none;background:transparent;padding:0';
  g.appendChild(svgBox(SVG.grip));
  g.addEventListener('keydown', onGripKey);
  wireDrag(g);
  return g;
}

// Keyboard nudge, so moving the bar out of the way isn't pointer-only.
const NUDGE = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
function onGripKey(e) {
  const step = NUDGE[e.key];
  if (!step || !bar) return;
  e.preventDefault();
  const d = e.shiftKey ? 20 : 4;
  const p = clampToolbarPos(
    { x: parseInt(bar.style.left, 10) + step[0] * d, y: parseInt(bar.style.top, 10) + step[1] * d },
    { vw: window.innerWidth, vh: window.innerHeight },
    { w: bar.offsetWidth, h: bar.offsetHeight },
  );
  bar.style.left = p.x + 'px'; bar.style.top = p.y + 'px';
  saveToolbarPos(p);
}

// No leading glyph. The word is the label — an icon beside it was a third element saying
// the same thing the word and the count already say.
function makeChip() {
  const c = document.createElement('button');
  // No tooltip: the chip already shows its "Edits" label + count.
  c.type = 'button'; c.id = 'awwdits-changes-chip';
  c.setAttribute('aria-expanded', 'false');
  c.style.cssText =
    `display:flex;align-items:center;gap:8px;height:40px;padding:0 12px;border-radius:9px;` +
    `border:none;background:transparent;color:${COLORS.label};cursor:pointer;transition:background .12s,color .12s;flex:none`;
  const label = document.createElement('span');
  label.textContent = 'Edits';
  label.style.cssText = `font:${SIZE.base} ${FONT.display};letter-spacing:-.01em;color:${COLORS.fg}`;
  c.appendChild(label);
  const cnt = document.createElement('span');
  cnt.id = 'awwdits-changes-count';
  cnt.textContent = '0';
  cnt.style.cssText =
    `min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:${COLORS.badge};color:${COLORS.fg};` +
    `display:grid;place-items:center;font:${SIZE.sm} ${FONT.mono}`;
  c.appendChild(cnt);
  c.addEventListener('mouseenter', () => { if (!c.dataset.on) c.style.background = COLORS.hover; });
  c.addEventListener('mouseleave', () => { if (!c.dataset.on) c.style.background = 'transparent'; });
  c.addEventListener('click', () => cb.onToggleChanges && cb.onToggleChanges());
  return c;
}

// ---- drag ----
function wireDrag(grip) {
  let dragging = false, ox = 0, oy = 0, sx = 0, sy = 0;
  grip.addEventListener('mousedown', (e) => {
    dragging = true; const r = bar.getBoundingClientRect();
    sx = r.left; sy = r.top; ox = e.clientX; oy = e.clientY;
    grip.style.cursor = 'grabbing'; e.preventDefault(); e.stopPropagation();
  });
  dragMove = (e) => {
    if (!dragging) return;
    const size = { w: bar.offsetWidth, h: bar.offsetHeight };
    const vp = { vw: window.innerWidth, vh: window.innerHeight };
    const p = clampToolbarPos({ x: sx + (e.clientX - ox), y: sy + (e.clientY - oy) }, vp, size);
    bar.style.left = p.x + 'px'; bar.style.top = p.y + 'px';
  };
  dragUp = () => {
    if (!dragging) return; dragging = false; grip.style.cursor = 'grab';
    saveToolbarPos({ x: parseInt(bar.style.left, 10), y: parseInt(bar.style.top, 10) });
  };
  document.addEventListener('mousemove', dragMove);
  document.addEventListener('mouseup', dragUp);
}

function positionInitial() {
  const vp = { vw: window.innerWidth, vh: window.innerHeight };
  const size = { w: bar.offsetWidth || 360, h: bar.offsetHeight || 52 };
  const def = defaultToolbarPos(vp, size);
  bar.style.left = def.x + 'px'; bar.style.top = def.y + 'px';
  loadToolbarPos().then(saved => {
    if (!saved || !bar) return;
    const p = clampToolbarPos(saved, { vw: window.innerWidth, vh: window.innerHeight }, { w: bar.offsetWidth, h: bar.offsetHeight });
    bar.style.left = p.x + 'px'; bar.style.top = p.y + 'px';
  });
}

// ---- public handle ----
function setActiveTool(name) {
  if (!bar) return;
  bar.querySelectorAll('[data-tool]').forEach(b => {
    const on = b.dataset.tool === name;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) { b.dataset.on = '1'; b.style.background = COLORS.active; b.style.color = COLORS.fg; }
    else { delete b.dataset.on; b.style.background = 'transparent'; b.style.color = COLORS.label; }
  });
}
function setChangesCount(n) {
  const cnt = document.getElementById('awwdits-changes-count');
  if (cnt) cnt.textContent = String(n);
}
function setChipOpen(open) {
  const chip = document.getElementById('awwdits-changes-chip'); if (!chip) return;
  chip.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) { chip.dataset.on = '1'; chip.style.background = COLORS.active; }
  else { delete chip.dataset.on; chip.style.background = 'transparent'; }
}
function destroy() {
  if (dragMove) document.removeEventListener('mousemove', dragMove);
  if (dragUp) document.removeEventListener('mouseup', dragUp);
  dragMove = dragUp = null;
  destroyTooltip();
  const style = document.getElementById(STYLE_ID);
  if (style) style.remove();
  if (bar) { bar.remove(); bar = null; }
}
function handle() { return { el: bar, chipEl: document.getElementById('awwdits-changes-chip'), setActiveTool, setChangesCount, setChipOpen, destroy }; }

export { setActiveTool, setChangesCount, setChipOpen, destroy };
