/**
 * Sends a form the way pressing Send would, without the browser submitting it.
 *
 * An app page runs in a frame sandboxed without `allow-forms`, where the
 * browser drops `requestSubmit()` before any `submit` handler runs. A
 * `submit` event made here reaches the handlers, and it never submits.
 */
export const sendForm = (form: HTMLFormElement): void => {
  form.dispatchEvent(
    new SubmitEvent('submit', { bubbles: true, cancelable: true }),
  );
};
