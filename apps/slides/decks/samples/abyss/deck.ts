import { defineDeck } from '@slides/kit';
import cover from './slides/01-cover.tsx';
import pressure from './slides/02-pressure.tsx';
import logs from './slides/03-logs.tsx';
import trace from './slides/04-trace.tsx';
import service from './slides/05-service.tsx';
import metrics from './slides/06-metrics.tsx';
import anomaly from './slides/07-anomaly.tsx';
import close from './slides/08-close.tsx';
import { AbyssWorld } from './world.tsx';

export default defineDeck({
  title: 'Signals from the deep',
  description:
    'Bioluminescent flow-field particles: a slow dive through observability, from marine-snow logs to the one anomaly that glows wrong.',
  theme: {
    background: '#00050b',
    foreground: '#e6fbff',
    muted: '#86aab4',
    accent: '#7ff7ff',
    accent2: '#ff7ad9',
    font: '"Sora", ui-sans-serif, system-ui, sans-serif',
    display: '"Fraunces", Georgia, serif',
    mono: '"IBM Plex Mono", ui-monospace, Menlo, monospace',
  },
  fonts: [
    'Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..700',
    'Sora',
    'IBM Plex Mono',
  ],
  transition: 'flow',
  world: AbyssWorld,
  slides: [cover, pressure, logs, trace, service, metrics, anomaly, close],
});
