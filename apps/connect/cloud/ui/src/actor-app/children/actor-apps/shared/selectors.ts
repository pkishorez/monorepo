import { checkNeeds } from '@kestack/connect-contracts/compatibility';
import type { InstanceOf } from '@kestack/kabuki/types';
import type {
  Catalog,
  Choice,
  Chosen,
  ChosenApp,
  Computer,
} from '../../../../replica/index.ts';
import type { AppsShape } from '../shape.ts';

type Data = InstanceOf<typeof AppsShape>['data'];

interface Seen {
  readonly data?: {
    readonly catalog?: { readonly value: Data['catalog']['value'] };
    readonly chosen?: { readonly value: Data['chosen']['value'] };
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

type Manifest = Catalog['apps'][number]['versions'][number];

export type Change =
  | {
      readonly _tag: 'ComputerTurned';
      readonly id: string;
      readonly computerId: string;
      readonly enabled: boolean;
    }
  | {
      readonly _tag: 'NewComputersTurned';
      readonly id: string;
      readonly onNewComputers: boolean;
    }
  | { readonly _tag: 'AppUpdated'; readonly id: string }
  | { readonly _tag: 'AppRemoved'; readonly id: string };

const known = <A>(read: Read<A> | undefined): A | null =>
  read === undefined || read._tag === 'Pending' ? null : read.value;

const failed = <A>(read: Read<A> | undefined) =>
  read?._tag === 'Failure' ? read.error.message : null;

const seenCatalog = ({ data }: Seen) => known(data?.catalog?.value);

const seenChosen = ({ data }: Seen) => known(data?.chosen?.value);

const seenComputers = ({ data }: Seen): ReadonlyArray<Computer> =>
  [...(known(data?.known?.value)?.computers ?? [])].sort((one, other) =>
    one.name.localeCompare(other.name),
  );

const fits = (manifest: Manifest, provides: Readonly<Record<string, string>>) =>
  checkNeeds(manifest.needs, provides).every(
    ({ compatibility }) => compatibility === 'compatible',
  );

const newestFitting = (catalog: Catalog, chosen: Chosen, id: string) => {
  const provides = catalog.connect.find(
    ({ version }) => version === chosen.connect,
  )?.provides;
  if (provides === undefined) return null;
  return (
    catalog.apps
      .find((app) => app.id === id)
      ?.versions.find((manifest) => fits(manifest, provides)) ?? null
  );
};

const isEnabledOn = (app: ChosenApp, computerId: string) =>
  app.computers.find((one) => one.computerId === computerId)?.enabled ??
  app.onNewComputers;

const withComputer = (
  app: ChosenApp,
  computerId: string,
  enabled: boolean,
) => ({
  ...app,
  computers: [
    ...app.computers.filter((one) => one.computerId !== computerId),
    { computerId, enabled },
  ],
});

const changed = (app: ChosenApp, change: Change): ChosenApp | null => {
  switch (change._tag) {
    case 'ComputerTurned':
      return withComputer(app, change.computerId, change.enabled);
    case 'NewComputersTurned':
      return { ...app, onNewComputers: change.onNewComputers };
    case 'AppUpdated':
      return app;
    case 'AppRemoved':
      return null;
  }
};

export const chosenWith = (seen: Seen, change: Change): Choice | null => {
  const catalog = seenCatalog(seen);
  const chosen = seenChosen(seen);
  if (catalog === null || chosen === null) return null;
  const newest = newestFitting(catalog, chosen, change.id);
  const was = chosen.apps.find(({ id }) => id === change.id);
  if (was === undefined && (newest === null || change._tag === 'AppRemoved'))
    return null;
  const base: ChosenApp = was ?? {
    id: change.id,
    version: newest?.version ?? '',
    onNewComputers: false,
    computers: [],
  };
  const next = changed(
    change._tag === 'AppUpdated' && newest !== null
      ? { ...base, version: newest.version }
      : base,
    change,
  );
  const others = chosen.apps.filter(({ id }) => id !== change.id);
  return {
    basedOn: chosen.revision,
    connect: chosen.connect,
    apps: next === null ? others : [...others, next],
  };
};

export const openTargets = (seen: Seen, id: string) => {
  const app = seenChosen(seen)?.apps.find((one) => one.id === id);
  if (app === undefined) return [];
  return seenComputers(seen).flatMap(({ computerId, name, status }) =>
    status._tag === 'Online' && isEnabledOn(app, computerId)
      ? [{ computerId, name, address: status.address, key: status.key }]
      : [],
  );
};

export const onlineReaches = (seen: Seen) =>
  seenComputers(seen).flatMap(({ status }) =>
    status._tag === 'Online'
      ? [{ address: status.address, key: status.key }]
      : [],
  );

export const appCards = (seen: Seen) => {
  const catalog = seenCatalog(seen);
  const chosen = seenChosen(seen);
  if (catalog === null || chosen === null) return [];
  const computers = seenComputers(seen);
  return catalog.apps.flatMap(({ id, versions }) => {
    const app = chosen.apps.find((one) => one.id === id) ?? null;
    const shown =
      versions.find(({ version }) => version === app?.version) ?? versions[0];
    if (shown === undefined) return [];
    const newest = newestFitting(catalog, chosen, id);
    return [
      {
        id,
        name: shown.name,
        description: shown.description,
        version: app?.version ?? null,
        update:
          app !== null && newest !== null && newest.version !== app.version
            ? newest.version
            : null,
        fits: app !== null || newest !== null,
        onNewComputers: app?.onNewComputers ?? false,
        computers: computers.map(({ computerId, name, status }) => ({
          computerId,
          name,
          away: status._tag === 'Offline' ? status.why : null,
          enabled: app !== null && isEnabledOn(app, computerId),
        })),
        openable: openTargets(seen, id).length > 0,
      },
    ];
  });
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
  data?.catalog?.value._tag === 'Pending' ||
  data?.chosen?.value._tag === 'Pending';

export const failureMessage = ({ data }: Seen) =>
  failed(data?.catalog?.value) ?? failed(data?.chosen?.value);

export type AppCard = ReturnType<typeof appCards>[number];
