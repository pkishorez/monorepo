const ITEM = '[role^="menuitem"]:not([aria-disabled="true"])';
const UNDER_FINGER = 'data-under-finger';
const SLOP = 10;

const itemUnder = (finger: PointerEvent): HTMLElement | null =>
  document
    .elementFromPoint(finger.clientX, finger.clientY)
    ?.closest<HTMLElement>(ITEM) ?? null;

export function slideFrom(from: PointerEvent, onAway: () => void): () => void {
  let slid = false;
  let marked: HTMLElement | null = null;
  const mark = (item: HTMLElement | null) => {
    if (item === marked) return;
    marked?.removeAttribute(UNDER_FINGER);
    item?.setAttribute(UNDER_FINGER, '');
    marked = item;
  };
  const ours = (event: PointerEvent) => event.pointerId === from.pointerId;
  const onMove = (event: PointerEvent) => {
    if (!ours(event)) return;
    slid ||=
      Math.hypot(event.clientX - from.clientX, event.clientY - from.clientY) >
      SLOP;
    if (!slid) return;
    mark(itemUnder(event));
  };
  const onUp = (event: PointerEvent) => {
    if (!ours(event)) return;
    stop();
    if (!slid) return;
    const item = itemUnder(event);
    if (item === null) onAway();
    else item.click();
  };
  const onCancel = (event: PointerEvent) => {
    if (ours(event)) stop();
  };
  const keepPageStill = (event: TouchEvent) => {
    if (event.cancelable) event.preventDefault();
  };
  const stop = () => {
    mark(null);
    removeEventListener('touchmove', keepPageStill, true);
    removeEventListener('pointermove', onMove, true);
    removeEventListener('pointerup', onUp, true);
    removeEventListener('pointercancel', onCancel, true);
  };
  addEventListener('pointermove', onMove, true);
  addEventListener('pointerup', onUp, true);
  addEventListener('pointercancel', onCancel, true);
  addEventListener('touchmove', keepPageStill, {
    capture: true,
    passive: false,
  });
  return stop;
}
