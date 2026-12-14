import { Schema } from 'effect';
import {
  statusLine,
  statusTone,
} from '@kestack/connect-plugin-contract/shared';
import type {
  PluginStatus,
  StatusTone,
} from '@kestack/connect-plugin-contract/shared';
import type { Attention } from '@kestack/connect-plugin-contract/shared';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type AccountShape,
  type Change,
  type Computer,
  type ComputerPlugin,
  COMPUTERS_TAB,
  type Plugin,
  SETTINGS_TAB,
  type Permissions,
  type Write,
} from './shape.ts';

type Seen = InstanceOf<typeof AccountShape>;

interface Account {
  readonly model: Seen['model'];
  readonly data?: {
    readonly [K in keyof Seen['data']]?: Pick<Seen['data'][K], 'value'>;
  };
}

interface Placed extends Account {
  readonly props: Seen['props'];
}

export interface Listed {
  readonly _tag: 'Listed';
  readonly computers: ReadonlyArray<Computer>;
  readonly plugins: ReadonlyArray<Plugin>;
  readonly stale: string | null;
}

export type Listing =
  | { readonly _tag: 'Loading' }
  | { readonly _tag: 'Unreachable'; readonly reason: string }
  | Listed;

export const OFFLINE = 'This browser is offline.';

type Result<Row> =
  | { readonly _tag: 'Pending' }
  | {
      readonly _tag: 'Success';
      readonly value: ReadonlyArray<Row>;
      readonly stale: boolean;
      readonly fetching: boolean;
    }
  | {
      readonly _tag: 'Failure';
      readonly value: ReadonlyArray<Row> | null;
      readonly error: { readonly message: string };
    };

const resultOf = <Row>(
  entry: { readonly value: Result<Row> | null } | undefined,
): Result<Row> => entry?.value ?? { _tag: 'Pending' };

type Data = NonNullable<Account['data']>;

const onlineOf = (data: Data) => data.online?.value ?? true;

const rowsOf = <Row>(result: Result<Row>): ReadonlyArray<Row> =>
  result._tag === 'Pending' ? [] : (result.value ?? []);

const fresh = (result: Result<unknown>) =>
  result._tag === 'Success' && !result.stale;

export const listingOf = ({ data = {} }: Account): Listing => {
  const computers = resultOf(data.computers);
  const plugins = resultOf(data.plugins);
  if (computers._tag === 'Pending' || plugins._tag === 'Pending')
    return { _tag: 'Loading' };
  const failure =
    computers._tag === 'Failure'
      ? computers
      : plugins._tag === 'Failure'
        ? plugins
        : null;
  const computerRows = rowsOf(computers);
  const pluginRows = rowsOf(plugins);
  if (failure !== null && computerRows.length + pluginRows.length === 0)
    return { _tag: 'Unreachable', reason: failure.error.message };
  const stale =
    failure !== null ? failure.error.message : onlineOf(data) ? null : OFFLINE;
  return {
    _tag: 'Listed',
    stale,
    computers: computerRows.map((row) => ({
      id: row.id,
      name: row.name,
      reported: row.reported,
      kind: row.kind,
      online: stale === null && row.online,
      lastSeen: row.lastSeen,
      outdated: row.outdated,
      plugins: row.plugins,
    })),
    plugins: pluginRows.map(({ name, source, kind }) => ({
      name,
      source,
      kind,
    })),
  };
};

export const isListed = (account: Account) =>
  listingOf(account)._tag === 'Listed';

const listedOf = (account: Account): Listed => {
  const listing = listingOf(account);
  return listing._tag === 'Listed'
    ? listing
    : { _tag: 'Listed', computers: [], plugins: [], stale: null };
};

export const computersPropsOf = (account: Placed) => {
  const { computers, plugins, stale } = listedOf(account);
  return { computers, plugins, stale, email: account.props.active.email };
};

export const settingsPropsOf = (account: Placed) => {
  const { computers, plugins } = listedOf(account);
  return {
    ...account.props,
    computers,
    plugins,
    asked: account.model.computersAsked,
  };
};

const Plan = Schema.fromJsonString(
  Schema.Struct({ plugin: Schema.String, keep: Schema.Array(Schema.String) }),
);

export const phonePlansOf = ({ data = {} }: Account): ReadonlyArray<string> => {
  const computers = resultOf(data.computers);
  const plugins = resultOf(data.plugins);
  if (!onlineOf(data) || !fresh(computers) || !fresh(plugins)) return [];
  const listed = rowsOf(plugins).map(({ name }) => name);
  return listed.map((plugin) =>
    Schema.encodeSync(Plan)({
      plugin,
      keep: rowsOf(computers)
        .filter((computer) =>
          computer.plugins.some((each) => each.plugin === plugin && each.on),
        )
        .map(({ id }) => id)
        .sort(),
    }),
  );
};

export const planOf = Schema.decodeSync(Plan);

export interface Shown {
  readonly tone: StatusTone;
  readonly stale: boolean;
  readonly line: string;
  readonly ready: boolean;
  readonly why: string | null;
}

const lineOf = (status: PluginStatus | null) =>
  status?._tag === 'Failed' ? 'Not working' : statusLine(status);

const whyOf = (status: PluginStatus | null) =>
  status?._tag === 'Failed' ? status.why : null;

export const shownOf = (plugin: ComputerPlugin, online: boolean): Shown => {
  const { status, running } = plugin;
  if (!online)
    return {
      tone: running ? statusTone(status) : 'idle',
      stale: true,
      line: running ? `Last known: ${lineOf(status)}` : 'Stopped',
      ready: false,
      why: null,
    };
  if (!running)
    return status === null || status._tag === 'Stopped'
      ? { tone: 'idle', stale: false, line: 'Stopped', ready: false, why: null }
      : {
          tone: 'busy',
          stale: false,
          line: 'Stopping…',
          ready: false,
          why: null,
        };
  if (status === null)
    return {
      tone: 'busy',
      stale: false,
      line: 'Waiting for its first report',
      ready: false,
      why: null,
    };
  if (status._tag === 'Stopped')
    return {
      tone: 'busy',
      stale: false,
      line: 'Starting…',
      ready: false,
      why: null,
    };
  return {
    tone: statusTone(status),
    stale: false,
    line: lineOf(status),
    ready: status._tag === 'Ready',
    why: whyOf(status),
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
    case 'Reorder':
      return '#order';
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
    case 'Install':
      return 'Couldn’t add it.';
    case 'TurnOff':
      return 'Couldn’t turn it off.';
    case 'Stop':
      return 'Couldn’t stop it.';
    case 'Start':
      return 'Couldn’t start it.';
    case 'Reload':
      return 'Couldn’t reload it.';
    case 'Rename':
      return 'Couldn’t rename this Computer.';
    case 'RemoveComputer':
      return 'Couldn’t remove this Computer.';
    case 'RemovePlugin':
      return 'Couldn’t remove it.';
    case 'Reorder':
      return 'Couldn’t sort your Computers.';
  }
};

export type Standing =
  | 'running'
  | 'starting'
  | 'failed'
  | 'offline'
  | 'stopped';

export interface Place {
  readonly id: string;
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
        id: computer.id,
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
    return places.every(({ online }) => online) ? 'failed' : 'offline';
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

const rememberedOf = ({ data = {} }: Account): string | null =>
  rowsOf(resultOf(data.tab))[0]?.tab ?? null;

export const currentTabOf = (account: Account): string => {
  const listing = listingOf(account);
  if (listing._tag !== 'Listed') return COMPUTERS_TAB;
  const chosen = account.model.tab ?? rememberedOf(account);
  if (chosen === null) return COMPUTERS_TAB;
  if (isFixedTab(chosen)) return chosen;
  return pluginTabsOf(listing).some(({ id }) => id === chosen)
    ? chosen
    : COMPUTERS_TAB;
};

type Heard = Pick<Account['model'], 'attention' | 'seen'>;

export const attentionKeyOf = ({ computer, chat, why, at }: Attention) =>
  `${computer}:${chat}:${why}:${at}`;

export const unreadOf = (
  model: Heard,
  plugin: string,
): ReadonlyArray<Attention> =>
  model.attention.filter(
    (each) =>
      each.plugin === plugin && !model.seen.includes(attentionKeyOf(each)),
  );

export const attendedOf = (account: Account): ReadonlyArray<string> => {
  const listing = listingOf(account);
  return listing._tag === 'Listed'
    ? listing.computers.filter(({ online }) => online).map(({ id }) => id)
    : [];
};

export const chatOf = ({ model }: Account, plugin: string): string | null =>
  model.chats.find((each) => each.plugin === plugin)?.link ?? null;

export const showsOwnScreen = (account: Account) =>
  listingOf(account)._tag !== 'Loading' &&
  !currentTabOf(account).startsWith(PLUGIN_TAB);

export const isFilled = (account: Account) =>
  account.model.filled.includes(currentTabOf(account));

const FRAMES_ON_PHONE = 3;

const recentOf = (account: Account, current: string) => {
  const visited = account.model.visited.filter((tab) =>
    tab.startsWith(PLUGIN_TAB),
  );
  const kept = account.data?.local?.value
    ? [...visited.filter((tab) => tab !== current), current]
        .filter((tab) => tab.startsWith(PLUGIN_TAB))
        .slice(-FRAMES_ON_PHONE)
    : visited;
  return new Set(kept);
};

export const tabKeysOf = (account: Account): ReadonlyArray<string> => {
  const listing = listingOf(account);
  if (listing._tag !== 'Listed') return [];
  const current = currentTabOf(account);
  const recent = recentOf(account, current);
  return pluginTabsOf(listing)
    .map(({ id }) => id)
    .filter((id) => id === current || recent.has(id));
};

const tabOf = (account: Account, key: string) => {
  const listing = listingOf(account);
  return listing._tag === 'Listed'
    ? (pluginTabsOf(listing).find(({ id }) => id === key) ?? null)
    : null;
};

export const tabInputOf = ({ model }: Account, key: string) => ({
  plugin: key.slice(PLUGIN_TAB.length),
  account: model.id,
});

export const tabPropsOf = (account: Account, key: string) => {
  const tab = tabOf(account, key);
  return {
    chat: chatOf(account, key.slice(PLUGIN_TAB.length)),
    links: linksOf(account, key.slice(PLUGIN_TAB.length)),
    title: tab?.title ?? titled(key.slice(PLUGIN_TAB.length)),
    standing: tab?.standing ?? ('stopped' as const),
    places: (tab?.places ?? []).map(({ id, computer, online, shown }) => ({
      id,
      computer,
      online,
      line: shown.line,
      tone: shown.tone,
      why: shown.why,
    })),
  };
};

export interface LinkApp {
  readonly plugin: string;
  readonly title: string;
  readonly lastUsed: boolean;
}

export const linkAppsOf = (account: Account): ReadonlyArray<LinkApp> => {
  const listing = listingOf(account);
  if (listing._tag !== 'Listed') return [];
  const taking = pluginTabsOf(listing).filter(({ plugin }) =>
    listing.computers.some((computer) =>
      computer.plugins.some(
        (each) => each.plugin === plugin && each.on && each.takesLinks,
      ),
    ),
  );
  const rank = (plugin: string) => {
    const linked = account.model.linked.indexOf(plugin);
    if (linked !== -1) return linked;
    const visited = account.model.visited.lastIndexOf(`${PLUGIN_TAB}${plugin}`);
    return visited === -1
      ? Number.MAX_SAFE_INTEGER
      : account.model.linked.length + account.model.visited.length - visited;
  };
  return taking
    .map(({ plugin, title }) => ({
      plugin,
      title,
      lastUsed: account.model.linked[0] === plugin,
    }))
    .sort((one, other) => rank(one.plugin) - rank(other.plugin));
};

export const sharedOf = ({
  data = {},
  model,
}: Pick<Account, 'data' | 'model'>) =>
  (data.shared?.value ?? []).filter(
    ({ id }) => !model.handed.some(({ link }) => link.id === id),
  );

const linksOf = ({ model }: Account, plugin: string) =>
  model.handed.filter((each) => each.plugin === plugin).map(({ link }) => link);

export const waitingLinkOf = (account: Account) => {
  if (linkAppsOf(account).length < 2) return null;
  return (
    sharedOf(account).find(({ id }) => !account.model.later.includes(id)) ??
    null
  );
};

const Hand = Schema.fromJsonString(
  Schema.Struct({ link: Schema.String, plugin: Schema.String }),
);

export const soleHandsOf = (account: Account): ReadonlyArray<string> => {
  const apps = linkAppsOf(account);
  if (apps.length !== 1) return [];
  return sharedOf(account).map(({ id }) =>
    Schema.encodeSync(Hand)({ link: id, plugin: apps[0]!.plugin }),
  );
};

export const soleHandOf = Schema.decodeSync(Hand);

const KEY_TITLES: Readonly<Record<string, string>> = {
  openrouter: 'OpenRouter',
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  gemini: 'Gemini',
};

export const keyTitleOf = (name: string): string =>
  KEY_TITLES[name] ?? titled(name.replace(/_/g, ' '));

export interface AcceptedSet {
  readonly keys: ReadonlyArray<string>;
  readonly agents: boolean;
  readonly files: boolean;
  readonly network: boolean;
}

export const permissionLinesOf = (
  permissions: Permissions,
): ReadonlyArray<string> => [
  ...((permissions.keys ?? []).length > 0
    ? [
        `Uses these keys: ${(permissions.keys ?? []).map(keyTitleOf).join(', ')}`,
      ]
    : []),
  ...(permissions.agents === true ? ['Runs AI agents on this Computer'] : []),
  ...(permissions.files === true ? ['Reads and writes files'] : []),
  ...(permissions.network === true ? ['Uses the network'] : []),
];

export const moreAskedOf = (
  permissions: Permissions,
  accepted: AcceptedSet | null,
): Permissions => {
  const keys = (permissions.keys ?? []).filter(
    (key) => !(accepted?.keys ?? []).includes(key),
  );
  return {
    ...(keys.length > 0 ? { keys } : {}),
    ...(permissions.agents === true && accepted?.agents !== true
      ? { agents: true }
      : {}),
    ...(permissions.files === true && accepted?.files !== true
      ? { files: true }
      : {}),
    ...(permissions.network === true && accepted?.network !== true
      ? { network: true }
      : {}),
  };
};

export const acceptedOf = <
  Row extends AcceptedSet & { readonly plugin: string },
>(
  entry: { readonly value: Result<Row> | null } | undefined,
  plugin: string,
): AcceptedSet | null =>
  rowsOf(resultOf(entry)).find((row) => row.plugin === plugin) ?? null;

export const asksForAnything = (permissions: Permissions) =>
  permissionLinesOf(permissions).length > 0;
