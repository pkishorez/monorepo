import { isMotionReduced } from '@kestack/web-platform/ui/foundations';

const OPENS = { duration: 450, easing: 'cubic-bezier(0.5, 0, 0.1, 1)' };

const FADES = { duration: 120, easing: 'ease-out' };

const ROUND = 26;

export const openFrom = async (screen: HTMLElement, phone: HTMLElement) => {
  const from = phone.getBoundingClientRect();
  const to = screen.getBoundingClientRect();
  if (isMotionReduced()) {
    await screen.animate({ opacity: [0, 1] }, FADES).finished;
    return;
  }
  const scale = Math.max(from.width / to.width, from.height / to.height);
  const x = from.x + from.width / 2 - to.x - to.width / 2;
  const y = from.y + from.height / 2 - to.y - to.height / 2;
  const sideX = (to.width - from.width / scale) / 2;
  const sideY = (to.height - from.height / scale) / 2;
  screen.animate({ opacity: [0, 1] }, FADES);
  await screen.animate(
    {
      transform: [
        `translate(${x}px, ${y}px) scale(${scale})`,
        'translate(0px, 0px) scale(1)',
      ],
      clipPath: [
        `inset(${sideY}px ${sideX}px round ${ROUND / scale}px)`,
        'inset(0px 0px round 0px)',
      ],
    },
    OPENS,
  ).finished;
};
