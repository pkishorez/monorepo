import { statusLine, statusTone } from '@kestack/connect-plugin';
import type { StatusTone } from '@kestack/connect-plugin';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type AccountShape,
  APP_TAB,
  type CatalogPlugin,
  type Change,
  type Computer,
  COMPUTERS_TAB,
  type Instance,
  type SettingsTab,
  type Write,
} from './shape.ts';

type Connected = InstanceOf<typeof AccountShape, 'Connected'>['state'];
type Account = Pick<InstanceOf<typeof AccountShape>, 'model' | 'state'>;

export type Pending = 'add' | 'stop' | 'start' | 'delete';

export const targetOf = (change: Change) =>
  change._tag === 'Rename'
    ? `${change.computer}#rename`
    : change._tag === 'Remove'
      ? `${change.computer}#remove`
      : `${change.computer}/${change.plugin}/${change.name}`;

const instanceAt = (plugin: string, name: string) => (instance: Instance) =>
  instance.plugin === plugin && instance.name === name;

export const confirmedBy = (
  change: Change,
  computers: ReadonlyArray<Computer>,
) => {
  const computer = computers.find(({ id }) => id === change.computer);
  if (change._tag === 'Remove') return computer === undefined;
  if (computer === undefined) return false;
  if (change._tag === 'Rename')
    return computer.name === (change.displayName ?? computer.reported);
  const instance = computer.instances.find(
    instanceAt(change.plugin, change.name),
  );
  switch (change._tag) {
    case 'Add':
      return instance !== undefined;
    case 'Delete':
      return instance === undefined;
    case 'Stop':
      return instance?.running === false;
    case 'Start':
      return instance?.running === true;
  }
};

const pendingWrites = (writes: ReadonlyArray<Write>) =>
  writes.filter((write) => write.phase !== 'failed');

const pendingOf = (
  writes: ReadonlyArray<Write>,
  computer: string,
  plugin: string,
  name: string,
): Pending | null => {
  const write = pendingWrites(writes).find(
    ({ id }) => id === `${computer}/${plugin}/${name}`,
  );
  switch (write?.change._tag) {
    case 'Add':
      return 'add';
    case 'Stop':
      return 'stop';
    case 'Start':
      return 'start';
    case 'Delete':
      return 'delete';
    default:
      return null;
  }
};

const failureOf = (writes: ReadonlyArray<Write>, id: string) =>
  writes.find((write) => write.id === id && write.phase === 'failed') ?? null;

const addedOn = (computer: Computer, writes: ReadonlyArray<Write>) =>
  pendingWrites(writes).flatMap(({ change }) =>
    change._tag === 'Add' &&
    change.computer === computer.id &&
    !computer.instances.some(instanceAt(change.plugin, change.name))
      ? [
          {
            plugin: change.plugin,
            name: change.name,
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
  add: 'Adding…',
  stop: 'Stopping…',
  start: 'Starting…',
  delete: 'Deleting…',
} as const satisfies Record<Pending, string>;

export const shownOf = (
  instance: Instance,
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
  const { status, running } = instance;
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

export interface InstanceRow {
  readonly name: string;
  readonly runner: Instance['runner'];
  readonly running: boolean;
  readonly shown: Shown;
  readonly pending: Pending | null;
  readonly failure: Write | null;
}

export interface PluginRow {
  readonly single: InstanceRow | null;
  readonly plugin: string;
  readonly title: string;
  readonly about: string;
  readonly local: boolean;
  readonly instances: ReadonlyArray<InstanceRow>;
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
  readonly available: ReadonlyArray<PluginRow>;
}

const pluginsOf = (
  computer: Computer,
  catalog: ReadonlyArray<CatalogPlugin>,
) => [
  ...catalog.map((entry) => ({ ...entry, local: false })),
  ...computer.locals.map((local) => ({ ...local, local: true })),
];

const rowOf = (
  computer: Computer,
  writes: ReadonlyArray<Write>,
): ((plugin: {
  readonly name: string;
  readonly title: string;
  readonly about: string;
  readonly local: boolean;
}) => PluginRow) => {
  const instances = [...computer.instances, ...addedOn(computer, writes)];
  const instancesOf = (name: string): ReadonlyArray<InstanceRow> =>
    instances
      .filter((instance) => instance.plugin === name)
      .map((instance) => {
        const pending = pendingOf(writes, computer.id, name, instance.name);
        return {
          name: instance.name,
          runner: instance.runner,
          running: instance.running,
          shown: shownOf(instance, computer.online, pending),
          pending,
          failure: failureOf(writes, `${computer.id}/${name}/${instance.name}`),
        };
      })
      .filter(
        (row) =>
          row.pending !== 'delete' ||
          writes.some(
            (write) =>
              write.phase === 'pending' &&
              write.id === `${computer.id}/${name}/${row.name}`,
          ),
      );
  const addFailureOf = (name: string): Write | null =>
    writes.find(
      (write) =>
        write.phase === 'failed' &&
        write.change._tag === 'Add' &&
        write.change.computer === computer.id &&
        write.change.plugin === name &&
        !instances.some(instanceAt(name, write.change.name)),
    ) ?? null;
  return ({ name, title, about, local }) => {
    const rows = instancesOf(name);
    return {
      single: rows.length === 1 && rows[0]?.name === 'default' ? rows[0] : null,
      plugin: name,
      title,
      about,
      local,
      instances: rows,
      failure: addFailureOf(name),
    };
  };
};

export const computerRowsOf = ({
  computers,
  catalog,
  writes,
}: Connected): ReadonlyArray<ComputerRow> =>
  computers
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
      const rows = pluginsOf(computer, catalog).map(rowOf(computer, writes));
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
        enabled: rows.filter((row) => row.instances.length > 0),
        available: rows.filter((row) => row.instances.length === 0),
      };
    });

export interface PluginTab {
  readonly id: string;
  readonly plugin: string;
  readonly computer: string | null;
  readonly title: string;
  readonly label: string;
  readonly description: string;
  readonly badge: 'busy' | 'failed' | null;
  readonly running: boolean;
  readonly places: ReadonlyArray<{
    readonly computer: string;
    readonly computerName: string;
    readonly online: boolean;
    readonly instance: InstanceRow;
  }>;
}

const badgeOf = (
  rows: ReadonlyArray<{ readonly instance: InstanceRow }>,
): PluginTab['badge'] =>
  rows.some(({ instance }) => instance.shown.tone === 'failed')
    ? 'failed'
    : !rows.some(({ instance }) => instance.shown.ready) &&
        rows.some(({ instance }) => instance.shown.tone === 'busy')
      ? 'busy'
      : null;

export const pluginTabsOf = (state: Connected): ReadonlyArray<PluginTab> => {
  const rows = computerRowsOf(state);
  const placesOf = (plugin: string, local: boolean, only: string | null) =>
    rows.flatMap((computer) =>
      only !== null && computer.id !== only
        ? []
        : computer.enabled
            .filter((row) => row.plugin === plugin && row.local === local)
            .flatMap((row) =>
              row.instances.map((instance) => ({
                computer: computer.id,
                computerName: computer.name,
                online: computer.online,
                instance,
              })),
            ),
    );
  const official = state.catalog.flatMap((entry) => {
    const places = placesOf(entry.name, false, null);
    return places.length === 0
      ? []
      : [
          {
            id: `plugin:${entry.name}`,
            plugin: entry.name,
            computer: null,
            title: entry.title,
            places,
          },
        ];
  });
  const locals = rows.flatMap((computer) =>
    computer.enabled
      .filter((row) => row.local)
      .map((row) => ({
        id: `local:${computer.id}:${row.plugin}`,
        plugin: row.plugin,
        computer: computer.id,
        computerName: computer.name,
        title: row.title,
        places: placesOf(row.plugin, true, computer.id),
      })),
  );
  const titles = [...official, ...locals].map(({ title }) => title);
  const clashes = (title: string) =>
    titles.filter((each) => each === title).length > 1;
  return [
    ...official.map((tab) => ({
      ...tab,
      label: tab.title,
      description: tab.title,
      badge: badgeOf(tab.places),
      running: tab.places.some(({ instance }) => instance.shown.ready),
    })),
    ...locals.map(({ computerName, ...tab }) => ({
      ...tab,
      label: clashes(tab.title) ? `${tab.title} · ${computerName}` : tab.title,
      description: `${tab.title} on ${computerName}`,
      badge: badgeOf(tab.places),
      running: tab.places.some(({ instance }) => instance.shown.ready),
    })),
  ];
};

export const computersBadgeOf = (state: Connected): 'failed' | null =>
  state.writes.some((write) => write.phase === 'failed') ? 'failed' : null;

export const stoppedTabOf = (state: Connected, key: string): PluginTab | null =>
  pluginTabsOf(state).find((tab) => tab.id === key && !tab.running) ?? null;

export const isSettingsTab = (tab: string): tab is SettingsTab =>
  tab === COMPUTERS_TAB || tab === APP_TAB;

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
  return { plugin: tab?.plugin ?? key, computer: tab?.computer ?? null };
};

export const pageTitleOf = (account: Account, key: string) =>
  tabOf(account, key)?.title ?? key;

const INSTANCE_NAME = /^[a-z0-9][a-z0-9-]*$/;

export const nameProblemOf = (
  name: string,
  taken: ReadonlyArray<string>,
): string | null => {
  if (name.length === 0) return 'Give it a name.';
  if (name.length > 32) return 'Keep it to 32 characters or fewer.';
  if (!INSTANCE_NAME.test(name))
    return 'Use lowercase letters, digits and dashes, starting with a letter or digit.';
  if (taken.includes(name)) return `There’s already an instance named ${name}.`;
  return null;
};

export type Standing = 'starting' | 'failed' | 'offline' | 'stopped';

export const standingOf = (tab: PluginTab): Standing => {
  const shown = tab.places.map(({ instance }) => instance.shown);
  if (shown.some((each) => each.tone === 'busy' && !each.stale))
    return 'starting';
  if (shown.some((each) => each.tone === 'failed' && !each.stale))
    return 'failed';
  if (tab.places.every(({ online }) => !online)) return 'offline';
  return 'stopped';
};

export const attemptOf = (change: Change): string => {
  switch (change._tag) {
    case 'Add':
      return change.name === 'default'
        ? 'Couldn’t enable it.'
        : `Couldn’t add ${change.name}.`;
    case 'Stop':
      return `Couldn’t stop ${change.name}.`;
    case 'Start':
      return `Couldn’t start ${change.name}.`;
    case 'Delete':
      return `Couldn’t delete ${change.name}.`;
    case 'Rename':
      return 'Couldn’t rename this Computer.';
    case 'Remove':
      return 'Couldn’t remove this Computer.';
  }
};

export interface PluginRelease {
  readonly id: string;
  readonly plugin: string;
  readonly title: string;
  readonly place: string | null;
  readonly hash: string;
  readonly line: string | null;
  readonly minConnect: string | null;
}

const SHORT_HASH = 7;

const shortHashOf = (hash: string) => hash.slice(0, SHORT_HASH);

export const pluginReleasesOf = (
  state: Connected,
): ReadonlyArray<PluginRelease> =>
  pluginTabsOf(state).flatMap((tab): ReadonlyArray<PluginRelease> => {
    if (tab.computer === null) {
      const entry = state.catalog.find(({ name }) => name === tab.plugin);
      return entry === undefined
        ? []
        : [
            {
              id: tab.id,
              plugin: tab.plugin,
              title: tab.title,
              place: null,
              hash: shortHashOf(entry.hash),
              line: entry.line === '' ? null : entry.line,
              minConnect: entry.minConnect === '' ? null : entry.minConnect,
            },
          ];
    }
    const computer = state.computers.find(({ id }) => id === tab.computer);
    const local = computer?.locals.find(({ name }) => name === tab.plugin);
    return computer === undefined || local === undefined
      ? []
      : [
          {
            id: tab.id,
            plugin: tab.plugin,
            title: tab.title,
            place: computer.name,
            hash: shortHashOf(local.hash),
            line: null,
            minConnect: null,
          },
        ];
  });
