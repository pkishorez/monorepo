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
  hasUi,
  PLUGIN_NAMES,
  type PluginName,
  pluginRoute,
  pluginTitle,
} from './plugins.ts';
import {
  type Computer,
  instancesOf,
  type Offered,
  reachable,
  type Saved,
  shownOf,
  tallyOf,
  stateWord,
  toneOf,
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
  readonly plugin?: string;
  readonly instance?: string;
  readonly section?: string;
};

export type EntryId = 'home' | 'settings' | PluginName;

export const currentOf = (place: Here | undefined): EntryId => {
  const tag = place?._tag;
  if (tag === 'Settings') return 'settings';
  if (tag !== undefined && hasUi(tag)) return tag;
  return 'home';
};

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
  | { readonly _tag: 'SignedOut' }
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
  readonly current: boolean;
  readonly instances: ReadonlyArray<{
    readonly plugin: string;
    readonly name: string;
    readonly title: string;
    readonly detail: string | null;
    readonly tone: ReturnType<typeof toneOf>;
    readonly state: string;
    readonly docker: boolean;
    readonly current: boolean;
  }>;
};

const byPluginThenName = (
  one: { readonly title: string; readonly name: string },
  other: { readonly title: string; readonly name: string },
) =>
  one.title.localeCompare(other.title) ||
  Number(other.name === 'default') - Number(one.name === 'default') ||
  one.name.localeCompare(other.name);

const computersPanelOf = (
  saved: Saved,
  place: Here | undefined,
): ComputersPanel => {
  if (!saved.heard) return { _tag: 'Loading' };
  if (saved.account === null) return { _tag: 'SignedOut' };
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
      current: place?._tag === 'Computer' && place.id === computer.id,
      instances: computer.instances
        .map((instance) => ({
          plugin: instance.plugin,
          name: instance.name,
          title: pluginTitle(instance.plugin),
          detail: instance.name === 'default' ? null : instance.name,
          tone: toneOf(shownOf(instance)),
          state: stateWord(shownOf(instance)),
          docker: instance.runner === 'docker',
          current:
            place?._tag === 'Status' &&
            place.id === computer.id &&
            place.plugin === instance.plugin &&
            place.instance === instance.name,
        }))
        .toSorted(byPluginThenName),
    })),
  };
};

export const railOf = (self: Data) => {
  const saved = savedOf(self);
  const place = self.props.route.page as Here | undefined;
  return {
    current: currentOf(place),
    stale: !saved.live,
    plugins: PLUGIN_NAMES.map((plugin) => ({
      plugin,
      title: pluginTitle(plugin),
      tone: pluginToneOf(saved, plugin),
    })),
    computers: computersPanelOf(saved, place),
  };
};

export type Rail = ReturnType<typeof railOf>;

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

const instanceId = (plugin: string, name: string) => `${plugin}/${name}`;

const leaf = (id: string, label: string, place: Place): PickerNode => ({
  id,
  label,
  entry: null,
  place,
  children: [],
});

const startOf = (here: Here | undefined): ReadonlyArray<string> => {
  if (here === undefined || here._tag === 'Home') return ['home'];
  if (here._tag === 'Computer') return ['home', here.id ?? ''];
  if (here._tag === 'Status')
    return [
      'home',
      here.id ?? '',
      instanceId(here.plugin ?? '', here.instance ?? ''),
    ];
  if (here._tag === 'Settings') return ['settings', here.section ?? ''];
  return hasUi(here._tag) ? [here._tag] : ['home'];
};

export const pickerOf = (self: Data): Picker => {
  const saved = savedOf(self);
  const computers = saved.computers ?? [];
  const home: PickerNode = {
    id: 'home',
    label: 'Home',
    entry: 'home',
    place: { _tag: 'Home' },
    children: computers.map((computer) => ({
      id: computer.id,
      label: computer.name,
      entry: null,
      place: { _tag: 'Computer', id: computer.id },
      children: computer.instances
        .map((instance) => ({
          title: pluginTitle(instance.plugin),
          ...instance,
        }))
        .toSorted(byPluginThenName)
        .map((instance) =>
          leaf(
            instanceId(instance.plugin, instance.name),
            instance.name === 'default'
              ? instance.title
              : `${instance.title} · ${instance.name}`,
            {
              _tag: 'Status',
              id: computer.id,
              plugin: instance.plugin,
              instance: instance.name,
            },
          ),
        ),
    })),
  };
  const pluginNodes = PLUGIN_NAMES.map((plugin): PickerNode => ({
    id: plugin,
    label: pluginTitle(plugin),
    entry: plugin,
    place: { _tag: 'Plugin', plugin },
    children: instancesOf(saved, plugin).map(({ computer, instance }) =>
      leaf(
        instanceId(computer.id, instance.name),
        instance.name === 'default'
          ? computer.name
          : `${computer.name} · ${instance.name}`,
        {
          _tag: 'Status',
          id: computer.id,
          plugin,
          instance: instance.name,
        },
      ),
    ),
  }));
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
    tree: [home, ...pluginNodes, settings],
    start: startOf(self.props.route.page as Here | undefined),
  };
};

export const routeOf = (place: Place): Route => {
  switch (place._tag) {
    case 'Home':
      return router.Home();
    case 'Computer':
      return router.Computer({ id: place.id });
    case 'Status':
      return router.Status({
        id: place.id,
        plugin: place.plugin,
        instance: place.instance,
      });
    case 'Settings':
      return router.Settings({ section: place.section });
    case 'Plugin':
      return hasUi(place.plugin)
        ? (pluginRoute(place.plugin) as Route)
        : router.Home();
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
      ? []
      : null;
