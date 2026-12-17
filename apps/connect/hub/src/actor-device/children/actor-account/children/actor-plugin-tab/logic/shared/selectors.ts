import { CHAT_QUERY } from '@kestack/connect-plugin-contract/shared';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { PluginTabShape, Standing } from './shape.ts';

type Full = InstanceOf<typeof PluginTabShape>;

type Tab = Pick<Full, 'state' | 'props'>;

type Placed = Tab & Pick<Full, 'model'>;

export const urlOf = ({ state }: Pick<Tab, 'state'>) =>
  state._tag === 'Loading' || state._tag === 'Shown' ? state.url : null;

const OPENS: ReadonlyArray<Standing> = ['running', 'offline'];

export const isOpen = ({ props }: Pick<Tab, 'props'>) =>
  OPENS.includes(props.standing);

const SETTLED: ReadonlyArray<Tab['state']['_tag']> = [
  'Shown',
  'Failed',
  'NotInstalled',
];

export const hasSettled = ({ state }: Pick<Tab, 'state'>) =>
  SETTLED.includes(state._tag);

export const hasFailed = ({ state }: Pick<Tab, 'state'>) =>
  state._tag === 'Failed' || state._tag === 'NotInstalled';

const KEPT: ReadonlyArray<Tab['state']['_tag']> = [
  'Installing',
  'NotInstalled',
  'Loading',
  'Shown',
  'Failed',
];

export const keepsPage = ({ model, state }: Pick<Full, 'model' | 'state'>) =>
  model.local && KEPT.includes(state._tag);

const withChat = (url: string, chat: string | null) => {
  const [page = url] = url.split('#', 1);
  return chat === null
    ? page
    : `${page}#${CHAT_QUERY}=${encodeURIComponent(chat)}`;
};

export const framedUrlOf = (tab: Tab) => {
  const url = tab.state._tag === 'Shown' || isOpen(tab) ? urlOf(tab) : null;
  return url === null ? null : withChat(url, tab.props.chat);
};

export const brokenOf = ({
  props,
}: Pick<Tab, 'props'>): ReadonlyArray<string> =>
  props.places
    .filter(({ online, why }) => online && why !== null)
    .map(({ id }) => id);

export interface Message {
  readonly about: 'starting' | 'failed' | 'stopped' | 'page';
  readonly title: string;
  readonly text: string;
  readonly offers: 'reload' | 'computers' | 'retry' | null;
}

const closedOf = ({ props }: Pick<Tab, 'props'>): Message | null => {
  const { title, standing, places } = props;
  switch (standing) {
    case 'running':
    case 'offline':
      return null;
    case 'starting': {
      const place = places.find(
        ({ online, tone }) => online && tone === 'busy',
      );
      return {
        about: 'starting',
        title: `Getting ${title} ready…`,
        text:
          place === undefined
            ? 'It opens here as soon as it’s ready.'
            : `${place.computer}: ${place.line}`,
        offers: null,
      };
    }
    case 'failed': {
      const place = places.find(({ online, why }) => online && why !== null);
      return {
        about: 'failed',
        title: `${title} isn’t working`,
        text:
          place === undefined
            ? 'It opens here once it works on one of your Computers.'
            : `On ${place.computer}: ${place.why}`,
        offers: place === undefined ? 'computers' : 'reload',
      };
    }
    case 'stopped':
      return {
        about: 'stopped',
        title: `${title} is stopped`,
        text: 'Start it on a Computer to open it here.',
        offers: 'computers',
      };
  }
};

export const messageOf = (tab: Placed): Message | null => {
  if (framedUrlOf(tab) !== null) return null;
  const closed = closedOf(tab);
  if (closed !== null) return closed;
  switch (tab.state._tag) {
    case 'Failed':
      return {
        about: 'page',
        title: `${tab.props.title} didn’t open`,
        text: 'One of its Computers must be online the first time.',
        offers: 'retry',
      };
    case 'NotInstalled':
      return tab.model.local
        ? {
            about: 'page',
            title: `${tab.props.title} didn’t download`,
            text: 'It downloads once, then opens on this phone even offline.',
            offers: 'retry',
          }
        : {
            about: 'page',
            title: `${tab.props.title} didn’t open`,
            text: 'Cloud gives its page while one of its Computers is online.',
            offers: 'retry',
          };
    default:
      return null;
  }
};

export const noteOf = (tab: Placed): string | null => {
  switch (messageOf(tab)?.offers) {
    case 'reload':
      return tab.model.refused === null
        ? null
        : `Couldn’t reload it. ${tab.model.refused}`;
    case 'retry':
      return tab.state._tag === 'Failed' || tab.state._tag === 'NotInstalled'
        ? tab.state.why
        : null;
    default:
      return null;
  }
};
