import { defineDeck } from '@slides/kit';
import cover from './slides/01-cover.tsx';
import broken from './slides/02-broken.tsx';
import window from './slides/03-window.tsx';
import code from './slides/04-code.tsx';
import motion from './slides/05-motion.tsx';
import apps from './slides/06-apps.tsx';
import version from './slides/07-version.tsx';
import close from './slides/08-close.tsx';
import { ChromeWorld } from './world.tsx';

export default defineDeck({
  title: 'Introducing Slides',
  description:
    'Liquid-chrome product launch: an iridescent metal drop in a studio light you steer with the pointer, ringed by pearl dust.',
  theme: {
    background: '#0c0c10',
    foreground: '#f4f5f9',
    muted: '#9a9db0',
    accent: '#c6a8ff',
    accent2: '#9be7ff',
    font: '"Inter Tight", ui-sans-serif, system-ui, sans-serif',
    display: '"Syne", ui-sans-serif, system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, Menlo, monospace',
  },
  fonts: ['Syne:wght@400..800', 'Inter Tight', 'JetBrains Mono'],
  transition: 'flow',
  world: ChromeWorld,
  slides: [cover, broken, window, code, motion, apps, version, close],
});
