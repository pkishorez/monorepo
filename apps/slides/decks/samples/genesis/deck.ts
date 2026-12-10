import { defineDeck } from '@slides/kit';
import cover from './slides/01-cover.tsx';
import bytes from './slides/02-bytes.tsx';
import parse from './slides/03-parse.tsx';
import style from './slides/04-style.tsx';
import layout from './slides/05-layout.tsx';
import paint from './slides/06-paint.tsx';
import composite from './slides/07-composite.tsx';
import budget from './slides/08-budget.tsx';
import close from './slides/09-close.tsx';
import { GenesisWorld } from './world.tsx';

export default defineDeck({
  title: 'Sixteen milliseconds',
  description:
    'Cinematic particle cosmology: one frame of the browser, from bytes to light, in one continuous camera flight.',
  theme: {
    background: '#05040a',
    foreground: '#f5efe6',
    muted: '#a49cb0',
    accent: '#ffcf8a',
    accent2: '#6f86ff',
    font: '"Inter", ui-sans-serif, system-ui, sans-serif',
    display: '"Instrument Serif", Georgia, serif',
    mono: '"JetBrains Mono", ui-monospace, Menlo, monospace',
  },
  fonts: ['Instrument Serif', 'Inter', 'JetBrains Mono'],
  transition: 'flow',
  world: GenesisWorld,
  slides: [cover, bytes, parse, style, layout, paint, composite, budget, close],
});
