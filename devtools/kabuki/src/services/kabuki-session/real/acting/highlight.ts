import type { Touch } from '@kestack/kabuki/fake/types';
import { madeOf } from '../page/mark.ts';
import { easer, PLACED, styler } from './motion.ts';
import type { Styles } from './motion.ts';

const BLOOM = 10;

const isFrame = (element: Element) => {
  const { borderTopWidth, borderTopLeftRadius, boxShadow } =
    getComputedStyle(element);
  return (
    (Number.parseFloat(borderTopWidth) > 0 || boxShadow.includes('inset')) &&
    Number.parseFloat(borderTopLeftRadius) > 0
  );
};

const fieldAround = (element: Element): Element => {
  let around: Element | null = element;
  for (let up = 0; around !== null && up < 5; up++) {
    if (isFrame(around)) return around;
    around = around.parentElement;
  }
  return element;
};

export const makeHighlight = () => {
  const element = madeOf(PLACED);
  const show = styler(element);
  const seen = easer(0);
  let last: Styles = {};
  return {
    element,
    draw: (
      { act, phase, element: field }: Touch,
      isDown: boolean,
      passed: number,
    ) => {
      const isOn =
        field.isConnected && (phase === 'Types' || (act === 'Type' && isDown));
      seen.to(isOn ? 1 : 0, passed, isOn ? 260 : 200);
      if (!isOn) return show({ ...last, opacity: seen.value.toFixed(3) });
      const framed = fieldAround(field);
      const { x, y, width, height } = framed.getBoundingClientRect();
      const { color, borderTopLeftRadius } = getComputedStyle(framed);
      const out = BLOOM * (1 - seen.value);
      last = {
        transform: `translate(${(x - out).toFixed(1)}px, ${(y - out).toFixed(1)}px)`,
        width: `${(width + out * 2).toFixed(1)}px`,
        height: `${(height + out * 2).toFixed(1)}px`,
        borderRadius: `calc(${borderTopLeftRadius} + ${out.toFixed(1)}px)`,
        boxShadow: `inset 0 0 0 1.5px color-mix(in srgb, ${color} 70%, transparent), 0 0 24px 2px color-mix(in srgb, ${color} 18%, transparent)`,
      };
      show({ ...last, opacity: seen.value.toFixed(3) });
    },
  };
};
