import type { Touch } from '@kestack/kabuki/fake/types';
import { madeOf } from '../page/mark.ts';
import {
  clamp,
  easer,
  gliding,
  isStill,
  PLACED,
  share,
  styler,
} from './motion.ts';
import type { Point, Styles } from './motion.ts';

export const GO = 420;
const SIZE = 30;
const TIP = 3.5;
const INTO_FIELD = 56;

const ARROW = `<svg width="${SIZE}" height="${SIZE}" viewBox="0 0 24 24" fill="white" stroke="rgb(0 0 0 / 0.7)" stroke-width="1.25" stroke-linejoin="round" style="display:block;overflow:visible"><path d="M4.1 2.9 20.3 9.6c1.1.5 1.1 2-.1 2.4l-6.4 2.1-2.5 6.3c-.5 1.1-2 1.1-2.4-.1L2.7 4.3c-.3-1 .5-1.8 1.4-1.4Z"/></svg>`;

const CURSOR: Styles = {
  ...PLACED,
  left: `${-TIP}px`,
  top: `${-TIP}px`,
  transformOrigin: `${TIP}px ${TIP}px`,
  willChange: 'transform',
};

const aimAt = (element: Element, act: Touch['act']): Point => {
  const { x, y, width, height } = element.getBoundingClientRect();
  const into = act === 'Type' ? Math.min(width / 2, INTO_FIELD) : width / 2;
  return { x: x + into, y: y + height / 2 };
};

const along = (from: Point, to: Point, at: number): Point => {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const far = Math.hypot(dx, dy) || 1;
  const isRightOfMiddle = (from.x + to.x) / 2 > innerWidth / 2;
  const inwards = dy > 0 === isRightOfMiddle ? -1 : 1;
  const bow = inwards * Math.min(36, far * 0.1) * Math.sin(Math.PI * at);
  return {
    x: from.x + dx * at + (dy / far) * bow,
    y: from.y + dy * at - (dx / far) * bow,
  };
};

export const makeCursor = () => {
  const element = madeOf(CURSOR);
  element.innerHTML = ARROW;
  const show = styler(element);
  const seen = easer(0);
  const lean = easer(0);
  let at: Point = { x: innerWidth * 0.6, y: innerHeight * 0.7 };
  let from = at;
  return {
    element,
    leaves: () => void (from = at),
    draw: (
      { act, phase, element: target }: Touch,
      since: number,
      passed: number,
      depth: number,
    ) => {
      const before = at;
      const isThere = phase === 'Goes' || phase === 'Presses';
      if (isThere && target.isConnected) {
        const to = aimAt(target, act);
        const far = Math.hypot(to.x - from.x, to.y - from.y);
        const travels = Math.min(GO, 240 + far * 0.4);
        at =
          phase === 'Goes' && !isStill()
            ? along(
                from,
                to,
                gliding(share(since - (GO - travels), travels) ** 0.75),
              )
            : to;
      }
      const isTyping = phase === 'Types';
      const speed = passed > 0 ? (at.x - before.x) / passed : 0;
      seen.to(isTyping ? 0 : 1, passed, isTyping ? 160 : 260);
      lean.to(clamp(speed * 9, -10, 10), passed, 160);
      const turned = lean.value - depth * 7;
      show({
        opacity: seen.value.toFixed(3),
        transform: `translate(${at.x.toFixed(1)}px, ${(at.y + depth * 2).toFixed(1)}px) rotate(${turned.toFixed(2)}deg) scale(${(1 - depth * 0.2).toFixed(3)})`,
        filter: `drop-shadow(0 ${(4 - depth * 3).toFixed(1)}px ${(8 - depth * 5.5).toFixed(1)}px rgb(0 0 0 / 0.4))`,
      });
    },
  };
};
