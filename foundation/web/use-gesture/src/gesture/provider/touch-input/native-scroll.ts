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

const followsFinger = (element: Element, dx: number, dy: number) => {
  const style = getComputedStyle(element);
  if (Math.abs(dy) >= Math.abs(dx)) {
    if (!SCROLLS.has(style.overflowY)) return false;
    const end = element.scrollHeight - element.clientHeight;
    return dy < 0 ? element.scrollTop < end - 1 : element.scrollTop > 0;
  }
  if (!SCROLLS.has(style.overflowX)) return false;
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
  for (
    let element = target instanceof Element ? target : null;
    element !== null;
    element = element.parentElement
  ) {
    if (followsFinger(element, dx, dy)) return true;
    if (element === zone) return false;
  }
  return false;
};
