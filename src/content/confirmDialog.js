// Confirming the one irreversible thing the panel does.
//
// This replaces `window.confirm`. The native dialog was a browser chrome bar erupting out
// of the top of the screen, in the OS's own typeface, while the surface that asked for it
// sits in dark chrome 300px below — the single most jarring moment in the product.
//
// The destructive action carries `danger` on `dangerMuted` and deliberately does NOT get
// the primary fill: **Cancel should be the easy one**, and focus starts there. The body
// says what D10 already promises — importing the same review again brings the notes back —
// so the reader knows this is not as final as the word "delete" sounds.
import { createDialog } from './dialog.js';

/**
 * @param {object} spec
 * @param {string} spec.title
 * @param {string} spec.body
 * @param {string} spec.confirmLabel  names the ACTION ("Clear all"), never "OK"
 * @returns {Promise<boolean>} resolves false on Escape, the scrim, or Cancel
 */
export function confirmAction({ title, body, confirmLabel }) {
  return new Promise((resolve) => {
    let answer = false;
    const dlg = createDialog({
      width: 360,
      title,
      body,
      // Fires however the dialog goes — Escape, scrim, Cancel, or the destructive button —
      // so there is exactly one place the promise settles.
      onClose: () => resolve(answer),
    });

    const cancel = dlg.button('Cancel', 'quiet', () => dlg.close());
    dlg.button(confirmLabel, 'danger', () => { answer = true; dlg.close(); });

    // Focus lands on Cancel, not on the destructive button. Someone who hits Enter by
    // reflex should get the reversible outcome.
    dlg.mount(cancel);
  });
}
