import { Effect, Layer, Schema } from 'effect';
import { Replica } from '@kestack/replica-toolkit';
import {
  Apps,
  Computer,
  Release,
} from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import type { AppOnComputer } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { DEVICE } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { COMPUTER_GROUP } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { Cloud } from '../services/cloud/contract/index.ts';
import { ConnectServer } from '../services/connect-server/contract/index.ts';

export const AccountGroup = Replica.root().child(DEVICE.group);

export const AppGroup = AccountGroup.child('app');

export const AppRowsGroup = AppGroup.child(COMPUTER_GROUP);

const OfAccount = { account: Schema.String };

const OneApp = {
  ...OfAccount,
  computerId: Schema.String,
  app: Schema.String,
};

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

export const KnownApps = Replica.single('apps', {
  group: AccountGroup,
  schema: Apps,
  refetchOnFocus: true,
  fetch: () => Effect.flatMap(Cloud, ({ apps }) => apps),
});

export const KnownNews = Replica.single('news', {
  group: AccountGroup,
  schema: Release,
  refetchOnFocus: true,
  fetch: () => Effect.flatMap(Cloud, ({ release }) => release),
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

export const WantedFiles = Replica.collection(DEVICE.filesOfApps, {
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

const withApp =
  (computerId: string, { id, state }: AppOnComputer) =>
  (computer: Computer): Computer =>
    computer.computerId === computerId
      ? {
          ...computer,
          apps: [
            ...computer.apps.filter((app) => app.id !== id),
            { id, state },
          ],
        }
      : computer;

export const AddApp = Replica.mutation('AddApp', {
  requires: { known: KnownComputers },
  args: Schema.Struct(OneApp),
  error: NotDone,
  optimistic: ({ account, computerId, app }, { known }) => {
    known.at({ account }).update((now) => {
      now.computers = now.computers.map(
        withApp(computerId, { id: app, state: 'Running' }),
      );
    });
  },
  run: ({ computerId, app }) =>
    Effect.flatMap(Cloud, (cloud) =>
      cloud.addApp({ computerId, appId: app }),
    ).pipe(Effect.mapError(notDone)),
});

export const RemoveApp = Replica.mutation('RemoveApp', {
  requires: { known: KnownComputers },
  args: Schema.Struct(OneApp),
  error: NotDone,
  optimistic: ({ account, computerId, app }, { known }) => {
    known.at({ account }).update((now) => {
      now.computers = now.computers.map((computer) =>
        computer.computerId === computerId
          ? { ...computer, apps: computer.apps.filter(({ id }) => id !== app) }
          : computer,
      );
    });
  },
  run: ({ computerId, app }) =>
    Effect.flatMap(Cloud, (cloud) =>
      cloud.removeApp({ computerId, appId: app }),
    ).pipe(Effect.mapError(notDone)),
});

export const SetApp = Replica.mutation('SetApp', {
  requires: { known: KnownComputers },
  args: Schema.Struct({
    ...OneApp,
    state: Schema.Literals(['Running', 'Stopped']),
  }),
  error: NotDone,
  optimistic: ({ account, computerId, app, state }, { known }) => {
    known.at({ account }).update((now) => {
      now.computers = now.computers.map(
        withApp(computerId, { id: app, state }),
      );
    });
  },
  run: ({ computerId, app, state }) =>
    Effect.gen(function* () {
      const cloud = yield* Cloud;
      const set = { Running: cloud.startApp, Stopped: cloud.stopApp }[state];
      yield* set({ computerId, appId: app });
    }).pipe(Effect.mapError(notDone)),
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
  KnownApps.layer,
  KnownNews.layer,
  WantedFiles.layer,
);

export { Apps, Computer, Release };

export type WantedFile = typeof WantedFile.Type;
