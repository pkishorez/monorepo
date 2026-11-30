import type { AccountsState } from '@kestack/auth-toolkit/client';
import type { InstanceOf } from '@kestack/kabuki/types';
import { uTime } from '@kestack/std-toolkit/core';
import type { Device } from './pages.ts';
import type { Computer, Offered, Saved } from './saved.ts';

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
