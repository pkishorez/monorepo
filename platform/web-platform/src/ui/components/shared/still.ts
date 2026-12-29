const LAYER = '[popover], dialog';

export const holdPageStill = (source: Element | null) => {
  const refuse = (event: Event) => {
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
