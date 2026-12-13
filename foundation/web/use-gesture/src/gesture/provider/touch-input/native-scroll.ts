export const ZONE_GESTURE_ATTRIBUTE = 'data-zone-gesture';

export type ZoneGesture = 'enabled' | 'disabled' | 'auto';

const TEXT_ENTRY = 'input, textarea, select, [contenteditable="true"]';

export const isTextEntry = (target: EventTarget | null) => {
  if (!(target instanceof Element)) return false;
  const entry = target.closest(TEXT_ENTRY);
  return entry !== null && entry.contains(entry.ownerDocument.activeElement);
};

export const zoneGestureOf = (target: EventTarget | null): ZoneGesture => {
  if (!(target instanceof Element) || isTextEntry(target)) return 'disabled';
  const value = target
    .closest(`[${ZONE_GESTURE_ATTRIBUTE}]`)
    ?.getAttribute(ZONE_GESTURE_ATTRIBUTE);
  return value === 'enabled' || value === 'disabled' ? value : 'auto';
};

const SCROLLS = new Set(['auto', 'scroll', 'overlay']);

type Pans = { readonly x: boolean; readonly y: boolean };

const panning = (element: Element, pans: Pans): Pans => {
  const action = getComputedStyle(element).touchAction;
  if (!action || action === 'auto' || action === 'manipulation') return pans;
  if (action === 'none') return { x: false, y: false };
  return {
    x: pans.x && /pan-(x|left|right)/.test(action),
    y: pans.y && /pan-(y|up|down)/.test(action),
  };
};

const followsFinger = (
  element: Element,
  dx: number,
  dy: number,
  pans: Pans,
) => {
  const style = getComputedStyle(element);
  if (Math.abs(dy) >= Math.abs(dx)) {
    if (!pans.y || !SCROLLS.has(style.overflowY)) return false;
    const end = element.scrollHeight - element.clientHeight;
    return dy < 0 ? element.scrollTop < end - 1 : element.scrollTop > 0;
  }
  if (!pans.x || !SCROLLS.has(style.overflowX)) return false;
  const end = element.scrollWidth - element.clientWidth;
  const left = Math.abs(element.scrollLeft);
  return dx < 0 ? left < end - 1 : left > 0;
};

export const nativeScrollKeeps = (
  target: EventTarget | null,
  zone: Element,
  dx: number,
  dy: number,
) => {
  if (dx === 0 && dy === 0) return false;
  let pans: Pans = { x: true, y: true };
  for (
    let element = target instanceof Element ? target : null;
    element !== null;
    element = element.parentElement
  ) {
    pans = panning(element, pans);
    if (followsFinger(element, dx, dy, pans)) return true;
    if (element === zone) return false;
  }
  return false;
};
