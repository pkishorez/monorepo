export { defineDeck, slide, defaultTheme, WIDTH, HEIGHT } from './deck.ts';
export { useSlide, useStep, useTheme, useMode, useShot } from './context.ts';
export {
  Morph,
  Reveal,
  Enter,
  Stagger,
  Steps,
  Float,
  Pulse,
  Spin,
  Drift,
  Marquee,
  ease,
  spring,
  timing,
} from './motion.tsx';
export {
  SplitText,
  Typewriter,
  Counter,
  Scramble,
  GradientText,
  Highlight,
} from './text.tsx';
export {
  Frame,
  Layer,
  Columns,
  Eyebrow,
  Title,
  Subtitle,
  Card,
} from './layout.tsx';
export { Aurora, GridLines, Noise, Glow, Starfield } from './backgrounds.tsx';
export {
  Scene,
  Lights,
  Blob,
  Knot,
  Particles,
  Globe,
  Drifting,
  useFrame,
  useThree,
  THREE,
} from './scene.tsx';
export {
  World,
  useWorld,
  PointerLight,
  Bloom,
  Studio,
  usePointer,
  pointerPoint,
  smoothDamp,
  smoothDampVector,
} from './world.tsx';
export { ParticleMorph, forms, seeded } from './particles.tsx';
export { Code } from './code.tsx';
export { motion, AnimatePresence } from 'motion/react';

export type {
  Deck,
  Shot,
  Slide,
  SlideState,
  Theme,
  Transition,
  Vec3,
} from './deck.ts';
export type { Form, FormData } from './particles.tsx';
export type { Effect } from './motion.tsx';
