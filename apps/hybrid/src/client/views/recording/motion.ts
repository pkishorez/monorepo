import { motion } from 'motion/react';
import { Pressable } from '@kestack/web-platform/ui/components/button';
import { SPRING } from '@kestack/web-platform/ui/foundations';

export const Tap = motion.create(Pressable);
export const GLIDE = { ...SPRING, visualDuration: 0.3 };
const HAZE = 'blur(5px)';

export const ARRIVE = {
  initial: { opacity: 0, transform: 'translateY(6px)', filter: HAZE },
  animate: {
    opacity: 1,
    transform: 'translateY(0px)',
    filter: 'blur(0px)',
    transitionEnd: { filter: 'none', transform: 'none' },
  },
  exit: {
    opacity: 0,
    filter: HAZE,
    transition: { duration: 0.16, ease: 'easeOut' },
  },
} as const;

export const FOCUS = {
  initial: { opacity: 0, transform: 'scale(0.94)', filter: 'blur(8px)' },
  animate: {
    opacity: 1,
    transform: 'scale(1)',
    filter: 'blur(0px)',
    transition: GLIDE,
    transitionEnd: { filter: 'none', transform: 'none' },
  },
  exit: {
    opacity: 0,
    transform: 'scale(0.96)',
    filter: 'blur(8px)',
    transition: { duration: 0.18, ease: 'easeOut' },
  },
} as const;
