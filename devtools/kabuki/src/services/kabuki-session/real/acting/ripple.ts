import type { Touch } from '@kestack/kabuki/fake/types';
import { madeOf } from '../page/mark.ts';
import { easer, isStill, PLACED, settling, share, styler } from './motion.ts';
import type { Styles } from './motion.ts';

const RIPPLE = 520;

const WAVE: Styles = {
  position: 'absolute',
  borderRadius: '50%',
  background:
    'radial-gradient(closest-side, currentColor 70%, color-mix(in srgb, currentColor 40%, transparent) 88%, transparent)',
};

export const makeRipple = () => {
  const element = madeOf({ ...PLACED, overflow: 'hidden' });
  const wave = madeOf(WAVE);
  element.appendChild(wave);
  const show = styler(element);
  const spread = styler(wave);
  const seen = easer(1);
  let shape: Styles = {};
  let across = 0;
  let pressed:
    | { readonly button: Element; readonly at: number; readonly takes: number }
    | undefined;
  const measure = (button: Element) => {
    const { x, y, width, height } = button.getBoundingClientRect();
    const { color, borderTopLeftRadius } = getComputedStyle(button);
    const isRound = Number.parseFloat(borderTopLeftRadius) > 0;
    across = Math.hypot(width, height) * 1.25;
    shape = {
      transform: `translate(${x}px, ${y}px)`,
      width: `${width}px`,
      height: `${height}px`,
      borderRadius: isRound ? borderTopLeftRadius : '8px',
      color,
    };
  };
  return {
    element,
    begins: ({ element: button, act }: Touch, now: number, presses: number) => {
      if (act === 'Type') return;
      seen.value = 1;
      pressed = { button, at: now, takes: Math.max(RIPPLE, presses) };
    },
    draw: (now: number, passed: number) => {
      if (pressed === undefined) return;
      const { button, at, takes } = pressed;
      const grown = isStill() ? 1 : share(now - at, takes);
      const faded = share(now - at - takes * 0.45, RIPPLE * 0.7);
      const isInFront =
        button.isConnected && button.closest('[inert]') === null;
      if (isInFront) measure(button);
      seen.to(isInFront ? 1 : 0, passed, 110);
      show({
        ...shape,
        opacity: (0.32 * (1 - faded) * seen.value).toFixed(3),
      });
      spread({
        width: `${across}px`,
        height: `${across}px`,
        left: `calc(50% - ${across / 2}px)`,
        top: `calc(50% - ${across / 2}px)`,
        transform: `scale(${(0.08 + 0.92 * settling(grown)).toFixed(3)})`,
      });
      if (faded === 1) pressed = undefined;
    },
  };
};
