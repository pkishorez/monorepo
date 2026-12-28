import { Effect, Layer, Schema, Stream } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import {
  Apps,
  Computer,
  Release,
} from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import type { LocalInfo } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import {
  AgentChange,
  AgentSeen,
  AgentsSeen,
  FolderList,
  LookingFor,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { DEVICE } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { COMPUTER_GROUP } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { Cloud } from '../services/cloud/contract/index.ts';
import { ConnectServer } from '../services/connect-server/contract/index.ts';

export const AccountGroup = Replica.root().child(DEVICE.group);

export const AppGroup = AccountGroup.child('app');

export const AppRowsGroup = AppGroup.child(COMPUTER_GROUP);

export const ComputerGroup = AccountGroup.child('computer');

const OfAccount = { account: Schema.String };

const OneApp = {
  ...OfAccount,
  computerId: Schema.String,
  app: Schema.String,
};

const Reach = { address: Schema.String, key: Schema.String };

const NewApp = {
  folder: Schema.String.annotate({
    examples: ['/Users/ada/local-apps/habits'],
  }),
  app: Schema.Struct({
    id: Schema.String,
    name: Schema.String,
    icon: Schema.String,
    description: Schema.String,
  }).annotate({
    examples: [
      {
        id: 'habits',
        name: 'Habits',
        icon: 'sprout',
        description: 'What you keep doing',
      },
    ],
  }),
};

export const NewLocalApp = Schema.Struct(NewApp);

const NotDone = Schema.Struct({ message: Schema.String });

const notDone = ({ message }: { readonly message: string }) => ({ message });

export const KnownComputers = Replica.single('computers', {
  group: AccountGroup,
  schema: Schema.Struct({ computers: Schema.Array(Computer) }),
  fetch: () =>
    Effect.flatMap(Cloud, (cloud) =>
      Effect.map(cloud.computers.get, (computers) => ({ computers })),
    ),
});

export const KnownApps = Replica.single('apps', {
  group: AccountGroup,
  schema: Apps,
  refetchOnFocus: true,
  fetch: () => Effect.flatMap(Cloud, ({ apps }) => apps.get),
});

export const KnownNews = Replica.single('news', {
  group: AccountGroup,
  schema: Release,
  refetchOnFocus: true,
  fetch: () => Effect.flatMap(Cloud, ({ release }) => release.get),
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
  (computerId: string, id: string, local: LocalInfo | null) =>
  (computer: Computer): Computer =>
    computer.computerId === computerId
      ? {
          ...computer,
          apps: [
            ...computer.apps.filter((app) => app.id !== id),
            { id, state: 'Running', local },
          ],
        }
      : computer;

export const AddApp = Replica.mutation('AddApp', {
  requires: { known: KnownComputers },
  args: Schema.Struct(OneApp),
  error: NotDone,
  optimistic: ({ account, computerId, app }, { known }) => {
    known.at({ account }).update((now) => {
      now.computers = now.computers.map(withApp(computerId, app, null));
    });
  },
  run: ({ computerId, app }) =>
    Effect.flatMap(Cloud, (cloud) =>
      cloud.apps.add({ computerId, appId: app }),
    ).pipe(Effect.mapError(notDone)),
});

export const AddLocalApp = Replica.mutation('AddLocalApp', {
  requires: { known: KnownComputers },
  args: Schema.Struct({ ...OfAccount, computerId: Schema.String, ...NewApp }),
  error: NotDone,
  optimistic: ({ account, computerId, folder, app }, { known }) => {
    known.at({ account }).update((now) => {
      now.computers = now.computers.map(
        withApp(computerId, `${app.id}-local`, { ...app, folder }),
      );
    });
  },
  run: ({ computerId, folder, app }) =>
    Effect.flatMap(Cloud, ({ localApps }) =>
      localApps.add({ computerId, folder, app }),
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
      cloud.apps.remove({ computerId, appId: app }),
    ).pipe(Effect.mapError(notDone)),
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
      const { computers } = yield* Cloud;
      const change = {
        Running: computers.start,
        Stopped: computers.stop,
        Removed: computers.remove,
      }[to];
      yield* change(computerId);
    }).pipe(Effect.mapError(notDone)),
});

export const DeleteData = Replica.mutation('DeleteData', {
  requires: {},
  args: Schema.Struct({
    ...Reach,
    computerId: Schema.String,
    app: Schema.String,
  }),
  error: NotDone,
  optimistic: () => {},
  run: ({ address, key, app }) =>
    Effect.flatMap(ConnectServer, ({ appData }) =>
      appData.delete({ address, key }, app),
    ).pipe(Effect.mapError(notDone)),
});

export const BuildLocalApp = Replica.mutation('BuildLocalApp', {
  requires: {},
  args: Schema.Struct({
    ...Reach,
    app: Schema.String,
    verb: Schema.Literals(['Reload', 'Stop']),
  }),
  error: NotDone,
  optimistic: () => {},
  run: ({ address, key, app, verb }) =>
    Effect.flatMap(ConnectServer, ({ localApps }) =>
      verb === 'Reload'
        ? localApps.reload({ address, key }, app)
        : localApps.stop({ address, key }, app),
    ).pipe(Effect.mapError(notDone)),
});

export const FoldersThere = Replica.single('folders-there', {
  args: Schema.Struct({
    ...Reach,
    path: Schema.NullOr(Schema.String),
    lookingFor: LookingFor,
  }),
  schema: FolderList,
  persist: false,
  fetch: ({ address, key, path, lookingFor }) =>
    Effect.flatMap(ConnectServer, ({ folders }) =>
      folders.get({ address, key }, path, lookingFor),
    ),
});

const reachIn = (account: string, computer: string) =>
  KnownComputers.effect.stream({ account }).pipe(
    Stream.map((read) => {
      const status =
        read._tag === 'Pending'
          ? undefined
          : read.value?.computers.find(
              ({ computerId }) => computerId === computer,
            )?.status;
      return status?._tag === 'Online'
        ? { address: status.address, key: status.key }
        : null;
    }),
    Stream.changesWith(
      (before, after) =>
        before?.address === after?.address && before?.key === after?.key,
    ),
  );

export const KnownAgents = Replica.single('agents', {
  group: ComputerGroup,
  schema: AgentsSeen,
  sync: ({ account, computer }) =>
    Sync.snapshot({
      subscribe: () =>
        reachIn(account, computer).pipe(
          Stream.switchMap((at) =>
            at === null
              ? Stream.never
              : Stream.unwrap(
                  Effect.map(ConnectServer, ({ agents }) => agents.watch(at)),
                ),
          ),
          Stream.map((seen) => [seen]),
        ),
    }),
});

const OnComputer = {
  account: Schema.String,
  computer: Schema.String,
  ...Reach,
};

const OneAgent = { ...OnComputer, agentId: Schema.String };

export const AddAgent = Replica.mutation('AddAgent', {
  requires: { known: KnownAgents },
  args: Schema.Struct({
    ...OneAgent,
    kind: AgentSeen.fields.kind,
    name: Schema.String,
    home: Schema.String,
  }),
  error: NotDone,
  optimistic: ({ account, computer, ...asked }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.agents = [
        ...now.agents,
        {
          agentId: asked.agentId,
          kind: asked.kind,
          name: asked.name,
          home: asked.home,
          model: null,
          effort: null,
          isFirst: false,
          status: null,
          isChecking: true,
        },
      ];
    });
  },
  run: ({ address, key, agentId, name, home }) =>
    Effect.flatMap(ConnectServer, ({ agents }) =>
      agents.add({ address, key }, { agentId, name, home }),
    ).pipe(Effect.mapError(notDone)),
});

export const ChangeAgent = Replica.mutation('ChangeAgent', {
  requires: { known: KnownAgents },
  args: Schema.Struct({ ...OneAgent, change: AgentChange }),
  error: NotDone,
  optimistic: ({ account, computer, agentId, change }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.agents = now.agents.map((agent) =>
        agent.agentId === agentId
          ? {
              ...agent,
              ...change,
              ...(change.home === undefined
                ? {}
                : { status: null, isChecking: true }),
            }
          : change.isFirst === true
            ? { ...agent, isFirst: false }
            : agent,
      );
    });
  },
  run: ({ address, key, agentId, change }) =>
    Effect.flatMap(ConnectServer, ({ agents }) =>
      agents.change({ address, key }, agentId, change),
    ).pipe(Effect.mapError(notDone)),
});

export const RemoveAgent = Replica.mutation('RemoveAgent', {
  requires: { known: KnownAgents },
  args: Schema.Struct(OneAgent),
  error: NotDone,
  optimistic: ({ account, computer, agentId }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.agents = now.agents.filter((agent) => agent.agentId !== agentId);
    });
  },
  run: ({ address, key, agentId }) =>
    Effect.flatMap(ConnectServer, ({ agents }) =>
      agents.remove({ address, key }, agentId),
    ).pipe(Effect.mapError(notDone)),
});

export const RestoreAgent = Replica.mutation('RestoreAgent', {
  requires: { known: KnownAgents },
  args: Schema.Struct({ ...OnComputer, agent: AgentSeen }),
  error: NotDone,
  optimistic: ({ account, computer, agent }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.agents = [
        ...now.agents.map((one) =>
          agent.isFirst ? { ...one, isFirst: false } : one,
        ),
        agent,
      ];
    });
  },
  run: ({ address, key, agent }) =>
    Effect.flatMap(ConnectServer, ({ agents }) =>
      agents.restore({ address, key }, agent.agentId),
    ).pipe(Effect.mapError(notDone)),
});

export const replicaLayer = KnownAgents.layer.pipe(
  Layer.provideMerge(
    Layer.mergeAll(
      KnownComputers.layer,
      KnownApps.layer,
      KnownNews.layer,
      WantedFiles.layer,
      FoldersThere.layer,
    ),
  ),
);

export { AgentChange, AgentSeen, AgentsSeen, Apps, Computer, Release };

export type { LocalInfo };
export type WantedFile = typeof WantedFile.Type;
