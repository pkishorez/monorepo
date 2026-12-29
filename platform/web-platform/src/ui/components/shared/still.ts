const LAYER = '[popover], dialog';

const isZoom = (event: Event) =>
  (window.visualViewport?.scale ?? 1) > 1 ||
  (event instanceof WheelEvent
    ? event.ctrlKey
    : 'touches' in event && (event as TouchEvent).touches.length > 1);

export const holdPageStill = (source: Element | null) => {
  const refuse = (event: Event) => {
    if (isZoom(event)) return;
    const layer = (event.target as Element).closest(LAYER);
    const inPopup = layer !== null && !layer.contains(source);
    if (!inPopup && event.cancelable) event.preventDefault();
  };
  const options = { capture: true, passive: false };
  document.addEventListener('wheel', refuse, options);
  document.addEventListener('touchmove', refuse, options);
  return () => {
    document.removeEventListener('wheel', refuse, options);
    document.removeEventListener('touchmove', refuse, options);
  };
};
