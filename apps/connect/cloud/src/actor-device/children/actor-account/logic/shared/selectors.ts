import { statusLine, statusTone } from '@kestack/connect-protocol/heartbeat';
import type { StatusTone } from '@kestack/connect-protocol/heartbeat';
import { ofPluginId } from '@kestack/connect-protocol/forward';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type AccountShape,
  type Change,
  type CollectionPlugin,
  type Computer,
  COMPUTERS_TAB,
  HUB_TAB,
  type Plugin,
  type SettingsTab,
  type Write,
} from './shape.ts';

type Connected = InstanceOf<typeof AccountShape, 'Connected'>['state'];
type Account = Pick<InstanceOf<typeof AccountShape>, 'model' | 'state'>;

export type Pending = 'on' | 'stop' | 'start' | 'off';

export const targetOf = (change: Change) => {
  switch (change._tag) {
    case 'Rename':
      return `${change.computer}#rename`;
    case 'Remove':
      return `${change.computer}#remove`;
    case 'Delete':
      return `#delete/${change.plugin}`;
    default:
      return `${change.computer}/${change.plugin}`;
  }
};

const pluginAt = (plugin: string) => (on: Plugin) => on.plugin === plugin;

const isOwn = (name: string) => (entry: CollectionPlugin) =>
  entry.name === name && entry.owner !== null;

export const confirmedBy = (
  change: Change,
  computers: ReadonlyArray<Computer>,
  collection: ReadonlyArray<CollectionPlugin>,
) => {
  if (change._tag === 'Delete') return !collection.some(isOwn(change.plugin));
  const computer = computers.find(({ id }) => id === change.computer);
  if (change._tag === 'Remove') return computer === undefined;
  if (computer === undefined) return false;
  if (change._tag === 'Rename')
    return computer.name === (change.displayName ?? computer.reported);
  const on = computer.plugins.find(pluginAt(change.plugin));
  switch (change._tag) {
    case 'TurnOn':
      return on?.runner === change.runner;
    case 'TurnOff':
      return on === undefined;
    case 'Stop':
      return on?.running === false;
    case 'Start':
      return on?.running === true;
  }
};

const pendingWrites = (writes: ReadonlyArray<Write>) =>
  writes.filter((write) => write.phase !== 'failed');

const pendingOf = (
  writes: ReadonlyArray<Write>,
  computer: string,
  plugin: string,
): Pending | null => {
  const write = pendingWrites(writes).find(
    ({ id }) => id === `${computer}/${plugin}`,
  );
  switch (write?.change._tag) {
    case 'TurnOn':
      return 'on';
    case 'Stop':
      return 'stop';
    case 'Start':
      return 'start';
    case 'TurnOff':
      return 'off';
    default:
      return null;
  }
};

const failureOf = (writes: ReadonlyArray<Write>, id: string) =>
  writes.find((write) => write.phase === 'failed' && write.id === id) ?? null;

const turningOnOf = (
  computer: Computer,
  writes: ReadonlyArray<Write>,
): ReadonlyArray<Plugin> =>
  pendingWrites(writes).flatMap(({ change }) =>
    change._tag === 'TurnOn' &&
    change.computer === computer.id &&
    !computer.plugins.some(pluginAt(change.plugin))
      ? [
          {
            plugin: change.plugin,
            runner: change.runner,
            running: true,
            status: null,
          },
        ]
      : [],
  );

const renamedTo = (computer: Computer, writes: ReadonlyArray<Write>) => {
  const rename = pendingWrites(writes).find(
    ({ change }) => change._tag === 'Rename' && change.computer === computer.id,
  )?.change;
  return rename?._tag === 'Rename'
    ? (rename.displayName ?? computer.reported)
    : computer.name;
};

const deleteOf = (writes: ReadonlyArray<Write>, plugin: string) =>
  pendingWrites(writes).find(({ id }) => id === `#delete/${plugin}`) ?? null;

const shownCollection = ({ collection, writes }: Connected) =>
  collection.filter(
    (entry) =>
      entry.owner === null || deleteOf(writes, entry.name)?.phase !== 'sent',
  );

const removing = (computer: Computer, writes: ReadonlyArray<Write>) =>
  pendingWrites(writes).find(
    ({ change }) => change._tag === 'Remove' && change.computer === computer.id,
  ) ?? null;

export interface Shown {
  readonly tone: StatusTone;
  readonly stale: boolean;
  readonly line: string;
  readonly ready: boolean;
}

const PENDING_LINE = {
  on: 'Turning on…',
  stop: 'Stopping…',
  start: 'Starting…',
  off: 'Turning off…',
} as const satisfies Record<Pending, string>;

export const shownOf = (
  plugin: Plugin,
  online: boolean,
  pending: Pending | null,
): Shown => {
  if (pending !== null)
    return {
      tone: 'busy',
      stale: false,
      line: PENDING_LINE[pending],
      ready: false,
    };
  const { status, running } = plugin;
  if (!online)
    return {
      tone: running ? statusTone(status) : 'idle',
      stale: true,
      line: running ? statusLine(status) : 'Stopped',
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

export interface OnRow {
  readonly runner: Plugin['runner'];
  readonly running: boolean;
  readonly shown: Shown;
  readonly pending: Pending | null;
}

export interface PluginRow {
  readonly plugin: string;
  readonly title: string;
  readonly about: string;
  readonly yours: boolean;
  readonly on: OnRow | null;
  readonly failure: Write | null;
}

export interface ComputerRow {
  readonly id: string;
  readonly name: string;
  readonly reported: string;
  readonly online: boolean;
  readonly lastSeen: number;
  readonly outdated: boolean;
  readonly removing: boolean;
  readonly renaming: boolean;
  readonly failure: Write | null;
  readonly enabled: ReadonlyArray<PluginRow>;
  readonly official: ReadonlyArray<PluginRow>;
  readonly yours: ReadonlyArray<PluginRow>;
}

const rowOf = (
  computer: Computer,
  writes: ReadonlyArray<Write>,
): ((plugin: CollectionPlugin) => PluginRow) => {
  const plugins = [...computer.plugins, ...turningOnOf(computer, writes)];
  const onOf = (name: string): OnRow | null => {
    const found = plugins.find(pluginAt(name));
    if (found === undefined) return null;
    const pending = pendingOf(writes, computer.id, name);
    const leaving =
      pending === 'off' &&
      !writes.some(
        (write) =>
          write.phase === 'pending' && write.id === `${computer.id}/${name}`,
      );
    return leaving
      ? null
      : {
          runner: found.runner,
          running: found.running,
          shown: shownOf(found, computer.online, pending),
          pending,
        };
  };
  return ({ name, title, about, owner }) => ({
    plugin: name,
    title,
    about,
    yours: owner !== null,
    on: onOf(name),
    failure: failureOf(writes, `${computer.id}/${name}`),
  });
};

export const computerRowsOf = (
  state: Connected,
): ReadonlyArray<ComputerRow> => {
  const { computers, writes } = state;
  const collection = shownCollection(state);
  return computers
    .filter(
      (computer) =>
        !writes.some(
          (write) =>
            write.phase === 'sent' &&
            write.change._tag === 'Remove' &&
            write.change.computer === computer.id,
        ),
    )
    .map((computer) => {
      const rows = collection.map(rowOf(computer, writes));
      return {
        id: computer.id,
        name: renamedTo(computer, writes),
        reported: computer.reported,
        online: computer.online,
        lastSeen: computer.lastSeen,
        outdated: computer.outdated,
        removing: removing(computer, writes) !== null,
        renaming: pendingWrites(writes).some(
          ({ change }) =>
            change._tag === 'Rename' && change.computer === computer.id,
        ),
        failure:
          failureOf(writes, `${computer.id}#rename`) ??
          failureOf(writes, `${computer.id}#remove`),
        enabled: rows.filter((row) => row.on !== null),
        official: rows.filter((row) => row.on === null && !row.yours),
        yours: rows.filter((row) => row.on === null && row.yours),
      };
    });
};

export interface YoursRow {
  readonly plugin: string;
  readonly title: string;
  readonly about: string;
  readonly deleting: boolean;
  readonly failure: Write | null;
}

export const yoursOf = (state: Connected): ReadonlyArray<YoursRow> =>
  shownCollection(state).flatMap((entry) =>
    entry.owner === null
      ? []
      : [
          {
            plugin: entry.name,
            title: entry.title,
            about: entry.about,
            deleting: deleteOf(state.writes, entry.name) !== null,
            failure: failureOf(state.writes, `#delete/${entry.name}`),
          },
        ],
  );

export interface PluginTab {
  readonly id: string;
  readonly plugin: string;
  readonly owner: string | null;
  readonly title: string;
  readonly label: string;
  readonly description: string;
  readonly badge: 'busy' | 'failed' | null;
  readonly running: boolean;
  readonly places: ReadonlyArray<{
    readonly computer: string;
    readonly computerName: string;
    readonly online: boolean;
    readonly on: OnRow;
    readonly failure: Write | null;
  }>;
}

const badgeOf = (
  rows: ReadonlyArray<{ readonly on: OnRow }>,
): PluginTab['badge'] =>
  rows.some(({ on }) => on.shown.tone === 'failed')
    ? 'failed'
    : !rows.some(({ on }) => on.shown.ready) &&
        rows.some(({ on }) => on.shown.tone === 'busy')
      ? 'busy'
      : null;

export const pluginTabsOf = (state: Connected): ReadonlyArray<PluginTab> => {
  const rows = computerRowsOf(state);
  const placesOf = (plugin: string) =>
    rows.flatMap((computer) =>
      computer.enabled
        .filter((row) => row.plugin === plugin)
        .flatMap((row) =>
          row.on === null
            ? []
            : [
                {
                  computer: computer.id,
                  computerName: computer.name,
                  online: computer.online,
                  on: row.on,
                  failure: row.failure,
                },
              ],
        ),
    );
  return shownCollection(state).flatMap((entry) => {
    const places = placesOf(entry.name);
    return places.length === 0
      ? []
      : [
          {
            id: `plugin:${entry.name}`,
            plugin: entry.name,
            owner: entry.owner,
            title: entry.title,
            label: entry.title,
            description: entry.title,
            badge: badgeOf(places),
            running: places.some(({ on }) => on.shown.ready),
            places,
          },
        ];
  });
};

export const computersBadgeOf = (state: Connected): 'failed' | null =>
  state.writes.some((write) => write.phase === 'failed') ? 'failed' : null;

export const stoppedTabOf = (state: Connected, key: string): PluginTab | null =>
  pluginTabsOf(state).find((tab) => tab.id === key && !tab.running) ?? null;

export const isSettingsTab = (tab: string): tab is SettingsTab =>
  tab === COMPUTERS_TAB || tab === HUB_TAB;

export const settingsTabOf = ({ model }: Pick<Account, 'model'>): SettingsTab =>
  model.settings;

export const currentTabOf = ({ state, model }: Account): string => {
  if (state._tag !== 'Connected') return COMPUTERS_TAB;
  const tabs = pluginTabsOf(state);
  const chosen = model.tab;
  if (chosen !== null && isSettingsTab(chosen)) return chosen;
  if (chosen !== null && tabs.some(({ id }) => id === chosen)) return chosen;
  return tabs[0]?.id ?? COMPUTERS_TAB;
};

export const pageKeysOf = (account: Account): ReadonlyArray<string> => {
  const { state } = account;
  if (state._tag !== 'Connected') return [];
  const current = currentTabOf(account);
  return pluginTabsOf(state)
    .map(({ id }) => id)
    .filter((id) => id === current || account.model.visited.includes(id));
};

const tabOf = ({ state }: Account, key: string) =>
  state._tag === 'Connected'
    ? pluginTabsOf(state).find(({ id }) => id === key)
    : undefined;

export const pageOf = (account: Account, key: string) => {
  const tab = tabOf(account, key);
  const plugin = tab?.plugin ?? key;
  return {
    plugin: ofPluginId(plugin)?.plugin ?? plugin,
    owner: tab?.owner ?? null,
  };
};

export const pageTitleOf = (account: Account, key: string) =>
  tabOf(account, key)?.title ?? key;

export type Standing = 'starting' | 'failed' | 'offline' | 'stopped';

export const standingOf = (tab: PluginTab): Standing => {
  const shown = tab.places.map(({ on }) => on.shown);
  if (shown.some((each) => each.tone === 'busy' && !each.stale))
    return 'starting';
  if (shown.some((each) => each.tone === 'failed' && !each.stale))
    return 'failed';
  if (tab.places.every(({ online }) => !online)) return 'offline';
  return 'stopped';
};

export const attemptOf = (change: Change): string => {
  switch (change._tag) {
    case 'TurnOn':
      return 'Couldn’t turn it on.';
    case 'Stop':
      return 'Couldn’t stop it.';
    case 'Start':
      return 'Couldn’t start it.';
    case 'TurnOff':
      return 'Couldn’t turn it off.';
    case 'Rename':
      return 'Couldn’t rename this Computer.';
    case 'Remove':
      return 'Couldn’t remove this Computer.';
    case 'Delete':
      return 'Couldn’t delete it.';
  }
};

export interface PluginVersion {
  readonly id: string;
  readonly plugin: string;
  readonly title: string;
  readonly hash: string;
  readonly line: string | null;
  readonly minCli: string | null;
}

const SHORT_HASH = 7;

const shortHashOf = (hash: string) => hash.slice(0, SHORT_HASH);

export const pluginVersionsOf = (
  state: Connected,
): ReadonlyArray<PluginVersion> =>
  pluginTabsOf(state).flatMap((tab): ReadonlyArray<PluginVersion> => {
    const entry = state.collection.find(({ name }) => name === tab.plugin);
    return entry === undefined
      ? []
      : [
          {
            id: tab.id,
            plugin: tab.plugin,
            title: tab.title,
            hash: shortHashOf(entry.hash),
            line: entry.line === '' ? null : entry.line,
            minCli: entry.minCli === '' ? null : entry.minCli,
          },
        ];
  });
