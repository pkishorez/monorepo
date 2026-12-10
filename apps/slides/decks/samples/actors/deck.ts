import { defineDeck } from '@slides/kit';
import cover from './slides/01-cover.tsx';
import oneBox from './slides/02-one-box.tsx';
import tree from './slides/03-tree.tsx';
import machine from './slides/04-machine.tsx';
import message from './slides/05-message.tsx';
import history from './slides/06-history.tsx';
import code from './slides/07-code.tsx';
import jobs from './slides/08-jobs.tsx';
import alive from './slides/09-alive.tsx';
import demo from './slides/10-demo.tsx';
import close from './slides/11-close.tsx';

export default defineDeck({
  title: 'Actors, not components',
  description:
    'Kabuki for engineers: an app as one tree of state machines, one Snapshot, Effect doing the work, React only drawing.',
  theme: {
    background: '#050807',
    foreground: '#e6f2ea',
    muted: '#7f9188',
    accent: '#5df2a4',
    accent2: '#5ab8ff',
    font: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif',
    display: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, "SF Mono", Menlo, monospace',
  },
  transition: 'fade',
  slides: [
    cover,
    oneBox,
    tree,
    machine,
    message,
    history,
    code,
    jobs,
    alive,
    demo,
    close,
  ],
});
