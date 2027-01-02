const FRAMES = 2;

export const stopMomentum = (scroller: HTMLElement) => {
  scroller.style.overflowY = 'hidden';
  let left = FRAMES;
  const next = () => {
    left -= 1;
    if (left > 0) requestAnimationFrame(next);
    else scroller.style.overflowY = '';
  };
  requestAnimationFrame(next);
};
