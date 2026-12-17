const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

const reachable = (element: HTMLElement) =>
  element.closest('[inert]') === null &&
  element.getAttribute('aria-hidden') !== 'true' &&
  !element.hidden;

export const trapTab = (event: KeyboardEvent, within: HTMLElement) => {
  const stops = [...within.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    reachable,
  );
  const first = stops[0];
  const last = stops.at(-1);
  if (first === undefined || last === undefined) {
    event.preventDefault();
    return within.focus({ preventScroll: true });
  }
  const active = document.activeElement;
  const inside = active instanceof Node && within.contains(active);
  if (!inside) {
    event.preventDefault();
    return (event.shiftKey ? last : first).focus();
  }
  if (event.shiftKey && (active === first || active === within)) {
    event.preventDefault();
    return last.focus();
  }
  if (!event.shiftKey && active === last) {
    event.preventDefault();
    return first.focus();
  }
};
