import type { AccountsState } from '@kestack/auth-toolkit/client';
import type { InstanceOf } from '@kestack/kabuki/types';
import { uTime } from '@kestack/std-toolkit/core';
import { type Device, router } from './pages.ts';
import { PLUGIN_NAMES, pluginTitle } from './plugins.ts';
import {
  type Computer,
  initialOf,
  instancesOf,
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
};

export const navOf = (self: Data) => {
  const saved = savedOf(self);
  const place = self.props.route.page as Place | undefined;
  return {
    home: place?._tag === 'Home',
    plugins: PLUGIN_NAMES.map((plugin) => {
      const tally = tallyOf(
        instancesOf(saved, plugin).map(({ instance }) => instance),
      );
      return {
        plugin,
        title: pluginTitle(plugin),
        tone:
          tally.failed > 0
            ? ('failed' as const)
            : tally.starting > 0
              ? ('busy' as const)
              : null,
        current: place?._tag === plugin,
      };
    }),
    computers: (saved.computers ?? []).map((computer) => ({
      id: computer.id,
      name: computer.name,
      tone: reachable(saved, computer) ? ('ready' as const) : ('idle' as const),
      current:
        (place?._tag === 'Computer' || place?._tag === 'Status') &&
        place.id === computer.id,
    })),
    stale: !saved.live,
    account: {
      initial: initialOf(saved),
      name: saved.who?.name || saved.who?.email || 'Settings',
      current: place?._tag === 'Settings',
    },
  };
};

export type Nav = ReturnType<typeof navOf>;

const pathOf = (route: Parameters<typeof router.path>[0]) =>
  router.path(route).split('?')[0] ?? '';

export const besideOf = ({ props }: Data) => {
  const { page, below } = props.route;
  return (
    page !== undefined &&
    below !== undefined &&
    pathOf(page).startsWith(`${pathOf(below)}/`)
  );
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
