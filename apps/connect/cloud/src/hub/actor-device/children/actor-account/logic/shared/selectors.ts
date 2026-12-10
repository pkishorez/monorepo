import { statusLine, statusTone } from '@kestack/connect-protocol/heartbeat';
import type { StatusTone } from '@kestack/connect-protocol/heartbeat';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type AccountShape,
  type Change,
  type Computer,
  type ComputerPlugin,
  COMPUTERS_TAB,
  type Plugin,
  SETTINGS_TAB,
  type Write,
} from './shape.ts';

type Listed = InstanceOf<typeof AccountShape, 'Listed'>['state'];
type Account = Pick<InstanceOf<typeof AccountShape>, 'model' | 'state'>;

export interface Shown {
  readonly tone: StatusTone;
  readonly stale: boolean;
  readonly line: string;
  readonly ready: boolean;
}

export const shownOf = (plugin: ComputerPlugin, online: boolean): Shown => {
  const { status, running } = plugin;
  if (!online)
    return {
      tone: running ? statusTone(status) : 'idle',
      stale: true,
      line: running ? `Last known: ${statusLine(status)}` : 'Stopped',
      ready: false,
    };
  if (!running)
    return status === null || status._tag === 'Stopped'
      ? { tone: 'idle', stale: false, line: 'Stopped', ready: false }
      : { tone: 'busy', stale: false, line: 'Stopping…', ready: false };
  if (status === null)
    return {
      tone: 'busy',
      stale: false,
      line: 'Waiting for its first report',
      ready: false,
    };
  if (status._tag === 'Stopped')
    return { tone: 'busy', stale: false, line: 'Starting…', ready: false };
  return {
    tone: statusTone(status),
    stale: false,
    line: statusLine(status),
    ready: status._tag === 'Ready',
  };
};

const titled = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

export const titleOf = (
  computers: ReadonlyArray<Computer>,
  plugin: string,
): string =>
  computers
    .flatMap(({ plugins }) => plugins)
    .find((each) => each.plugin === plugin && each.title !== null)?.title ??
  titled(plugin);

export const targetOf = (change: Change) => {
  switch (change._tag) {
    case 'Rename':
      return `${change.computer}#rename`;
    case 'RemoveComputer':
      return `${change.computer}#remove`;
    case 'RemovePlugin':
      return `#remove/${change.plugin}`;
    default:
      return `${change.computer}/${change.plugin}`;
  }
};

export const writesChosen = (
  writes: ReadonlyArray<Write>,
  change: Change,
): ReadonlyArray<Write> | null => {
  const id = targetOf(change);
  return writes.some((write) => write.id === id && write.failed === null)
    ? null
    : [
        ...writes.filter((write) => write.id !== id),
        { id, change, failed: null },
      ];
};

export const writesEnded = (
  writes: ReadonlyArray<Write>,
  id: string,
  reason: string | null,
): ReadonlyArray<Write> =>
  writes.flatMap((write) =>
    write.id !== id || write.failed !== null
      ? [write]
      : reason === null
        ? []
        : [{ ...write, failed: reason }],
  );

export const writesDismissed = (
  writes: ReadonlyArray<Write>,
  id: string,
): ReadonlyArray<Write> =>
  writes.filter((write) => write.id !== id || write.failed === null);

export const pendingOf = (
  writes: ReadonlyArray<Write>,
  id: string,
): Change | null =>
  writes.find((write) => write.id === id && write.failed === null)?.change ??
  null;

export const failureOf = (
  writes: ReadonlyArray<Write>,
  id: string,
): Write | null =>
  writes.find((write) => write.id === id && write.failed !== null) ?? null;

export const attemptOf = (change: Change): string => {
  switch (change._tag) {
    case 'TurnOn':
      return 'Couldn’t turn it on.';
    case 'TurnOff':
      return 'Couldn’t turn it off.';
    case 'Stop':
      return 'Couldn’t stop it.';
    case 'Start':
      return 'Couldn’t start it.';
    case 'Rename':
      return 'Couldn’t rename this Computer.';
    case 'RemoveComputer':
      return 'Couldn’t remove this Computer.';
    case 'RemovePlugin':
      return 'Couldn’t remove it.';
  }
};

export type Standing =
  | 'running'
  | 'starting'
  | 'failed'
  | 'offline'
  | 'stopped';

export interface Place {
  readonly computer: string;
  readonly online: boolean;
  readonly shown: Shown;
}

export interface PluginTab {
  readonly id: string;
  readonly plugin: string;
  readonly title: string;
  readonly badge: 'busy' | 'failed' | null;
  readonly standing: Standing;
  readonly places: ReadonlyArray<Place>;
}

const placesOf = (
  computers: ReadonlyArray<Computer>,
  plugin: string,
): ReadonlyArray<Place> =>
  computers.flatMap((computer) =>
    computer.plugins
      .filter((each) => each.plugin === plugin && each.on)
      .map((each) => ({
        computer: computer.name,
        online: computer.online,
        shown: shownOf(each, computer.online),
      })),
  );

const standingOf = (places: ReadonlyArray<Place>): Standing => {
  const shown = places.map((place) => place.shown);
  if (shown.some((each) => each.ready)) return 'running';
  if (shown.some((each) => each.tone === 'busy' && !each.stale))
    return 'starting';
  if (shown.some((each) => each.tone === 'failed' && !each.stale))
    return 'failed';
  if (places.every(({ online }) => !online)) return 'offline';
  return 'stopped';
};

const badgeOf = (places: ReadonlyArray<Place>): PluginTab['badge'] =>
  places.some(({ shown }) => shown.tone === 'failed' && !shown.stale)
    ? 'failed'
    : standingOf(places) === 'starting'
      ? 'busy'
      : null;

export const PLUGIN_TAB = 'plugin:';

export const pluginTabsOf = ({
  computers,
  plugins,
}: Pick<Listed, 'computers' | 'plugins'>): ReadonlyArray<PluginTab> =>
  plugins.flatMap(({ name }: Plugin) => {
    const places = placesOf(computers, name);
    return places.length === 0
      ? []
      : [
          {
            id: `${PLUGIN_TAB}${name}`,
            plugin: name,
            title: titleOf(computers, name),
            badge: badgeOf(places),
            standing: standingOf(places),
            places,
          },
        ];
  });

const isFixedTab = (tab: string) =>
  tab === COMPUTERS_TAB || tab === SETTINGS_TAB;

export const currentTabOf = ({ state, model }: Account): string => {
  if (state._tag !== 'Listed') return COMPUTERS_TAB;
  const chosen = model.tab;
  if (chosen === null) return COMPUTERS_TAB;
  if (isFixedTab(chosen)) return chosen;
  return pluginTabsOf(state).some(({ id }) => id === chosen)
    ? chosen
    : COMPUTERS_TAB;
};

export const tabKeysOf = (account: Account): ReadonlyArray<string> => {
  const { state, model } = account;
  if (state._tag !== 'Listed') return [];
  const current = currentTabOf(account);
  return pluginTabsOf(state)
    .map(({ id }) => id)
    .filter((id) => id === current || model.visited.includes(id));
};

const tabOf = ({ state }: Account, key: string) =>
  state._tag === 'Listed'
    ? (pluginTabsOf(state).find(({ id }) => id === key) ?? null)
    : null;

export const tabInputOf = (_: Account, key: string) => ({
  plugin: key.slice(PLUGIN_TAB.length),
});

export const tabPropsOf = (account: Account, key: string) => {
  const tab = tabOf(account, key);
  return {
    title: tab?.title ?? titled(key.slice(PLUGIN_TAB.length)),
    standing: tab?.standing ?? ('stopped' as const),
    places: (tab?.places ?? []).map(({ computer, online, shown }) => ({
      computer,
      online,
      line: shown.line,
      tone: shown.tone,
      stale: shown.stale,
    })),
  };
};
