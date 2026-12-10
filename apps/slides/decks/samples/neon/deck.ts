import { defineDeck } from '@slides/kit';
import cover from './slides/01-cover.tsx';
import total from './slides/02-total.tsx';
import months from './slides/03-months.tsx';
import lead from './slides/04-lead.tsx';
import teams from './slides/05-teams.tsx';
import incidents from './slides/06-incidents.tsx';
import rollback from './slides/07-rollback.tsx';
import close from './slides/08-close.tsx';
import { NeonWorld } from './world.tsx';

export default defineDeck({
  title: 'The year in deploys',
  description:
    'Synthwave data story: a neon floor rolls on under particle charts that rebuild themselves from skyline to bars to lines to rings.',
  theme: {
    background: '#0b0418',
    foreground: '#fdf2ff',
    muted: '#b9a3d6',
    accent: '#ff2fb4',
    accent2: '#35e9ff',
    font: '"Share Tech Mono", ui-monospace, monospace',
    display: '"Orbitron", ui-sans-serif, sans-serif',
    mono: '"Share Tech Mono", ui-monospace, monospace',
  },
  fonts: ['Orbitron:wght@400..900', 'Share Tech Mono'],
  transition: 'flow',
  world: NeonWorld,
  slides: [cover, total, months, lead, teams, incidents, rollback, close],
});
