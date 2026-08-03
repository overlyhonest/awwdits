// The specimens themselves — real markup, nothing else.
//
// `pick` names the element inside the stage the panels are pointed at, because what a
// designer clicks is not always the outermost box. `note` says what the specimen is FOR:
// a case with no reason to exist is a case nobody maintains.
//
// Styles live in `stage.css` and are deliberately unlike awwdits' own — the panel has to
// read something it did not author, and a specimen dressed in the product's own tokens
// would never test that.

const AVATAR = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
     <rect width="96" height="96" fill="#1a73e8"/>
     <circle cx="48" cy="38" r="16" fill="#a8c7fa"/>
     <path d="M16 96c0-18 14-30 32-30s32 12 32 30z" fill="#a8c7fa"/>
   </svg>`);

export const SPECIMENS = [
  {
    key: 'btn', title: 'button.btn-primary',
    note: 'The canonical one. Mixed padding, uniform radius, a shadow, and a contrast verdict that fails.',
    pick: (s) => s.querySelector('.btn-primary'),
    render: () => <button className="btn-primary">Start free trial</button>,
  },
  {
    key: 'card', title: 'article.card',
    note: 'A container that owns no text of its own. No Typography, no contrast, no text swatch — one gate, three consequences (D54).',
    pick: (s) => s.querySelector('.card'),
    render: () => (
      <article className="card">
        <h3>Team plan</h3>
        <p className="card-body">Everything in Pro, plus shared reviews.</p>
      </article>
    ),
  },
  {
    key: 'grid', title: 'div.card-grid',
    note: 'A grid container. Gap is the value you came for, and the one spacing value with no number on the box model to carry a stray flag for it.',
    pick: (s) => s.querySelector('.card-grid'),
    render: () => (
      <div className="card-grid">
        <div>Reviews</div><div>Edits</div><div>Exports</div><div>Members</div>
      </div>
    ),
  },
  {
    key: 'body', title: 'p.card-body',
    note: 'Running text. Line height earns a ratio beside it; a font size does not.',
    pick: (s) => s.querySelector('.card-body'),
    render: () => <p className="card-body">A review that is not actionable is just a feeling with a screenshot attached.</p>,
  },
  {
    key: 'header', title: 'header.site-header',
    note: 'Position is not static, which changes how you read every other number on the screen — so it earns a row.',
    pick: (s) => s.querySelector('.site-header'),
    render: () => <header className="site-header"><span>awwdits</span><span>Docs</span></header>,
  },
  {
    key: 'link', title: 'a.doc-link',
    note: 'The underline is extracted and deliberately gets no row: you can see it on the page (D52). The rule holds when it is inconvenient.',
    pick: (s) => s.querySelector('.doc-link'),
    render: () => <a className="doc-link" href="#none">Read the anchoring rules</a>,
  },
  {
    key: 'avatar', title: 'img.avatar',
    note: 'Rendered size leads; the source file is a second fact and the panel draws no conclusion from the two. Radius and margin are what the preview cannot show.',
    pick: (s) => s.querySelector('.avatar'),
    render: () => <img className="avatar" src={AVATAR} alt="Priya Raman" />,
  },
  {
    key: 'icon', title: 'svg.icon-search',
    note: 'Its fill resolves from currentColor. In Edit one gate removes Colour, radius and margin together (D3).',
    pick: (s) => s.querySelector('.icon-search'),
    render: () => (
      <svg className="icon-search" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="10" cy="10" r="7" /><path d="m21 21-6-6" />
      </svg>
    ),
  },
  {
    key: 'input', title: 'input.email',
    note: 'No child nodes at all, and its whole job is displaying text. Its words live in value and placeholder — both editable (D2, D54).',
    pick: (s) => s.querySelector('.email'),
    render: () => <input className="email" placeholder="you@example.com" defaultValue="" />,
  },
  {
    key: 'eyebrow', title: 'span.eyebrow',
    note: 'You can see the caps. You cannot see whether they were typed or transformed — and that decides whether the note says change the copy or remove the transform.',
    pick: (s) => s.querySelector('.eyebrow'),
    render: () => <span className="eyebrow">Now in beta</span>,
  },
  {
    key: 'hero', title: 'div.hero',
    note: 'A gradient. Inspect shows it whole; Edit says it is read-only and names it rather than hiding the row.',
    pick: (s) => s.querySelector('.hero'),
    render: () => <div className="hero">Review the live page.</div>,
  },
  {
    key: 'modal', title: 'div.modal',
    note: 'Held at a min-height it has actually reached. A declared constraint the element never touches is not information — this one is.',
    pick: (s) => s.querySelector('.modal'),
    render: () => <div className="modal"><strong>Discard this edit?</strong></div>,
  },
];

export const EDGE_CASES = [
  {
    key: 'overlong', title: 'Values longer than the field',
    note: 'Four at once: a font stack, a double border, two shadows, and a text run past the width. Truncate, never wrap — and Copy still takes the whole value (B5/D4).',
    pick: (s) => s.querySelector('.overlong'),
    render: () => <p className="overlong">Start your fourteen day free trial, no card required</p>,
  },
  {
    key: 'all-split', title: 'Every side split — the tallest Layout',
    note: 'Padding, margin and radius all mismatched at once. Three two-row grids, and still shorter than the nine-field cross it replaced.',
    pick: (s) => s.querySelector('.all-split'),
    render: () => <div className="all-split">Asymmetric on purpose</div>,
  },
  {
    key: 'big', title: 'Big numbers, negative numbers',
    note: 'Four digits, negative margins, negative tracking. The stepper keeps its slot, so the value is what gives.',
    pick: (s) => s.querySelector('.big-numbers'),
    render: () => <div className="big-numbers">Wide</div>,
  },
  {
    key: 'passes', title: 'Contrast passes — the row still only reports',
    note: 'No praise, no tick, no auto-fix. The panel shows what is true and the user decides if and how to act (D53, D63).',
    pick: (s) => s.querySelector('.passes'),
    render: () => <div className="passes">White on near-black</div>,
  },
  {
    key: 'bare', title: 'Nothing set',
    note: 'Inspect drops almost every row, because a row that says 0px says nothing. Edit still offers every control, because a control is how you add a value. The same element, two right answers.',
    pick: (s) => s.querySelector('.bare'),
    render: () => <div className="bare">Undressed</div>,
  },
];
