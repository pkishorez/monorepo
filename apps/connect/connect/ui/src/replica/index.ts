import {
  Effect,
  Layer,
  Option,
  Result,
  Schedule,
  Schema,
  Stream,
} from 'effect';
import { Replica, ReplicaOffline, Sync } from '@kestack/replica-toolkit';
import {
  Apps,
  Computer,
  Favourite,
  Favourites,
  Release,
  withFavourite,
  withFavouriteAt,
  withoutFavourite,
} from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import type { LocalInfo } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import {
  AgentSeen,
  AgentsSeen,
  ChatMessage,
  ChatSeen,
  ChatFile,
  ChatSettings,
  FolderList,
  FoundFolder,
  MemorySeen,
  Provider,
  ScheduleChange,
  ScheduleSeen,
  When,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import {
  DEVICE,
  ReduceMotion,
} from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { CloudUi } from '../services/cloud-ui/contract/index.ts';
import { Cloud } from '../services/cloud/contract/index.ts';
import type {
  CloudRefused,
  CloudUnreachable,
} from '../services/cloud/contract/index.ts';
import { ConnectServer } from '../services/connect-server/contract/index.ts';
import type {
  ConnectServerUnreachable,
  Reach as ReachOfServer,
} from '../services/connect-server/contract/index.ts';
import {
  AccountGroup,
  ChatGroup,
  ComputerGroup,
  TheComputer,
} from './groups.ts';
import { toSendLayer } from './to-send.ts';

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

const offline = (cause: unknown) => Effect.fail(new ReplicaOffline({ cause }));

const whileSignedIn = (account: string) =>
  Effect.flatMap(CloudUi, ({ accounts }) =>
    Stream.runHead(accounts.watch).pipe(
      Effect.flatMap(Effect.fromOption),
      Effect.filterOrFail((now) => now.account.id === account),
      Effect.catch(offline),
    ),
  );

const cloudLine = ({ account }: { readonly account: string }) =>
  `${AccountGroup.path({ account })}/cloud`;

const sendToCloud = <A, R = never>(
  account: string,
  ask: (
    cloud: Cloud['Service'],
  ) => Effect.Effect<A, CloudRefused | CloudUnreachable, R>,
) =>
  whileSignedIn(account).pipe(
    Effect.andThen(Effect.flatMap(Cloud, ask)),
    Effect.catchTags({
      CloudUnreachable: offline,
      CloudRefused: (refused) => Effect.fail(notDone(refused)),
    }),
  );

const thenTellComputers =
  <A>(
    change: (
      cloud: Cloud['Service'],
    ) => Effect.Effect<A, CloudRefused | CloudUnreachable>,
  ) =>
  (cloud: Cloud['Service']) =>
    Effect.gen(function* () {
      const server = yield* ConnectServer;
      const computers = yield* cloud.computers.get;
      const answer = yield* change(cloud);
      yield* Effect.forEach(
        computers,
        ({ status }) =>
          status._tag === 'Online'
            ? Effect.ignore(
                server.cloud.check({
                  address: status.address,
                  key: status.key,
                }),
              )
            : Effect.void,
        { concurrency: 'unbounded', discard: true },
      ).pipe(Effect.forkDetach);
      return answer;
    });

const Line = Schema.Struct(TheComputer);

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

const WhichFavourite = {
  ...OfAccount,
  computerId: Favourite.fields.computerId,
  agentId: Favourite.fields.agentId,
  model: Favourite.fields.model,
};

export const SaveFavourite = Replica.mutation('SaveFavourite', {
  queue: cloudLine,
  requires: { known: KnownFavourites },
  args: Schema.Struct({ ...OfAccount, favourite: Favourite }),
  error: NotDone,
  optimistic: ({ account, favourite }, { known }) => {
    known.at({ account }).update((now) => {
      now.favourites = withFavourite(now.favourites, favourite);
    });
  },
  run: ({ account, favourite }) =>
    sendToCloud(account, ({ favourites }) => favourites.save(favourite)),
});

export const MoveFavourite = Replica.mutation('MoveFavourite', {
  queue: cloudLine,
  requires: { known: KnownFavourites },
  args: Schema.Struct({ ...WhichFavourite, to: Schema.Finite }),
  error: NotDone,
  optimistic: ({ account, to, ...which }, { known }) => {
    known.at({ account }).update((now) => {
      now.favourites = withFavouriteAt(now.favourites, which, to);
    });
  },
  run: ({ account, to, ...which }) =>
    sendToCloud(account, ({ favourites }) => favourites.move(which, to)),
});

export const RemoveFavourite = Replica.mutation('RemoveFavourite', {
  queue: cloudLine,
  requires: { known: KnownFavourites },
  args: Schema.Struct(WhichFavourite),
  error: NotDone,
  optimistic: ({ account, ...which }, { known }) => {
    known.at({ account }).update((now) => {
      now.favourites = withoutFavourite(now.favourites, which);
    });
  },
  run: ({ account, ...which }) =>
    sendToCloud(account, ({ favourites }) => favourites.remove(which)),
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
  queue: cloudLine,
  requires: { known: KnownComputers },
  args: Schema.Struct(OneApp),
  error: NotDone,
  optimistic: ({ account, computerId, app }, { known }) => {
    known.at({ account }).update((now) => {
      now.computers = now.computers.map(withApp(computerId, app));
    });
  },
  run: ({ account, computerId, app }) =>
    sendToCloud(
      account,
      thenTellComputers(({ apps }) => apps.add({ computerId, appId: app })),
    ),
});

export const AddLocalApp = Replica.mutation('AddLocalApp', {
  queue: cloudLine,
  requires: { known: KnownComputers },
  args: Schema.Struct({ ...OfAccount, computerId: Schema.String, ...NewApp }),
  error: NotDone,
  optimistic: () => {},
  run: ({ account, computerId, folder, app }) =>
    sendToCloud(
      account,
      thenTellComputers(({ localApps }) =>
        localApps.add({ computerId, folder, app }),
      ),
    ),
  commit: (_, { account }, { known }) => known.at({ account }).refresh(),
});

export const RemoveApp = Replica.mutation('RemoveApp', {
  queue: cloudLine,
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
  run: ({ account, computerId, app }) =>
    sendToCloud(
      account,
      thenTellComputers(({ apps }) => apps.remove({ computerId, appId: app })),
    ),
});

export const ChangeComputer = Replica.mutation('ChangeComputer', {
  queue: cloudLine,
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
  run: ({ account, computerId, to }) =>
    sendToCloud(
      account,
      thenTellComputers(({ computers }) => {
        switch (to) {
          case 'Running':
            return computers.start(computerId);
          case 'Stopped':
            return computers.stop(computerId);
          case 'Removed':
            return computers.remove(computerId);
        }
      }),
    ),
});

export const DeleteData = Replica.mutation('DeleteData', {
  queue: (one) => `${lineTo(one)}/data/${one.app}`,
  requires: { computers: KnownComputers },
  args: Schema.Struct({
    ...TheComputer,
    app: Schema.String,
  }),
  error: NotDone,
  optimistic: () => {},
  run: ({ app, ...line }) =>
    onceThere(line, ({ appData }, at) => appData.delete(at, app)),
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
  args: Schema.Struct({ ...Reach, path: Schema.NullOr(Schema.String) }),
  schema: FolderList,
  persist: false,
  fetch: ({ address, key, path }) =>
    Effect.flatMap(ConnectServer, ({ folders }) =>
      folders.get({ address, key }, path),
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

const reachIn = (
  account: string,
  computer: string,
  serverSha256: string | null = null,
) =>
  KnownComputers.effect.stream({ account }).pipe(
    Stream.map((read) => {
      const found =
        read._tag === 'Pending'
          ? undefined
          : read.value?.computers.find(
              ({ computerId }) => computerId === computer,
            );
      return found?.status._tag === 'Online' &&
        (serverSha256 === null || found.serverSha256 === serverSha256)
        ? { address: found.status.address, key: found.status.key }
        : null;
    }),
    Stream.changesWith(
      (before, after) =>
        before?.address === after?.address && before?.key === after?.key,
    ),
  );

const TO_DIAL_AGAIN = '5 seconds';

const fromReached =
  <A>(
    watch: (
      server: ConnectServer['Service'],
      at: ReachOfServer,
    ) => Stream.Stream<A, ConnectServerUnreachable>,
  ) =>
  <E, R>(reached: Stream.Stream<ReachOfServer | null, E, R>) =>
    reached.pipe(
      Stream.switchMap((at) =>
        at === null
          ? Stream.never
          : Stream.unwrap(
              Effect.map(ConnectServer, (server) => watch(server, at)),
            ).pipe(Stream.retry(Schedule.spaced(TO_DIAL_AGAIN))),
      ),
    );

const fromComputer = <A>(
  account: string,
  computer: string,
  watch: Parameters<typeof fromReached<A>>[0],
) => reachIn(account, computer).pipe(fromReached(watch));

const onThisRelease = ({ account, computer }: typeof Line.Type) =>
  whileSignedIn(account).pipe(
    Effect.andThen(Effect.flatMap(CloudUi, ({ release }) => release.get)),
    Effect.catch(offline),
    Effect.map(({ serverSha256 }) => reachIn(account, computer, serverSha256)),
    Stream.unwrap,
  );

const onceThere = (
  line: typeof Line.Type,
  ask: (
    server: ConnectServer['Service'],
    at: ReachOfServer,
  ) => Effect.Effect<
    void,
    | ConnectServerUnreachable
    | { readonly _tag: string; readonly message: string }
  >,
) =>
  onThisRelease(line).pipe(
    fromReached((server, at) =>
      Stream.fromEffect(
        ask(server, at).pipe(
          Effect.map(() => Result.succeed(undefined)),
          Effect.catch((error) =>
            error._tag === 'ConnectServerUnreachable'
              ? Effect.fail(error as ConnectServerUnreachable)
              : Effect.succeed(Result.fail(notDone(error))),
          ),
        ),
      ),
    ),
    Stream.runHead,
    Effect.flatMap((answer) =>
      Option.isNone(answer)
        ? Effect.die('it stopped waiting for the Computer')
        : Effect.fromResult(answer.value),
    ),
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

const OneAgent = { ...TheComputer, agentId: Schema.String };

export const ProvidersThere = Replica.single('providers-there', {
  args: Schema.Struct({ at: Schema.NullOr(Schema.Struct(Reach)) }),
  schema: Schema.Struct({ providers: Schema.Array(Provider) }),
  persist: false,
  staleTime: '1 hour',
  fetch: ({ at }) =>
    at === null
      ? Effect.succeed({ providers: [] })
      : Effect.flatMap(ConnectServer, ({ agents }) =>
          Effect.map(agents.providers(at), (providers) => ({ providers })),
        ),
});

export const RenameAgent = Replica.mutation('RenameAgent', {
  queue: lineTo,
  requires: { known: KnownAgents, computers: KnownComputers },
  args: Schema.Struct({ ...OneAgent, name: Schema.String }),
  error: NotDone,
  optimistic: ({ account, computer, agentId, name }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.agents = now.agents.map((agent) =>
        agent.agentId === agentId ? { ...agent, name } : agent,
      );
    });
  },
  run: ({ agentId, name, ...line }) =>
    onceThere(line, ({ agents }, at) => agents.rename(at, agentId, name)),
});

export const RemoveAgent = Replica.mutation('RemoveAgent', {
  queue: lineTo,
  requires: { known: KnownAgents, computers: KnownComputers },
  args: Schema.Struct(OneAgent),
  error: NotDone,
  optimistic: ({ account, computer, agentId }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.agents = now.agents.filter((agent) => agent.agentId !== agentId);
    });
  },
  run: ({ agentId, ...line }) =>
    onceThere(line, ({ agents }, at) => agents.remove(at, agentId)),
});

const OneChat = { ...TheComputer, chatId: Schema.String };

const NewPrompt = {
  promptId: Schema.String,
  text: Schema.String,
  files: Schema.optionalKey(Schema.Array(ChatFile)),
};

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
  without = [],
  promptId,
  text,
  files = [],
  at,
}: {
  readonly chatId: string;
  readonly agentId: string;
  readonly settings: ChatSettings;
  readonly without?: ReadonlyArray<string>;
  readonly promptId: string;
  readonly text: string;
  readonly files?: ReadonlyArray<ChatFile>;
  readonly at: number;
}): ChatSeen => ({
  chatId,
  title: text === '' ? (files[0]?.name ?? '') : text,
  agentId,
  saidAt: at,
  status: 'Working',
  problem: null,
  prompts: [{ promptId, text, files, at, due: null }],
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
  requires: { chats: Chats, computers: KnownComputers },
  args: Schema.Struct({
    ...Said,
    agentId: Schema.String,
    settings: ChatSettings,
    without: Schema.optionalKey(Schema.Array(Schema.String)),
  }),
  error: NotDone,
  optimistic: ({ account, computer, ...asked }, { chats }) => {
    chats.at({ account, computer }).insert(chatAsked(asked));
  },
  run: ({
    chatId,
    agentId,
    settings,
    without = [],
    promptId,
    text,
    files = [],
    ...line
  }) =>
    onceThere(line, ({ chats }, at) =>
      chats.start(at, {
        chatId,
        agentId,
        settings,
        without,
        promptId,
        text,
        files,
      }),
    ),
});

export const SendToChat = Replica.mutation('SendToChat', {
  queue: lineTo,
  requires: { chats: Chats, computers: KnownComputers },
  args: Schema.Struct(Said),
  error: NotDone,
  optimistic: (
    { account, computer, chatId, promptId, text, files = [], at },
    { chats },
  ) => {
    chats.at({ account, computer }).update(chatId, (chat) => {
      if (chat.prompts.some((one) => one.promptId === promptId)) return;
      chat.prompts = [
        ...chat.prompts,
        { promptId, text, files, at, due: null },
      ];
      chat.status = 'Working';
      chat.problem = null;
      chat.saidAt = at;
    });
  },
  run: ({ chatId, promptId, text, files = [], ...line }) =>
    onceThere(line, ({ chats }, at) =>
      chats.send(at, { chatId, promptId, text, files }),
    ),
});

export const RemoveUpload = Replica.mutation('RemoveUpload', {
  queue: lineTo,
  requires: { computers: KnownComputers },
  args: Schema.Struct({ ...TheComputer, fileId: Schema.String }),
  error: NotDone,
  optimistic: () => {},
  run: ({ fileId, ...line }) =>
    onceThere(line, ({ uploads }, at) =>
      uploads
        .remove(at, fileId)
        .pipe(Effect.catchTag('AskRefused', () => Effect.void)),
    ),
});

const MESSAGES = [StartChat, SendToChat] as const;

export const SentMessages = Replica.transactions(MESSAGES);

export const ChangeChat = Replica.mutation('ChangeChat', {
  queue: lineTo,
  requires: { chats: Chats, computers: KnownComputers },
  args: Schema.Struct({ ...OneChat, settings: ChatSettings }),
  error: NotDone,
  optimistic: ({ account, computer, chatId, settings }, { chats }) => {
    chats.at({ account, computer }).update(chatId, (chat) => {
      chat.settings = settings;
    });
  },
  run: ({ chatId, settings, ...line }) =>
    onceThere(line, ({ chats }, at) => chats.change(at, chatId, settings)),
});

export const UseApps = Replica.mutation('UseApps', {
  queue: lineTo,
  requires: { chats: Chats, computers: KnownComputers },
  args: Schema.Struct({ ...OneChat, without: Schema.Array(Schema.String) }),
  error: NotDone,
  optimistic: ({ account, computer, chatId, without }, { chats }) => {
    chats.at({ account, computer }).update(chatId, (chat) => {
      chat.without = without;
    });
  },
  run: ({ chatId, without, ...line }) =>
    onceThere(line, ({ chats }, at) => chats.useApps(at, chatId, without)),
});

const withoutAsk =
  (askId: string) =>
  (chat: { asks: ReadonlyArray<{ askId: string }>; status: string }) => {
    chat.asks = chat.asks.filter((ask) => ask.askId !== askId);
    if (chat.asks.length === 0) chat.status = 'Working';
  };

export const DecideAsk = Replica.mutation('DecideAsk', {
  queue: lineTo,
  requires: { chats: Chats, computers: KnownComputers },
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
  run: ({ chatId, askId, isYes, when, ...line }) =>
    onceThere(line, ({ chats }, at) =>
      chats.decide(at, chatId, askId, isYes, when),
    ),
});

export const AddAskedApp = Replica.mutation('AddAskedApp', {
  requires: { chats: Chats, known: KnownComputers, there: LocalAppsMade },
  args: Schema.Struct({
    ...OneChat,
    ...Reach,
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
  queue: lineTo,
  requires: { chats: Chats, computers: KnownComputers },
  args: Schema.Struct({ ...OneChat, title: Schema.String }),
  error: NotDone,
  optimistic: ({ account, computer, chatId, title }, { chats }) => {
    chats.at({ account, computer }).update(chatId, (chat) => {
      chat.title = title;
    });
  },
  run: ({ chatId, title, ...line }) =>
    onceThere(line, ({ chats }, at) => chats.rename(at, chatId, title)),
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
  queue: lineTo,
  requires: { chats: Chats, computers: KnownComputers },
  args: Schema.Struct(OneChat),
  error: NotDone,
  optimistic: ({ account, computer, chatId }, { chats }) => {
    chats.at({ account, computer }).delete(chatId);
  },
  run: ({ chatId, ...line }) =>
    onceThere(line, ({ chats }, at) => chats.remove(at, chatId)),
});

export const RestoreChat = Replica.mutation('RestoreChat', {
  queue: lineTo,
  requires: { chats: Chats, computers: KnownComputers },
  args: Schema.Struct({ ...TheComputer, chat: ChatSeen }),
  error: NotDone,
  optimistic: ({ account, computer, chat }, { chats }) => {
    chats.at({ account, computer }).insert(chat);
  },
  run: ({ chat, ...line }) =>
    onceThere(line, ({ chats }, at) => chats.restore(at, chat.chatId)),
});

const OneSchedule = { ...TheComputer, scheduleId: Schema.String };

const stateAfter = (
  { state }: ScheduleSeen,
  { when, isOn }: ScheduleChange,
): ScheduleSeen['state'] => {
  if (isOn !== undefined) return isOn ? 'On' : 'Paused';
  return when !== undefined && state === 'Done' ? 'On' : state;
};

export const ChangeSchedule = Replica.mutation('ChangeSchedule', {
  queue: lineTo,
  requires: { known: KnownSchedules, computers: KnownComputers },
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
  run: ({ scheduleId, change, ...line }) =>
    onceThere(line, ({ schedules }, at) =>
      schedules.change(at, scheduleId, change),
    ),
});

export const RemoveSchedule = Replica.mutation('RemoveSchedule', {
  queue: lineTo,
  requires: { known: KnownSchedules, computers: KnownComputers },
  args: Schema.Struct(OneSchedule),
  error: NotDone,
  optimistic: ({ account, computer, scheduleId }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.schedules = now.schedules.filter(
        (one) => one.scheduleId !== scheduleId,
      );
    });
  },
  run: ({ scheduleId, ...line }) =>
    onceThere(line, ({ schedules }, at) => schedules.remove(at, scheduleId)),
});

export const RestoreSchedule = Replica.mutation('RestoreSchedule', {
  queue: lineTo,
  requires: { known: KnownSchedules, computers: KnownComputers },
  args: Schema.Struct({ ...TheComputer, schedule: ScheduleSeen }),
  error: NotDone,
  optimistic: ({ account, computer, schedule }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.schedules = [
        schedule,
        ...now.schedules.filter(
          ({ scheduleId }) => scheduleId !== schedule.scheduleId,
        ),
      ];
    });
  },
  run: ({ schedule, ...line }) =>
    onceThere(line, ({ schedules }, at) =>
      schedules.restore(at, schedule.scheduleId),
    ),
});

export const ForgetMemory = Replica.mutation('ForgetMemory', {
  queue: lineTo,
  requires: { known: KnownMemories, computers: KnownComputers },
  args: Schema.Struct({ ...TheComputer, memoryId: Schema.String }),
  error: NotDone,
  optimistic: ({ account, computer, memoryId }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.memories = now.memories.filter((one) => one.memoryId !== memoryId);
    });
  },
  run: ({ memoryId, ...line }) =>
    onceThere(line, ({ memories }, at) => memories.forget(at, memoryId)),
});

export const RestoreMemory = Replica.mutation('RestoreMemory', {
  queue: lineTo,
  requires: { known: KnownMemories, computers: KnownComputers },
  args: Schema.Struct({ ...TheComputer, memory: MemorySeen }),
  error: NotDone,
  optimistic: ({ account, computer, memory }, { known }) => {
    known.at({ account, computer }).update((now) => {
      now.memories = [
        memory,
        ...now.memories.filter(({ memoryId }) => memoryId !== memory.memoryId),
      ];
    });
  },
  run: ({ memory, ...line }) =>
    onceThere(line, ({ memories }, at) =>
      memories.restore(at, memory.memoryId),
    ),
});

export const MakePrimary = Replica.mutation('MakePrimary', {
  queue: cloudLine,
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
  run: ({ account, computerId }) =>
    sendToCloud(account, ({ computers }) => computers.makePrimary(computerId)),
});

const CHANGES = [
  ...MESSAGES,
  RemoveUpload,
  SaveFavourite,
  MoveFavourite,
  RemoveFavourite,
  AddApp,
  AddLocalApp,
  RemoveApp,
  ChangeComputer,
  MakePrimary,
  DeleteData,
  RenameAgent,
  RemoveAgent,
  ChangeChat,
  UseApps,
  DecideAsk,
  RenameChat,
  RemoveChat,
  RestoreChat,
  ChangeSchedule,
  RemoveSchedule,
  RestoreSchedule,
  ForgetMemory,
  RestoreMemory,
] as const;

export const Changes = Replica.transactions(CHANGES);

const knownLayer = Layer.mergeAll(
  KnownAgents.layer,
  KnownSchedules.layer,
  KnownMemories.layer,
  Chats.layer,
  ChatMessages.layer,
  CardPage.layer,
).pipe(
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
      ProvidersThere.layer,
      LocalAppsMade.layer,
      toSendLayer,
    ),
  ),
);

export const replicaLayer = Replica.outbox(CHANGES).pipe(
  Layer.provideMerge(knownLayer),
);

export {
  AccountGroup,
  AppGroup,
  AppRowsGroup,
  ChatGroup,
  ComputerGroup,
} from './groups.ts';
export {
  BytesToSend,
  bytesToSend,
  FileToSend,
  FilesToSend,
  filesToSend,
  KnownFilesToSend,
  KnownMessagesToSend,
  KnownUploadProgress,
  MessagesToSend,
  messagesToSend,
  MessageToSend,
  UploadProgress,
} from './to-send.ts';

export {
  AgentSeen,
  AgentsSeen,
  Apps,
  ChatMessage,
  ChatFile,
  ChatSeen,
  ChatSettings,
  Computer,
  Favourite,
  MemorySeen,
  Provider,
  ReduceMotion,
  Release,
  ScheduleChange,
  ScheduleSeen,
  When,
};

export type { LocalInfo };
export type WantedFile = typeof WantedFile.Type;

export type ChangeMade = (typeof Changes.data.initial)[number];
