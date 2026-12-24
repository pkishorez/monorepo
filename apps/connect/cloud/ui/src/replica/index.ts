import { Effect, Layer, Schema } from 'effect';
import { Replica } from '@kestack/replica-toolkit';
import {
  Computer,
  Releases,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import { Cloud } from '../services/cloud/contract/index.ts';
import { ConnectServer } from '../services/connect-server/contract/index.ts';

export const AccountGroup = Replica.root().child('account');

const OfAccount = { account: Schema.String };

const NotDone = Schema.Struct({ message: Schema.String });

const notDone = ({ message }: { readonly message: string }) => ({ message });

export const KnownComputers = Replica.single('computers', {
  group: AccountGroup,
  schema: Schema.Struct({ computers: Schema.Array(Computer) }),
  fetch: () =>
    Effect.flatMap(Cloud, ({ computers }) =>
      Effect.map(computers, (computers) => ({ computers })),
    ),
});

export const KnownReleases = Replica.single('releases', {
  group: AccountGroup,
  schema: Releases,
  refetchOnFocus: true,
  fetch: () => Effect.flatMap(Cloud, ({ releases }) => releases),
});

export const WantedFile = Schema.Struct({
  id: Schema.String,
  app: Schema.String,
  computerId: Schema.String,
  path: Schema.String,
  title: Schema.String,
  askedAt: Schema.Finite,
  forgotten: Schema.optional(Schema.Boolean),
});

export const WantedFiles = Replica.collection('wanted-files', {
  group: AccountGroup,
  schema: WantedFile,
  id: 'id',
});

export const FilesWanted = Replica.query('FilesWanted', {
  requires: { files: WantedFiles },
  args: Schema.Struct(OfAccount),
  query:
    ({ account }, { files }) =>
    (q) =>
      q
        .from({ file: files.at({ account }) })
        .orderBy(({ file }) => file.askedAt, 'asc')
        .select(({ file }) => ({
          id: file.id,
          app: file.app,
          computerId: file.computerId,
          path: file.path,
          title: file.title,
          askedAt: file.askedAt,
          forgotten: file.forgotten,
        })),
});

export const askedFile = (account: string, file: string) =>
  Effect.map(FilesWanted.effect.snapshot({ account }), (read) =>
    read._tag === 'Pending'
      ? undefined
      : read.value?.find(({ id }) => id === file),
  );

type AppOnComputer = Computer['apps'][number];

const withApp = (
  { apps, ...computer }: Computer,
  { id, state }: AppOnComputer,
): Computer => ({
  ...computer,
  apps: [...apps.filter((app) => app.id !== id), { id, state }],
});

const withoutApp = ({ apps, ...computer }: Computer, id: string): Computer => ({
  ...computer,
  apps: apps.filter((app) => app.id !== id),
});

export const AddApp = Replica.mutation('AddApp', {
  requires: { known: KnownComputers, releases: KnownReleases },
  args: Schema.Struct({
    ...OfAccount,
    app: Schema.String,
    runOn: Schema.NullOr(Schema.String),
  }),
  error: NotDone,
  optimistic: ({ account, app, runOn }, { known, releases }) => {
    releases.at({ account }).update((now) => {
      const version = now.latest.apps[app];
      if (version === undefined) return;
      now.yours = {
        ...now.yours,
        apps: { ...now.yours.apps, [app]: version },
      };
    });
    known.at({ account }).update((now) => {
      now.computers = now.computers.map((computer) =>
        computer.computerId === runOn
          ? withApp(computer, { id: app, state: 'Running' })
          : computer,
      );
    });
  },
  run: ({ app, runOn }) =>
    Effect.flatMap(Cloud, (cloud) => cloud.addApp({ app, runOn })).pipe(
      Effect.mapError(notDone),
    ),
});

export const RemoveApp = Replica.mutation('RemoveApp', {
  requires: { known: KnownComputers, releases: KnownReleases },
  args: Schema.Struct({ ...OfAccount, app: Schema.String }),
  error: NotDone,
  optimistic: ({ account, app }, { known, releases }) => {
    releases.at({ account }).update((now) => {
      const { [app]: _, ...apps } = now.yours.apps;
      now.yours = { ...now.yours, apps };
    });
    known.at({ account }).update((now) => {
      now.computers = now.computers.map((computer) =>
        withoutApp(computer, app),
      );
    });
  },
  run: ({ app }) =>
    Effect.flatMap(Cloud, (cloud) => cloud.removeApp(app)).pipe(
      Effect.mapError(notDone),
    ),
});

export const SetApp = Replica.mutation('SetApp', {
  requires: { known: KnownComputers },
  args: Schema.Struct({
    ...OfAccount,
    computerId: Schema.String,
    app: Schema.String,
    state: Schema.Literals(['Running', 'Stopped']),
  }),
  error: NotDone,
  optimistic: ({ account, computerId, app, state }, { known }) => {
    known.at({ account }).update((now) => {
      now.computers = now.computers.map((computer) =>
        computer.computerId === computerId
          ? withApp(computer, { id: app, state })
          : computer,
      );
    });
  },
  run: ({ computerId, app, state }) =>
    Effect.flatMap(Cloud, (cloud) =>
      cloud.setApp({ computerId, app, state }),
    ).pipe(Effect.mapError(notDone)),
});

export const Update = Replica.mutation('Update', {
  requires: { releases: KnownReleases },
  args: Schema.Struct(OfAccount),
  error: NotDone,
  optimistic: ({ account }, { releases }) => {
    releases.at({ account }).update((now) => {
      const { yours, latest } = now;
      now.yours = {
        connect: latest.connect,
        apps: Object.fromEntries(
          Object.entries(yours.apps).map(([id, version]) => [
            id,
            latest.apps[id] ?? version,
          ]),
        ),
      };
    });
  },
  run: () =>
    Effect.flatMap(Cloud, ({ update }) => update).pipe(
      Effect.mapError(notDone),
    ),
});

export const UpdateApp = Replica.mutation('UpdateApp', {
  requires: { releases: KnownReleases },
  args: Schema.Struct({ ...OfAccount, app: Schema.String }),
  error: NotDone,
  optimistic: ({ account, app }, { releases }) => {
    releases.at({ account }).update((now) => {
      const version = now.latest.apps[app];
      if (version === undefined) return;
      now.yours = {
        ...now.yours,
        apps: { ...now.yours.apps, [app]: version },
      };
    });
  },
  run: ({ app }) =>
    Effect.flatMap(Cloud, (cloud) => cloud.updateApp(app)).pipe(
      Effect.mapError(notDone),
    ),
});

export const ChangeComputer = Replica.mutation('ChangeComputer', {
  requires: { known: KnownComputers },
  args: Schema.Struct({
    ...OfAccount,
    computerId: Schema.String,
    to: Schema.Literals(['Running', 'Stopped', 'Removed']),
  }),
  error: NotDone,
  optimistic: ({ account, computerId, to }, { known }) => {
    known.at({ account }).update((now) => {
      now.computers = now.computers.flatMap((computer) => {
        if (computer.computerId !== computerId) return [computer];
        switch (to) {
          case 'Running':
            return [
              {
                ...computer,
                status: {
                  _tag: 'Offline' as const,
                  why: 'Connect starts on it within a minute',
                },
              },
            ];
          case 'Stopped':
            return [{ ...computer, status: { _tag: 'Stopped' as const } }];
          case 'Removed':
            return [];
        }
      });
    });
  },
  run: ({ computerId, to }) =>
    Effect.gen(function* () {
      const cloud = yield* Cloud;
      const change = {
        Running: cloud.startComputer,
        Stopped: cloud.stopComputer,
        Removed: cloud.removeComputer,
      }[to];
      yield* change(computerId);
    }).pipe(Effect.mapError(notDone)),
});

export const DeleteData = Replica.mutation('DeleteData', {
  requires: {},
  args: Schema.Struct({
    address: Schema.String,
    key: Schema.String,
    computerId: Schema.String,
    app: Schema.String,
  }),
  error: NotDone,
  optimistic: () => {},
  run: ({ address, key, app }) =>
    Effect.flatMap(ConnectServer, ({ deleteData }) =>
      deleteData({ address, key }, app),
    ).pipe(Effect.mapError(notDone)),
});

export const replicaLayer = Layer.mergeAll(
  KnownComputers.layer,
  KnownReleases.layer,
  WantedFiles.layer,
);

export { Computer, Releases };

export type WantedFile = typeof WantedFile.Type;
