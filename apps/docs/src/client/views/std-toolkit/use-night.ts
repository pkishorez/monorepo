import { useEffect, useRef, useState } from 'react';
import {
  animate,
  type MotionStyle,
  type MotionValue,
  useMotionValue,
} from 'motion/react';
import { Theme } from '../shared/index.ts';

const DARKENS = { duration: 0.42, ease: 'easeInOut' } as const;

const nightNow = () =>
  Number(
    getComputedStyle(document.documentElement).getPropertyValue('--night'),
  );

export const useNight = (): {
  readonly night: MotionValue<number>;
  readonly style: MotionStyle;
} => {
  const { scheme } = Theme.useTheme();
  const night = useMotionValue(0);
  const isOpen = useRef(false);
  const [style, setStyle] = useState<MotionStyle>({});
  useEffect(() => {
    if (isOpen.current) {
      const moving = animate(night, nightNow(), DARKENS);
      return () => moving.stop();
    }
    isOpen.current = true;
    night.jump(nightNow());
    setStyle({ '--night': night } as MotionStyle);
    return undefined;
  }, [night, scheme]);
  return { night, style };
};
