import type { InstanceOf } from '@kestack/kabuki/types';
import type { Computer } from '../../../../replica/index.ts';
import type { AppsShape } from '../shape.ts';

type Data = InstanceOf<typeof AppsShape>['data'];

interface Seen {
  readonly data?: {
    readonly releases?: { readonly value: Data['releases']['value'] };
    readonly known?: { readonly value: Data['known']['value'] };
  };
}

type Read<A> =
  | { readonly _tag: 'Pending' }
  | { readonly _tag: 'Success'; readonly value: A }
  | {
      readonly _tag: 'Failure';
      readonly value: A | null;
      readonly error: { readonly message: string };
    };

const known = <A>(read: Read<A> | undefined): A | null =>
  read === undefined || read._tag === 'Pending' ? null : read.value;

const failed = <A>(read: Read<A> | undefined) =>
  read?._tag === 'Failure' ? read.error.message : null;

const seenReleases = ({ data }: Seen) => known(data?.releases?.value);

const seenComputers = ({ data }: Seen): ReadonlyArray<Computer> =>
  [...(known(data?.known?.value)?.computers ?? [])].sort((one, other) =>
    one.name.localeCompare(other.name),
  );

export const openTargets = (seen: Seen, id: string) =>
  seenComputers(seen).flatMap(({ computerId, name, status, apps }) =>
    status._tag === 'Online' && apps.includes(id)
      ? [{ computerId, name, address: status.address, key: status.key }]
      : [],
  );

export const onlineReaches = (seen: Seen, only?: string) =>
  seenComputers(seen).flatMap(({ computerId, status }) =>
    status._tag === 'Online' && (only === undefined || only === computerId)
      ? [{ address: status.address, key: status.key }]
      : [],
  );

const awayBecause = ({ status }: Computer) => {
  switch (status._tag) {
    case 'Online':
      return null;
    case 'Offline':
      return status.why;
    case 'Stopped':
      return 'Stopped';
  }
};

export const appCards = (seen: Seen) => {
  const releases = seenReleases(seen);
  if (releases === null) return [];
  const { yours } = releases;
  return releases.apps
    .filter(({ id }) => Object.hasOwn(yours.apps, id))
    .map(({ id, name, description }) => ({
      id,
      name,
      description,
      version: yours.apps[id] ?? '',
      computers: seenComputers(seen).map((computer) => ({
        computerId: computer.computerId,
        name: computer.name,
        away: awayBecause(computer),
        enabled: computer.apps.includes(id),
      })),
      openable: openTargets(seen, id).length > 0,
    }));
};

export const updates = (seen: Seen) => {
  const releases = seenReleases(seen);
  if (releases === null) return [];
  const { yours, latest, apps } = releases;
  return [
    ...(yours.connect === latest.connect ? [] : [`Connect ${latest.connect}`]),
    ...apps.flatMap(({ id, name }) => {
      const version = latest.apps[id];
      return version === undefined || version === yours.apps[id]
        ? []
        : [`${name} ${version}`];
    }),
  ];
};

export const openedApp = (
  seen: Seen,
  { opened }: { readonly opened: string | null },
) => {
  if (opened === null) return [];
  const card = appCards(seen).find(({ id }) => id === opened);
  const computers = openTargets(seen, opened);
  return card === undefined || computers.length === 0
    ? []
    : [{ id: opened, name: card.name, computers }];
};

export const isLoading = ({ data }: Seen) =>
  data?.releases?.value._tag === 'Pending';

export const failureMessage = ({ data }: Seen) => failed(data?.releases?.value);

export type AppCard = ReturnType<typeof appCards>[number];
