import type { AccountsState } from '@kestack/auth-toolkit/client';
import type { InstanceOf } from '@kestack/kabuki/types';
import { uTime } from '@kestack/std-toolkit/core';
import type { Device } from './pages.ts';
import {
  hasUi,
  PLUGIN_NAMES,
  type PluginName,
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

type Place = {
  readonly _tag: string;
  readonly id?: string;
  readonly plugin?: string;
  readonly instance?: string;
};

export type EntryId = 'home' | 'settings' | PluginName;

export const currentOf = (place: Place | undefined): EntryId => {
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
  place: Place | undefined,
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
  const place = self.props.route.page as Place | undefined;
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
