import { useState, useEffect } from 'react';
import { FONT, COLOR } from '../redesign/tokens.js';
import { IconDownload } from '../redesign/icons.jsx';
import { MESSAGES } from '../../../utils/constants.js';
import { PropRow } from './PropRow.jsx';

function formatBytes(b) {
  if (b == null) return null;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(2)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

// Guarded: encodeURIComponent throws a URIError on a lone UTF-16 surrogate, which arbitrary
// page markup can contain — degrade to no preview rather than crash the render.
function svgDataUri(markup) {
  if (!markup) return null;
  try { return `data:image/svg+xml;utf8,${encodeURIComponent(markup)}`; }
  catch { return null; }
}

// The one panel that grew. It was hiding the rendered size, the alt text, the radius and
// the margin — and printing the source file's dimensions as if they were the element's.
// Now both sizes are stated, rendered first, and the panel draws no conclusion from the
// pair: a 2× asset is correct on a retina screen, so there is no standard outside the
// product to judge it against (D53).
function ImageSection({ section }) {
  const image = section.image;
  const [fileSize, setFileSize] = useState(null);
  const [previewError, setPreviewError] = useState(false);
  // The real asset URL (img / background) — used for the byte-size fetch + download.
  const src = image?.src || image?.url || null;
  // A previewable source for EVERY visual type: url (img/bg) · dataUrl (canvas) · poster
  // (video) · serialized markup as a data URI (inline svg).
  const previewSrc = src || image?.dataUrl || image?.poster || svgDataUri(image?.markup) || null;

  // Reset the load-error flag whenever the previewed source changes (any type).
  useEffect(() => { setPreviewError(false); }, [previewSrc]);

  // Best-effort byte size — CORS may block; aborted on src change so rapid switching
  // doesn't leave stale full-image downloads in flight. Only real URLs are fetchable.
  useEffect(() => {
    setFileSize(null);
    if (!src) return;
    const ctrl = new AbortController();
    fetch(src, { signal: ctrl.signal })
      .then(r => (r.ok ? r.blob() : null))
      .then(b => { if (b) setFileSize(b.size); })
      .catch(() => { /* CORS / aborted / network — no file size */ });
    return () => ctrl.abort();
  }, [src]);

  if (!image) return null;

  const handleDownload = () => {
    window.parent.postMessage({ type: MESSAGES.DOWNLOAD_IMAGE, imageType: image.type }, '*');
  };

  // File size is fetched, not extracted, so inspectShape cannot know it. It belongs with
  // the two dimensions rather than after the alt text, which is a different kind of fact.
  const rows = [...section.rows];
  const bytes = formatBytes(fileSize);
  if (bytes) {
    const altIndex = rows.findIndex((r) => r.key === 'alt');
    const at = altIndex === -1 ? rows.length : altIndex;
    rows.splice(at, 0, { key: 'fileSize', label: 'File size', value: bytes });
  }

  return (
    <div style={{ padding: '2px 0 16px' }}>
      {/* Preview — checkerboard behind it so transparency reads. Covers every visual type
          (img · background · svg · canvas · video poster); hidden only when nothing is
          resolvable (e.g. a tainted canvas) or the source fails to load. */}
      {previewSrc && !previewError && (
        <div style={{
          margin: '0 16px 6px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          // A floor as well as a ceiling: a 20px icon in a 288px box letterboxed into a
          // checkerboard strip, which reads as a broken image rather than a small one.
          minHeight: 160,
          maxHeight: 200,
          borderRadius: 8,
          overflow: 'hidden',
          border: `1px solid ${COLOR.border}`,
          backgroundColor: COLOR.surface,
          backgroundImage:
            'linear-gradient(45deg, rgba(255,255,255,0.06) 25%, transparent 25%),' +
            'linear-gradient(-45deg, rgba(255,255,255,0.06) 25%, transparent 25%),' +
            'linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.06) 75%),' +
            'linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.06) 75%)',
          backgroundSize: '16px 16px',
          backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
        }}>
          <img
            src={previewSrc}
            alt={image.alt || ''}
            onError={() => setPreviewError(true)}
            style={{ maxWidth: '100%', maxHeight: 200, objectFit: 'contain', display: 'block' }}
          />
        </div>
      )}

      {rows.map((row) => <PropRow key={row.key} label={row.label} value={row.value} />)}

      <div style={{ padding: '10px 16px 0' }}>
        <button
          type="button"
          onClick={handleDownload}
          className="awd-btn"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            width: '100%',
            height: 40,
            padding: '0 16px',
            borderRadius: 8,
            background: COLOR.surface,
            border: `1px solid ${COLOR.borderStrong}`,
            color: COLOR.foreground,
            cursor: 'pointer',
          }}
        >
          <IconDownload size={20} stroke={1.75} />
          <span style={{ fontFamily: FONT.display, fontWeight: 400, fontSize: 13, whiteSpace: 'nowrap' }}>
            Download asset
          </span>
        </button>
      </div>
    </div>
  );
}

export default ImageSection;
