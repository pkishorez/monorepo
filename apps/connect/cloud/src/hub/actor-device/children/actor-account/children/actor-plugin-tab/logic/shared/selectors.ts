import type { InstanceOf } from '@kestack/kabuki/types';
import type { PluginTabShape, Standing } from './shape.ts';

type Tab = Pick<InstanceOf<typeof PluginTabShape>, 'state' | 'props'>;

export const urlOf = ({ state }: Pick<Tab, 'state'>) =>
  state._tag === 'Loading' || state._tag === 'Shown' ? state.url : null;

export const isOpen = ({ props }: Pick<Tab, 'props'>) =>
  props.standing === 'running';

const HEADLINE = {
  starting: (title: string) => `${title} is getting ready`,
  failed: (title: string) => `${title} ran into a problem`,
  offline: (title: string) => `${title} is on a Computer that’s offline`,
  stopped: (title: string) => `${title} isn’t running`,
} as const satisfies Record<
  Exclude<Standing, 'running'>,
  (title: string) => string
>;

const ABOUT = {
  starting: 'It opens here as soon as it’s ready.',
  failed: 'It opens here once it runs again.',
  offline: 'It opens here once that Computer is back online.',
  stopped: 'Start it on a Computer to open it here.',
} as const satisfies Record<Exclude<Standing, 'running'>, string>;

export const closedOf = ({ props }: Pick<Tab, 'props'>) =>
  props.standing === 'running'
    ? null
    : {
        headline: HEADLINE[props.standing](props.title),
        about: ABOUT[props.standing],
      };
