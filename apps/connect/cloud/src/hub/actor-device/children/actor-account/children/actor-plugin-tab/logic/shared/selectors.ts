import type { InstanceOf } from '@kestack/kabuki/types';
import type { PluginTabShape, Standing } from './shape.ts';

type Tab = Pick<InstanceOf<typeof PluginTabShape>, 'state' | 'props'>;

export const urlOf = ({ state }: Pick<Tab, 'state'>) =>
  state._tag === 'Loading' || state._tag === 'Shown' ? state.url : null;

const OPENS: ReadonlyArray<Standing> = ['running', 'offline'];

export const isOpen = ({ props }: Pick<Tab, 'props'>) =>
  OPENS.includes(props.standing);

export const framedUrlOf = (tab: Tab) =>
  tab.state._tag === 'Shown' || isOpen(tab) ? urlOf(tab) : null;

export const brokenOf = ({
  props,
}: Pick<Tab, 'props'>): ReadonlyArray<string> =>
  props.places
    .filter(({ online, why }) => online && why !== null)
    .map(({ id }) => id);

type Closed = Exclude<Standing, 'running' | 'offline'>;

const HEADLINE = {
  starting: (title: string) => `${title} is getting ready`,
  failed: (title: string) => `${title} isn’t working`,
  stopped: (title: string) => `${title} isn’t running`,
} as const satisfies Record<Closed, (title: string) => string>;

const ABOUT = {
  starting: 'It opens here as soon as it’s ready.',
  failed: 'It opens here once it works on one of your Computers.',
  stopped: 'Start it on a Computer to open it here.',
} as const satisfies Record<Closed, string>;

const TONE = {
  starting: 'busy',
  failed: 'failed',
  stopped: 'idle',
} as const satisfies Record<Closed, string>;

export const closedOf = ({ props }: Pick<Tab, 'props'>) =>
  props.standing === 'running' || props.standing === 'offline'
    ? null
    : {
        headline: HEADLINE[props.standing](props.title),
        about: ABOUT[props.standing],
        tone: TONE[props.standing],
      };
