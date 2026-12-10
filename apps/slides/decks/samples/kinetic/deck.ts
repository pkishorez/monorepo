import { defineDeck } from '@slides/kit';
import cover from './slides/01-cover.tsx';
import bill from './slides/02-bill.tsx';
import week from './slides/03-week.tsx';
import breakdown from './slides/04-breakdown.tsx';
import quote from './slides/05-quote.tsx';
import cost from './slides/06-cost.tsx';
import instead from './slides/07-instead.tsx';
import betterWeek from './slides/08-better-week.tsx';
import payoff from './slides/09-payoff.tsx';
import close from './slides/10-close.tsx';

export default defineDeck({
  title: 'Kinetic',
  description: 'An editorial data story in moving type: meetings are a tax.',
  theme: {
    background: '#f1ece2',
    foreground: '#151311',
    muted: '#6f685e',
    accent: '#e2321f',
    accent2: '#ff8a3d',
    font: '"Inter Tight", ui-sans-serif, system-ui, sans-serif',
    display: '"Fraunces", Georgia, serif',
    mono: '"Geist Mono", ui-monospace, monospace',
  },
  fonts: ['Inter Tight', 'Geist Mono'],
  transition: 'fade',
  slides: [
    cover,
    bill,
    week,
    breakdown,
    quote,
    cost,
    instead,
    betterWeek,
    payoff,
    close,
  ],
});
