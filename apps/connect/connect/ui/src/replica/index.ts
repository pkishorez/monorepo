import { Effect, Layer, Result, Schedule, Schema, Stream } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import {
  Apps,
  Computer,
  Favourite,
  Favourites,
  isSameSetup,
  Release,
} from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import type { LocalInfo } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import {
  AgentChange,
  AgentSeen,
  AgentsSeen,
  ChatMessage,
  ChatSeen,
  ChatSettings,
  FolderList,
  FoundFolder,
  LookingFor,
  MemorySeen,
  ScheduleChange,
  ScheduleSeen,
  When,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import {
  DEVICE,
  ReduceMotion,
} from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { COMPUTER_GROUP } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { Cloud } from '../services/cloud/contract/index.ts';
import { ConnectServer } from '../services/connect-server/contract/index.ts';
import type {
  AskRefused,
  ConnectServerUnreachable,
  Reach as ReachOfServer,
} from '../services/connect-server/contract/index.ts';

export const AccountGroup = Replica.root().child(DEVICE.group);

export const AppGroup = AccountGroup.child('app');

export const AppRowsGroup = AppGroup.child(COMPUTER_GROUP);

export const ComputerGroup = AccountGroup.child('computer');

export const ChatGroup = ComputerGroup.child('chat');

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

export const KnownFavourites = Replica.single('favourites', {
  group: AccountGroup,
  schema: Favourites,
  refetchOnFocus: true,
  fetch: () =>
    Effect.flatMap(Cloud, (cloud) =>
      Effect.map(cloud.favourites.get, (favourites) => ({ favourites })),
    ),
});

const OneFavourite = Schema.Struct({ ...OfAccount, favourite: Favourite });

export const AddFavourite = Replica.mutation('AddFavourite', {
  requires: { known: KnownFavourites },
  args: OneFavourite,
  error: NotDone,
  optimistic: ({ account, favourite }, { known }) => {
    known.at({ account }).update((now) => {
      now.favourites = [...now.favourites, favourite];
    });
  },
  run: ({ favourite }) =>
    Effect.flatMap(Cloud, ({ favourites }) => favourites.add(favourite)).pipe(
      Effect.mapError(notDone),
    ),
});

export const RemoveFavourite = Replica.mutation('RemoveFavourite', {
  requires: { known: KnownFavourites },
  args: OneFavourite,
  error: NotDone,
  optimistic: ({ account, favourite }, { known }) => {
    known.at({ account }).update((now) => {
      now.favourites = now.favourites.filter(
        (one) => !isSameSetup(one, favourite),
      );
    });
  },
  run: ({ favourite }) =>
    Effect.flatMap(Cloud, ({ favourites }) =>
      favourites.remove(favourite),
    ).pipe(Effect.mapError(notDone)),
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

export const HapticsOn = Replica.preference('haptics', {
  schema: Schema.Boolean,
  default: true,
});

const withApp =
  (computerId: string, id: string) =>
  (computer: Computer): Computer =>
    computer.computerId === computerId
      ? {
          ...computer,
          apps: [
            ...computer.apps.filter((app) => app.id !== id),
            { id, state: 'Running', local: null },
          ],
        }
      : computer;

export const AddApp = Replica.mutation('AddApp', {
  requires: { known: KnownComputers },
  args: Schema.Struct(OneApp),
  error: NotDone,
  optimistic: ({ account, computerId, app }, { known }) => {
    known.at({ account }).update((now) => {
      now.computers = now.computers.map(withApp(computerId, app));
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
  optimistic: () => {},
  run: ({ computerId, folder, app }) =>
    Effect.flatMap(Cloud, ({ localApps }) =>
      localApps.add({ computerId, folder, app }),
    ).pipe(Effect.mapError(notDone)),
  commit: (_, { account }, { known }) => known.at({ account }).refresh(),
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
                  isStarting: true,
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

export const LocalAppsMade = Replica.single('local-apps-made', {
  args: Schema.Struct({ at: Schema.NullOr(Schema.Struct(Reach)) }),
  schema: Schema.Struct({ made: Schema.Array(FoundFolder) }),
  persist: false,
  refetchOnFocus: true,
  fetch: ({ at }) =>
    at === null
      ? Effect.succeed({ made: [] })
      : Effect.flatMap(ConnectServer, ({ localApps }) =>
          Effect.map(localApps.made(at), (made) => ({ made })),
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

const Line = Schema.Struct({ account: Schema.String, computer: Schema.String });

const TO_DIAL_AGAIN = '5 seconds';

const fromComputer = <A>(
  account: string,
  computer: string,
  watch: (
    server: ConnectServer['Service'],
    at: ReachOfServer,
  ) => Stream.Stream<A, ConnectServerUnreachable>,
) =>
  reachIn(account, computer).pipe(
    Stream.switchMap((at) =>
      at === null
        ? Stream.never
        : Stream.unwrap(
            Effect.map(ConnectServer, (server) => watch(server, at)),
          ).pipe(Stream.retry(Schedule.spaced(TO_DIAL_AGAIN))),
    ),
  );

const onceThere = (
  { account, computer }: typeof Line.Type,
  ask: (
    server: ConnectServer['Service'],
    at: ReachOfServer,
  ) => Effect.Effect<void, AskRefused | ConnectServerUnreachable>,
) =>
  fromComputer(account, computer, (server, at) =>
    Stream.fromEffect(
      ask(server, at).pipe(
        Effect.map(() => Result.succeed(undefined)),
        Effect.catchTag('AskRefused', (refused) =>
          Effect.succeed(Result.fail(notDone(refused))),
        ),
      ),
    ),
  ).pipe(
    Stream.runHead,
    Effect.flatMap(Effect.fromOption),
    Effect.orDie,
    Effect.flatMap(Effect.fromResult),
  );

const lineTo = ({ account, computer }: typeof Line.Type) =>
  ComputerGroup.path({ account, computer });

export const KnownAgents = Replica.single('agents', {
  group: ComputerGroup,
  schema: AgentsSeen,
  sync: ({ account, computer }) =>
    Sync.snapshot({
      subscribe: () =>
        fromComputer(account, computer, ({ agents }, at) =>
          agents.watch(at),
        ).pipe(Stream.map((seen) => [seen])),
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
          usage: null,
          signIn: null,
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
                : { status: null, isChecking: true, usage: null }),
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

const TheComputer = { account: Schema.String, computer: Schema.String };

const OneChat = { ...OnComputer, chatId: Schema.String };

const NewPrompt = { promptId: Schema.String, text: Schema.String };

export const Chats = Replica.collection('chats', {
  group: ComputerGroup,
  schema: ChatSeen,
  id: 'chatId',
  sync: ({ account, computer }) =>
    Sync.snapshot({
      subscribe: () =>
        fromComputer(account, computer, ({ chats }, at) => chats.watch(at)),
    }),
});

export const KnownChats = Replica.query('KnownChats', {
  requires: { chats: Chats },
  args: Schema.Struct(TheComputer),
  query:
    (computer, { chats }) =>
    (q) =>
      q
        .from({ chat: chats.at(computer) })
        .orderBy(({ chat }) => chat.saidAt, 'desc'),
});

export const ChatMessages = Replica.collection('messages', {
  group: ChatGroup,
  schema: ChatMessage,
  id: 'id',
  version: ({ id }) => id,
  sync: ({ account, computer, chat }) =>
    Sync.oldToNew({
      subscribe: ({ after }: { readonly after: ChatMessage | null }) =>
        fromComputer(account, computer, ({ chats }, at) =>
          chats.messages(at, chat, after?.id ?? null),
        ),
    }),
});

export const MessagesOfChat = Replica.query('MessagesOfChat', {
  requires: { messages: ChatMessages },
  args: Schema.Struct({ ...TheComputer, chat: Schema.String }),
  query:
    (chat, { messages }) =>
    (q) =>
      q
        .from({ message: messages.at(chat) })
        .orderBy(({ message }) => message.id, 'asc'),
});

export const CardPage = Replica.single('card-page', {
  group: ComputerGroup,
  args: Schema.Struct({
    app: Schema.String,
    tool: Schema.String,
    serverSha256: Schema.String,
  }),
  schema: Schema.Struct({ html: Schema.NullOr(Schema.String) }),
  persist: false,
  staleTime: '1 day',
  fetch: ({ account, computer, app, tool }) =>
    reachIn(account, computer).pipe(
      Stream.filter((at) => at !== null),
      Stream.runHead,
      Effect.flatMap(Effect.fromOption),
      Effect.flatMap((at) =>
        Effect.flatMap(ConnectServer, ({ cards }) =>
          cards.page(at, { appId: app, tool }),
        ),
      ),
    ),
});

export const chatAsked = ({
  chatId,
  agentId,
  settings,
  without,
  promptId,
  text,
  at,
}: {
  readonly chatId: string;
  readonly agentId: string;
  readonly settings: ChatSettings;
  readonly without: ReadonlyArray<string>;
  readonly promptId: string;
  readonly text: string;
  readonly at: number;
}): ChatSeen => ({
  chatId,
  title: text,
  agentId,
  saidAt: at,
  status: 'Working',
  problem: null,
  prompts: [{ promptId, text, at, due: null }],
  settings,
  without,
  asks: [],
});

const Said = {
  ...TheComputer,
  chatId: Schema.String,
  ...NewPrompt,
  at: Schema.Finite,
};

export const StartChat = Replica.mutation('StartChat', {
  queue: lineTo,
  requires: { chats: Chats, known: KnownComputers },
  args: Schema.Struct({
    ...Said,
    agentId: Schema.String,
    settings: ChatSettings,
    without: Schema.Array(Schema.String),
  }),
  error: NotDone,
  optimistic: ({ account, computer, ...asked }, { chats }) => {
    chats.at({ account, computer }).insert(chatAsked(asked));
  },
  run: ({ chatId, agentId, settings, without, promptId, text, ...line }) =>
    onceThere(line, ({ chats }, at) =>
      chats.start(at, { chatId, agentId, settings, without, promptId, text }),
    ),
});

export const SendToChat = Replica.mutation('SendToChat', {
  queue: lineTo,
  requires: { chats: Chats, known: KnownComputers },
  args: Schema.Struct(Said),
  error: NotDone,
  optimistic: (
    { account, computer, chatId, promptId, text, at },
    { chats },
  ) => {
    chats.at({ account, computer }).update(chatId, (chat) => {
      if (chat.prompts.some((one) => one.promptId === promptId)) return;
      chat.prompts = [...chat.prompts, { promptId, text, at, due: null }];
      chat.status = 'Working';
      chat.problem = null;
      chat.saidAt = at;
    });
  },
  run: ({ chatId, promptId, text, ...line }) =>
    onceThere(line, ({ chats }, at) =>
      chats.send(at, { chatId, promptId, text }),
    ),
});

const MESSAGES = [StartChat, SendToChat] as const;

export const SentMessages = Replica.transactions(MESSAGES);

export const ChangeChat = Replica.mutation('ChangeChat', {
  requires: { chats: Chats },
  args: Schema.Struct({ ...OneChat, settings: ChatSettings }),
  error: NotDone,
  optimistic: ({ account, computer, chatId, settings }, { chats }) => {
    chats.at({ account, computer }).update(chatId, (chat) => {
      chat.settings = settings;
    });
  },
  run: ({ address, key, chatId, settings }) =>
    Effect.flatMap(ConnectServer, ({ chats }) =>
      chats.change({ address, key }, chatId, settings),
    ).pipe(Effect.mapError(notDone)),
});

export const UseApp = Replica.mutation('UseApp', {
  requires: { chats: Chats },
  args: Schema.Struct({
    ...OneChat,
    app: Schema.String,
    isOn: Schema.Boolean,
  }),
  error: NotDone,
  optimistic: ({ account, computer, chatId, app, isOn }, { chats }) => {
    chats.at({ account, computer }).update(chatId, (chat) => {
      const others = chat.without.filter((one) => one !== app);
      chat.without = isOn ? others : [...others, app];
    });
  },
  run: ({ address, key, chatId, app, isOn }) =>
    Effect.flatMap(ConnectServer, ({ chats }) =>
      chats.use({ address, key }, chatId, app, isOn),
    ).pipe(Effect.mapError(notDone)),
});

const withoutAsk =
  (askId: string) =>
  (chat: { asks: ReadonlyArray<{ askId: string }>; status: string }) => {
    chat.asks = chat.asks.filter((ask) => ask.askId !== askId);
    if (chat.asks.length === 0) chat.status = 'Working';
  };

export const DecideAsk = Replica.mutation('DecideAsk', {
  requires: { chats: Chats },
  args: Schema.Struct({
    ...OneChat,
    askId: Schema.String,
    isYes: Schema.Boolean,
    when: Schema.NullOr(When),
  }),
  error: NotDone,
  optimistic: ({ account, computer, chatId, askId }, { chats }) => {
    chats.at({ account, computer }).update(chatId, withoutAsk(askId));
  },
  run: ({ address, key, chatId, askId, isYes, when }) =>
    Effect.flatMap(ConnectServer, ({ chats }) =>
      chats.decide({ address, key }, chatId, askId, isYes, when),
    ).pipe(Effect.mapError(notDone)),
});

export const AddAskedApp = Replica.mutation('AddAskedApp', {
  requires: { chats: Chats, known: KnownComputers, there: LocalAppsMade },
  args: Schema.Struct({
    ...OneChat,
    askId: Schema.String,
    ...NewApp,
    isNew: Schema.Boolean,
  }),
  error: NotDone,
  optimistic: ({ account, computer, chatId, askId }, { chats }) => {
    chats.at({ account, computer }).update(chatId, withoutAsk(askId));
  },
  run: ({ address, key, computer, chatId, askId, folder, app, isNew }) =>
    Effect.gen(function* () {
      const at = { address, key };
      const server = yield* ConnectServer;
      const { localApps } = yield* Cloud;
      yield* localApps.add({
        computerId: computer,
        folder: isNew ? yield* server.localApps.create(at, app) : folder,
        app,
      });
      yield* server.cloud.check(at);
      yield* server.chats.decide(at, chatId, askId, true, null);
    }).pipe(Effect.mapError(notDone)),
  commit: (_, { account, address, key }, { known, there }) => {
    known.at({ account }).refresh();
    there.at({ at: { address, key } }).refresh();
  },
});

export const RenameChat = Replica.mutation('RenameChat', {
  requires: { chats: Chats },
  args: Schema.Struct({ ...OneChat, title: Schema.String }),
  error: NotDone,
  optimistic: ({ account, computer, chatId, title }, { chats }) => {
    chats.at({ account, computer }).update(chatId, (chat) => {
      chat.title = title;
    });
  },
  run: ({ address, key, chatId, title }) =>
    Effect.flatMap(ConnectServer, ({ chats }) =>
      chats.rename({ address, key }, chatId, title),
    ).pipe(Effect.mapError(notDone)),
});

export const KnownSchedules = Replica.single('schedules', {
  group: ComputerGroup,
  schema: Schema.Struct({ schedules: Schema.Array(ScheduleSeen) }),
  sync: ({ account, computer }) =>
    Sync.snapshot({
      subscribe: () =>
        fromComputer(account, computer, ({ schedules }, at) =>
          schedules.watch(at),
        ).pipe(Stream.map((schedules) => [{ schedules }])),
    }),
});

export const KnownMemories = Replica.single('memories', {
  group: ComputerGroup,
  schema: Schema.Struct({ memories: Schema.Array(MemorySeen) }),
  sync: ({ account, computer }) =>
    Sync.snapshot({
      subscribe: () =>
        fromComputer(account, computer, ({ memories }, at) =>
          memories.watch(at),
        ).pipe(Stream.map((memories) => [{ memories }])),
    }),
});

export const RemoveChat = Replica.mutation('RemoveChat', {
  requires: { chats: Chats },
  args: Schema.Struct(OneChat),
  error: NotDone,
  optimistic: ({ account, computer, chatId }, { chats }) => {
    chats.at({ account, computer }).delete(chatId);
  },
  run: ({ address, key, chatId }) =>
    Effect.flatMap(ConnectServer, ({ chats }) =>
      chats.remove({ address, key }, chatId),
    ).pipe(Effect.mapError(notDone)),
});

export const RestoreChat = Replica.mutation('RestoreChat', {
  requires: { chats: Chats },
  args: Schema.Struct({ ...OnComputer, chat: ChatSeen }),
  error: NotDone,
  optimistic: ({ account, computer, chat }, { chats }) => {
    chats.at({ account, computer }).insert(chat);
  },
  run: ({ address, key, chat }) =>
    Effect.flatMap(ConnectServer, ({ chats }) =>
      chats.restore({ address, key }, chat.chatId),
    ).pipe(Effect.mapError(notDone)),
});

const OneSchedule = { ...OnComputer, scheduleId: Schema.String };

const stateAfter = (
  { state }: ScheduleSeen,
  { when, isOn }: ScheduleChange,
): ScheduleSeen['state'] => {
  if (isOn !== undefined) return isOn ? 'On' : 'Paused';
  return when !== undefined && state === 'Done' ? 'On' : state;
};

export const ChangeSchedule = Replica.mutation('ChangeSchedule', {
  requires: { known: KnownSchedules },
  args: Schema.Struct({ ...OneSchedule, change: ScheduleChange }),
  error: NotDone,
  optimistic: ({ account, computer, scheduleId, change }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.schedules = now.schedules.map((one) =>
        one.scheduleId === scheduleId
          ? {
              ...one,
              when: change.when ?? one.when,
              state: stateAfter(one, change),
            }
          : one,
      );
    });
  },
  run: ({ address, key, scheduleId, change }) =>
    Effect.flatMap(ConnectServer, ({ schedules }) =>
      schedules.change({ address, key }, scheduleId, change),
    ).pipe(Effect.mapError(notDone)),
});

export const RemoveSchedule = Replica.mutation('RemoveSchedule', {
  requires: { known: KnownSchedules },
  args: Schema.Struct(OneSchedule),
  error: NotDone,
  optimistic: ({ account, computer, scheduleId }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.schedules = now.schedules.filter(
        (one) => one.scheduleId !== scheduleId,
      );
    });
  },
  run: ({ address, key, scheduleId }) =>
    Effect.flatMap(ConnectServer, ({ schedules }) =>
      schedules.remove({ address, key }, scheduleId),
    ).pipe(Effect.mapError(notDone)),
});

export const RestoreSchedule = Replica.mutation('RestoreSchedule', {
  requires: { known: KnownSchedules },
  args: Schema.Struct({ ...OnComputer, schedule: ScheduleSeen }),
  error: NotDone,
  optimistic: ({ account, computer, schedule }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.schedules = [schedule, ...now.schedules];
    });
  },
  run: ({ address, key, schedule }) =>
    Effect.flatMap(ConnectServer, ({ schedules }) =>
      schedules.restore({ address, key }, schedule.scheduleId),
    ).pipe(Effect.mapError(notDone)),
});

const OneMemory = Schema.Struct({ ...OnComputer, memory: MemorySeen });

export const ForgetMemory = Replica.mutation('ForgetMemory', {
  requires: { known: KnownMemories },
  args: Schema.Struct({ ...OnComputer, memoryId: Schema.String }),
  error: NotDone,
  optimistic: ({ account, computer, memoryId }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.memories = now.memories.filter((one) => one.memoryId !== memoryId);
    });
  },
  run: ({ address, key, memoryId }) =>
    Effect.flatMap(ConnectServer, ({ memories }) =>
      memories.forget({ address, key }, memoryId),
    ).pipe(Effect.mapError(notDone)),
});

export const RestoreMemory = Replica.mutation('RestoreMemory', {
  requires: { known: KnownMemories },
  args: OneMemory,
  error: NotDone,
  optimistic: ({ account, computer, memory }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.memories = [memory, ...now.memories];
    });
  },
  run: ({ address, key, memory }) =>
    Effect.flatMap(ConnectServer, ({ memories }) =>
      memories.restore({ address, key }, memory.memoryId),
    ).pipe(Effect.mapError(notDone)),
});

export const MakePrimary = Replica.mutation('MakePrimary', {
  requires: { known: KnownComputers },
  args: Schema.Struct({ ...OfAccount, computerId: Schema.String }),
  error: NotDone,
  optimistic: ({ account, computerId }, { known }) => {
    known.at({ account }).update((now) => {
      now.computers = now.computers.map((computer) => ({
        ...computer,
        isPrimary: computer.computerId === computerId,
      }));
    });
  },
  run: ({ computerId }) =>
    Effect.flatMap(Cloud, ({ computers }) =>
      computers.makePrimary(computerId),
    ).pipe(Effect.mapError(notDone)),
});

export const replicaLayer = Replica.outbox(MESSAGES).pipe(
  Layer.provideMerge(
    Layer.mergeAll(
      KnownAgents.layer,
      KnownSchedules.layer,
      KnownMemories.layer,
      Chats.layer,
      ChatMessages.layer,
      CardPage.layer,
    ),
  ),
  Layer.provideMerge(
    Layer.mergeAll(
      KnownComputers.layer,
      KnownApps.layer,
      KnownNews.layer,
      KnownFavourites.layer,
      WantedFiles.layer,
      HapticsOn.layer,
      ReduceMotion.layer,
      FoldersThere.layer,
      LocalAppsMade.layer,
    ),
  ),
);

export {
  AgentChange,
  AgentSeen,
  AgentsSeen,
  Apps,
  ChatMessage,
  ChatSeen,
  ChatSettings,
  Computer,
  Favourite,
  MemorySeen,
  ReduceMotion,
  Release,
  ScheduleChange,
  ScheduleSeen,
  When,
};

export type { LocalInfo };
export type WantedFile = typeof WantedFile.Type;
