import { isMotionReduced } from '../../foundations/index.ts';
export const SHAKE_MS = 250;

const SHAKE: Keyframe[] = [
  { translate: '0' },
  { translate: '-4px' },
  { translate: '4px' },
  { translate: '-3px' },
  { translate: '2px' },
  { translate: '0' },
];

export function shake(element: Element): void {
  if (isMotionReduced() || typeof element.animate !== 'function') return;
  for (const running of element.getAnimations?.() ?? [])
    if (running.id === 'refuse') running.cancel();
  element.animate(SHAKE, {
    duration: SHAKE_MS,
    easing: 'ease-out',
    id: 'refuse',
  });
}
