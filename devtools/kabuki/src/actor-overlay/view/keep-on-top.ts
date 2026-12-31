const raise = (frame: HTMLElement) => {
  if (!frame.isConnected) return;
  const focused = document.activeElement;
  frame.hidePopover();
  frame.showPopover();
  if (focused instanceof HTMLElement && frame.contains(focused))
    focused.focus({ preventScroll: true });
};

export const keepOnTop = (frame: HTMLElement): (() => void) => {
  const opening = (event: Event) => {
    const { target } = event;
    if (target === frame) return event.stopPropagation();
    if (!(target instanceof Element) || frame.contains(target)) return;
    if (target.closest('[data-outside-app]') !== null) return;
    if ((event as ToggleEvent).newState === 'open')
      queueMicrotask(() => raise(frame));
  };
  const opened = (event: Event) => {
    if (event.target === frame) event.stopPropagation();
  };
  addEventListener('beforetoggle', opening, true);
  addEventListener('toggle', opened, true);
  return () => {
    removeEventListener('beforetoggle', opening, true);
    removeEventListener('toggle', opened, true);
  };
};
