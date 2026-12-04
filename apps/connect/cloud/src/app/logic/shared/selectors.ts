import type { AccountsState } from '@kestack/auth-toolkit/client';
import type { InstanceOf } from '@kestack/kabuki/types';
import { uTime } from '@kestack/std-toolkit/core';
import {
  type Device,
  type Place,
  type Route,
  router,
  SETTINGS_SECTIONS,
  SETTINGS_TITLES,
} from './pages.ts';
import {
  isOfficial,
  PLUGIN_NAMES,
  type PluginName,
  pluginTitle,
} from './plugins.ts';
import {
  type Computer,
  instancesOf,
  type LocalPlugin,
  localsOf,
  type Offered,
  reachable,
  type Saved,
  tallyOf,
} from './saved.ts';

type Data = InstanceOf<typeof Device>;

export const savedOf = ({ model, data }: Data): Saved => {
  const computers = data.computers.value;
  const plugins = data.plugins.value;
  const online = data.online.value;
  const rows = computers._tag === 'Pending' ? null : (computers.value ?? null);
  const account = model.who?.id ?? null;
  const failed =
    computers._tag === 'Failure' && account !== null
      ? computers.error.message
      : null;
  return {
    account,
    who: model.who,
    heard: model.heard,
    online,
    computers:
      account === null || data.computers.status === 'initial'
        ? null
        : (rows as ReadonlyArray<Computer> | null),
    plugins:
      plugins._tag === 'Pending'
        ? []
        : ((plugins.value ?? []) as ReadonlyArray<Offered>),
    locals: model.locals,
    savedAt: computers._tag === 'Success' ? computers.at : savedAtOf(rows),
    live:
      online &&
      failed === null &&
      computers._tag === 'Success' &&
      !computers.stale,
    failed,
  };
};

const savedAtOf = (rows: ReadonlyArray<Computer> | null) => {
  if (rows === null) return null;
  const stamps = rows.flatMap((row) => {
    const meta = (row as { readonly _meta?: { readonly _u: string } })._meta;
    const time = meta ? uTime(meta._u) : null;
    return time === null ? [] : [time];
  });
  return stamps.length === 0 ? null : Math.max(...stamps);
};

type Here = {
  readonly _tag: string;
  readonly id?: string;
  readonly section?: string;
  readonly plugin?: string;
  readonly on?: string;
};

const hereOf = (self: Data) => self.props.route.page as Here | undefined;

export type EntryId = string;

const localEntry = (computer: string, plugin: string) =>
  `${computer}/${plugin}`;

const entryOfPlugin = (plugin: string, on: string | undefined) =>
  on === undefined ? plugin : localEntry(on, plugin);

export const currentOf = (place: Here | undefined): EntryId => {
  const tag = place?._tag;
  if (tag === 'Settings') return 'settings';
  if (tag === 'Plugin' && place?.plugin !== undefined)
    return entryOfPlugin(place.plugin, place.on);
  return 'computers';
};

export const pluginRouteOf = (place: {
  readonly plugin: string;
  readonly on?: string | null | undefined;
}): Route =>
  place.on === undefined || place.on === null
    ? router.Plugin({ plugin: place.plugin })
    : router.Plugin({ plugin: place.plugin, on: place.on });

export const localTitle = (name: string) =>
  `${name.charAt(0).toUpperCase()}${name.slice(1).replace(/-/g, ' ')}`;

const usedOf = (saved: Saved, plugin: string) =>
  instancesOf(saved, plugin).length > 0;

const pluginToneOf = (saved: Saved, plugin: string) => {
  const tally = tallyOf(
    instancesOf(saved, plugin).map(({ instance }) => instance),
  );
  if (tally.failed > 0) return 'failed' as const;
  if (tally.starting > 0) return 'busy' as const;
  return null;
};

export type ComputersPanel =
  | { readonly _tag: 'Loading' }
  | { readonly _tag: 'NothingSaved' }
  | { readonly _tag: 'NoComputer' }
  | {
      readonly _tag: 'Listed';
      readonly stale: boolean;
      readonly computers: ReadonlyArray<ComputerRow>;
    };

export type ComputerRow = {
  readonly id: string;
  readonly name: string;
  readonly tone: 'ready' | 'idle';
  readonly failed: boolean;
  readonly current: boolean;
};

const computersPanelOf = (
  saved: Saved,
  place: Here | undefined,
): ComputersPanel => {
  if (!saved.heard || saved.account === null) return { _tag: 'Loading' };
  if (saved.computers === null)
    return saved.online ? { _tag: 'Loading' } : { _tag: 'NothingSaved' };
  if (saved.computers.length === 0) return { _tag: 'NoComputer' };
  return {
    _tag: 'Listed',
    stale: !saved.live,
    computers: saved.computers.map((computer) => ({
      id: computer.id,
      name: computer.name,
      tone: reachable(saved, computer) ? 'ready' : 'idle',
      failed: tallyOf(computer.instances).failed > 0,
      current:
        (place?._tag === 'Computer' || place?._tag === 'Status') &&
        place.id === computer.id,
    })),
  };
};

export type RailPlugin = {
  readonly id: EntryId;
  readonly plugin: string;
  readonly on: string | null;
  readonly title: string;
  readonly tone: 'failed' | 'busy' | null;
  readonly used: boolean;
};

const localToneOf = (local: LocalPlugin) => {
  switch (local.status?._tag) {
    case 'Failed':
      return 'failed' as const;
    case 'Preparing':
    case 'Starting':
      return 'busy' as const;
    default:
      return null;
  }
};

const localsListed = (saved: Saved) => {
  const found = (saved.computers ?? []).flatMap((computer) =>
    localsOf(saved, computer).map((local) => ({ computer, local })),
  );
  return found.map(({ computer, local }): RailPlugin => {
    const title = localTitle(local.name);
    const repeated = found.some(
      (other) => other.local.name === local.name && other.computer !== computer,
    );
    return {
      id: localEntry(computer.id, local.name),
      plugin: local.name,
      on: computer.id,
      title: repeated ? `${title} · ${computer.name}` : title,
      tone: localToneOf(local),
      used: true,
    };
  });
};

export const railOf = (self: Data) => {
  const saved = savedOf(self);
  return {
    current: currentOf(hereOf(self)),
    stale: !saved.live,
    plugins: [
      ...PLUGIN_NAMES.map((plugin): RailPlugin => ({
        id: plugin,
        plugin,
        on: null,
        title: pluginTitle(plugin),
        tone: pluginToneOf(saved, plugin),
        used: saved.computers === null || usedOf(saved, plugin),
      })),
      ...localsListed(saved),
    ],
    computers: computersPanelOf(saved, hereOf(self)),
  };
};

export type Rail = ReturnType<typeof railOf>;

export const landingOf = (self: Data): Place | null => {
  const saved = savedOf(self);
  if (saved.computers === null)
    return saved.online && saved.failed === null ? null : { _tag: 'Computers' };
  const used = PLUGIN_NAMES.find((plugin) => usedOf(saved, plugin));
  return used === undefined
    ? { _tag: 'Computers' }
    : { _tag: 'Plugin', plugin: used };
};

const officialHere = (here: Here | undefined): PluginName | null =>
  here?._tag === 'Plugin' &&
  here.on === undefined &&
  here.plugin !== undefined &&
  isOfficial(here.plugin)
    ? here.plugin
    : null;

export const unusedPluginOf = (self: Data): PluginName | null => {
  const plugin = officialHere(hereOf(self));
  if (plugin === null) return null;
  const saved = savedOf(self);
  return saved.computers !== null && !usedOf(saved, plugin) ? plugin : null;
};

export const addPageOf = (self: Data, plugin: PluginName) => {
  const saved = savedOf(self);
  const adding = self.state._tag === 'SignedIn' ? self.state.adding : null;
  return {
    plugin,
    title: pluginTitle(plugin),
    about: saved.plugins.find(({ name }) => name === plugin)?.about ?? null,
    computers: (saved.computers ?? []).map((computer) => ({
      id: computer.id,
      name: computer.name,
      online: reachable(saved, computer),
      adding: adding?.plugin === plugin && adding.computer === computer.id,
    })),
    busy: adding !== null,
    failed:
      self.state._tag === 'SignedIn' && self.state.addFailed?.plugin === plugin
        ? self.state.addFailed.reason
        : null,
  };
};

export type AddPage = ReturnType<typeof addPageOf>;

export type PickerNode = {
  readonly id: string;
  readonly label: string;
  readonly entry: EntryId | null;
  readonly place: Place;
  readonly children: ReadonlyArray<PickerNode>;
};

export type Picker = {
  readonly tree: ReadonlyArray<PickerNode>;
  readonly start: ReadonlyArray<string>;
};

const leaf = (id: string, label: string, place: Place): PickerNode => ({
  id,
  label,
  entry: null,
  place,
  children: [],
});

const startOf = (here: Here | undefined): ReadonlyArray<string> => {
  if (here === undefined || here._tag === 'Computers') return ['computers'];
  if (here._tag === 'Computer' || here._tag === 'Status')
    return ['computers', here.id ?? ''];
  if (here._tag === 'Settings') return ['settings', here.section ?? ''];
  if (here._tag === 'Plugin' && here.plugin !== undefined)
    return [entryOfPlugin(here.plugin, here.on)];
  return ['computers'];
};

export const pickerOf = (self: Data): Picker => {
  const saved = savedOf(self);
  const plugins = [
    ...PLUGIN_NAMES.map((plugin): PickerNode => ({
      id: plugin,
      label: pluginTitle(plugin),
      entry: plugin,
      place: { _tag: 'Plugin', plugin },
      children: [],
    })),
    ...localsListed(saved).map((local): PickerNode => ({
      id: local.id,
      label: local.title,
      entry: local.id,
      place: { _tag: 'Plugin', plugin: local.plugin, on: local.on ?? '' },
      children: [],
    })),
  ];
  const computers: PickerNode = {
    id: 'computers',
    label: 'Computers',
    entry: 'computers',
    place: { _tag: 'Computers' },
    children: (saved.computers ?? []).map((computer) =>
      leaf(computer.id, computer.name, { _tag: 'Computer', id: computer.id }),
    ),
  };
  const settings: PickerNode = {
    id: 'settings',
    label: 'Settings',
    entry: 'settings',
    place: { _tag: 'Settings', section: 'account' },
    children: SETTINGS_SECTIONS.map((section) =>
      leaf(section, SETTINGS_TITLES[section], { _tag: 'Settings', section }),
    ),
  };
  return {
    tree: [...plugins, computers, settings],
    start: startOf(hereOf(self)),
  };
};

export const routeOf = (place: Place): Route => {
  switch (place._tag) {
    case 'Computers':
      return router.Computers();
    case 'Computer':
      return router.Computer({ id: place.id });
    case 'Settings':
      return router.Settings({ section: place.section });
    case 'Plugin':
      return place.on !== undefined || isOfficial(place.plugin)
        ? pluginRouteOf(place)
        : router.Computers();
  }
};

export const openedOf = ({
  model,
}: {
  readonly model: Pick<Data['model'], 'who' | 'opened'>;
}) => ({
  account: model.who?.id ?? '',
  opened: model.opened,
});

export const signedInAs = (state: AccountsState) =>
  state._tag === 'SignedIn'
    ? state.active
    : state._tag === 'Checking'
      ? (state.last ?? null)
      : null;

export const signedInIds = (state: AccountsState) =>
  state._tag === 'SignedIn'
    ? [...new Set([state.active.id, ...state.accounts.map(({ id }) => id)])]
    : state._tag === 'SignedOut'
      ? state.accounts.map(({ id }) => id)
      : null;
