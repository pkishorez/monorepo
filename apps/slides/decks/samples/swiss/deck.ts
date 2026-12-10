import { defineDeck } from '@slides/kit';
import cover from './slides/01-cover.tsx';
import oneIdea from './slides/02-one-idea.tsx';
import threeSeconds from './slides/03-three-seconds.tsx';
import bigType from './slides/04-big-type.tsx';
import oneAccent from './slides/05-one-accent.tsx';
import motion from './slides/06-motion.tsx';
import exits from './slides/07-exits.tsx';
import close from './slides/08-close.tsx';
import { SwissWorld } from './world.tsx';

export default defineDeck({
  title: 'Twelve rules for a slide',
  description:
    'Swiss editorial on paper: heavy grotesk, one red, and numerals built from ink dots in 3D that the camera walks around.',
  theme: {
    background: '#f2efe8',
    foreground: '#111111',
    muted: '#5b5852',
    accent: '#ff3b1f',
    accent2: '#111111',
    font: '"Archivo", "Helvetica Neue", Helvetica, sans-serif',
    display: '"Archivo", "Helvetica Neue", Helvetica, sans-serif',
    mono: '"IBM Plex Mono", ui-monospace, Menlo, monospace',
  },
  fonts: ['Archivo:wdth,wght@62..125,100..900', 'IBM Plex Mono'],
  transition: 'flow',
  world: SwissWorld,
  slides: [
    cover,
    oneIdea,
    threeSeconds,
    bigType,
    oneAccent,
    motion,
    exits,
    close,
  ],
});
