import { defineDeck } from '@slides/kit';
import cover from './slides/01-cover.tsx';
import problem from './slides/02-problem.tsx';
import idea from './slides/03-idea.tsx';
import anatomy from './slides/04-anatomy.tsx';
import flow from './slides/05-flow.tsx';
import code from './slides/06-code.tsx';
import motion from './slides/07-motion.tsx';
import demo from './slides/08-demo.tsx';
import close from './slides/09-close.tsx';

export default defineDeck({
  title: 'Orbit',
  description:
    'A cinematic pitch for Slides: one window you share once, your slides and live apps in one flow.',
  theme: {
    background: '#03050f',
    foreground: '#eef2ff',
    muted: '#8a93b8',
    accent: '#7cf5ff',
    accent2: '#ff7a45',
    font: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif',
    display: '"Unbounded", "Space Grotesk", ui-sans-serif, sans-serif',
    mono: '"Space Mono", ui-monospace, Menlo, monospace',
  },
  fonts: ['Unbounded', 'Space Grotesk', 'Space Mono'],
  transition: 'fade',
  slides: [cover, problem, idea, anatomy, flow, code, motion, demo, close],
});
