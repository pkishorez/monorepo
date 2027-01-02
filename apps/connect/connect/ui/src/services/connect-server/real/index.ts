import { Cause, Context, Effect, Layer, RcMap, Stream } from 'effect';
import type { Scope } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import {
  ConnectServerForConnectUi,
  PATH,
  UPLOADS_PATH,
  UploadsCalls,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { Refused } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { client } from '@kestack/rpc-toolkit/rpc/websocket';
import {
  AskRefused,
  ConnectServer,
  ConnectServerUnreachable,
  DataNotDeleted,
  FolderUnreadable,
  NotBuilding,
  PartNotNext,
} from '../contract/index.ts';
import type { Reach } from '../contract/index.ts';

const TO_CHECK = '10 seconds';
const TO_READ = '20 seconds';
const TO_FINISH = '70 seconds';
const TO_UPLOAD = '5 minutes';

const unreachable = (message: string) =>
  new ConnectServerUnreachable({ message });

const notBuilding = ({ why }: { readonly why: string }) =>
  Effect.fail(new NotBuilding({ message: why }));

const askRefused = ({ why }: { readonly why: string }) =>
  Effect.fail(new AskRefused({ message: why }));

const dropped = ({ address }: Reach) =>
  unreachable(`Lost the connection to ${address}`);

class Asked extends Context.Service<
  Asked,
  RpcClient.FromGroup<
    typeof ConnectServerForConnectUi,
    RpcClientError.RpcClientError
  >
>()('ConnectUi/service/ConnectServer/Asked') {}

class Uploads extends Context.Service<
  Uploads,
  RpcClient.FromGroup<typeof UploadsCalls, RpcClientError.RpcClientError>
>()('ConnectUi/service/ConnectServer/Uploads') {}

const connect = ({ address, key }: Reach) =>
  Effect.map(
    Layer.build(
      Layer.effect(Asked)(RpcClient.make(ConnectServerForConnectUi)).pipe(
        Layer.provide(
          client(ConnectServerForConnectUi, {
            url: `${address}${PATH}`,
            key,
            retryTransientErrors: false,
          }),
        ),
      ),
    ),
    Context.get(Asked),
  );

const connectUploads = ({ address, key }: Reach) =>
  Effect.map(
    Layer.build(
      Layer.effect(Uploads)(RpcClient.make(UploadsCalls)).pipe(
        Layer.provide(
          client(UploadsCalls, {
            url: `${address}${UPLOADS_PATH}`,
            key,
            retryTransientErrors: false,
            binary: true,
          }),
        ),
      ),
    ),
    Context.get(Uploads),
  );

const answerFrom = <Server, A, E>(
  connection: Effect.Effect<Server, never, Scope.Scope>,
  at: Reach,
  patience: '10 seconds' | '20 seconds' | '70 seconds' | '5 minutes',
  call: (server: Server) => Effect.Effect<A, E | RpcClientError.RpcClientError>,
) =>
  Effect.flatMap(connection, call).pipe(
    Effect.scoped,
    Effect.catchTag('RpcClientError', () => Effect.fail(dropped(at))),
    Effect.catchDefect((defect) => Effect.fail(unreachable(`${defect}`))),
    Effect.catchCauseIf(Cause.hasInterruptsOnly, () =>
      Effect.fail(dropped(at)),
    ),
    Effect.timeoutOrElse({
      duration: patience,
      orElse: () =>
        Effect.fail(unreachable(`No answer from ${at.address} in ${patience}`)),
    }),
  );

export const connectServerLayer = Layer.effect(ConnectServer)(
  Effect.gen(function* () {
    const connections = yield* RcMap.make({ lookup: connect });
    const uploads = yield* RcMap.make({
      lookup: connectUploads,
      idleTimeToLive: '10 seconds',
    });
    const ask = <A, E>(
      at: Reach,
      patience: '10 seconds' | '20 seconds' | '70 seconds',
      call: (
        server: Asked['Service'],
      ) => Effect.Effect<A, E | RpcClientError.RpcClientError>,
    ) => answerFrom(RcMap.get(connections, at), at, patience, call);
    const watch = <A>(
      at: Reach,
      call: (
        server: Asked['Service'],
      ) => Stream.Stream<A, Refused | RpcClientError.RpcClientError>,
    ) =>
      Stream.unwrap(Effect.map(RcMap.get(connections, at), call)).pipe(
        Stream.mapError((error) =>
          error._tag === 'Refused' ? unreachable(error.why) : dropped(at),
        ),
        Stream.catchDefect((defect) => Stream.fail(unreachable(`${defect}`))),
        Stream.catchCauseIf(Cause.hasInterruptsOnly, () =>
          Stream.fail(dropped(at)),
        ),
      );
    const asked = <A>(
      at: Reach,
      patience: '20 seconds' | '70 seconds',
      call: (
        server: Asked['Service'],
      ) => Effect.Effect<A, Refused | RpcClientError.RpcClientError>,
    ) =>
      ask(at, patience, (server) =>
        call(server).pipe(Effect.catchTag('Refused', askRefused)),
      );
    return {
      apps: { watch: (at) => watch(at, (server) => server['Apps.Watch']()) },
      agents: {
        watch: (at) => watch(at, (server) => server['Agents.Watch']()),
        providers: (at) =>
          asked(at, TO_READ, (server) =>
            Effect.map(
              server['Agents.Providers'](),
              ({ providers }) => providers,
            ),
          ),
        add: (at, agent) =>
          asked(at, TO_READ, (server) => server['Agents.Add'](agent)),
        rename: (at, agentId, name) =>
          asked(at, TO_READ, (server) =>
            server['Agents.Rename']({ agentId, name }),
          ),
        check: (at, agentId) =>
          asked(at, TO_FINISH, (server) => server['Agents.Check']({ agentId })),
        signIn: (at, agentId) =>
          asked(at, TO_FINISH, (server) =>
            server['Agents.SignIn']({ agentId }),
          ),
        giveCode: (at, agentId, code) =>
          asked(at, TO_FINISH, (server) =>
            server['Agents.GiveCode']({ agentId, code }),
          ),
        stopSignIn: (at, agentId) =>
          asked(at, TO_READ, (server) =>
            server['Agents.StopSignIn']({ agentId }),
          ),
        useKey: (at, agentId, key) =>
          asked(at, TO_FINISH, (server) =>
            server['Agents.UseKey']({ agentId, key }),
          ),
        remove: (at, agentId) =>
          asked(at, TO_READ, (server) => server['Agents.Remove']({ agentId })),
        installClaudeCode: (at) =>
          asked(at, TO_READ, (server) => server['Agents.InstallClaudeCode']()),
        updateClaudeCode: (at) =>
          asked(at, TO_READ, (server) => server['Agents.UpdateClaudeCode']()),
      },
      chats: {
        watch: (at) => watch(at, (server) => server['Chats.Watch']()),
        messages: (at, chatId, after) =>
          watch(at, (server) => server['Chats.Messages']({ chatId, after })),
        links: (at, chatId, of) =>
          asked(at, TO_READ, (server) => server['Chats.Links']({ chatId, of })),
        start: (at, chat) =>
          asked(at, TO_READ, (server) => server['Chats.Start'](chat)),
        send: (at, prompt) =>
          asked(at, TO_READ, (server) => server['Chats.Send'](prompt)),
        stop: (at, chatId) =>
          asked(at, TO_FINISH, (server) => server['Chats.Stop']({ chatId })),
        answer: (at, chatId, request, reply) =>
          asked(at, TO_READ, (server) =>
            server['Chats.Answer']({ chatId, request, reply }),
          ),
        change: (at, chatId, settings) =>
          asked(at, TO_READ, (server) =>
            server['Chats.Change']({ chatId, settings }),
          ),
        useApps: (at, chatId, without) =>
          asked(at, TO_READ, (server) =>
            server['Chats.UseApps']({ chatId, without }),
          ),
        decide: (at, chatId, askId, isYes, when) =>
          asked(at, TO_READ, (server) =>
            server['Chats.Decide']({ chatId, askId, isYes, when }),
          ),
        rename: (at, chatId, title) =>
          asked(at, TO_READ, (server) =>
            server['Chats.Rename']({ chatId, title }),
          ),
        remove: (at, chatId) =>
          asked(at, TO_READ, (server) => server['Chats.Remove']({ chatId })),
        restore: (at, chatId) =>
          asked(at, TO_READ, (server) => server['Chats.Restore']({ chatId })),
      },
      uploads: {
        open: (at, file) =>
          answerFrom(RcMap.get(uploads, at), at, TO_READ, (server) =>
            server['Uploads.Open'](file).pipe(
              Effect.map(({ arrived }) => arrived),
              Effect.catchTag('Refused', askRefused),
            ),
          ),
        part: (at, part) =>
          answerFrom(RcMap.get(uploads, at), at, TO_UPLOAD, (server) =>
            server['Uploads.Part'](part).pipe(
              Effect.map(({ arrived }) => arrived),
              Effect.catchTags({
                NotNext: ({ arrived }) =>
                  Effect.fail(new PartNotNext({ arrived })),
                Refused: askRefused,
              }),
            ),
          ),
        remove: (at, fileId) =>
          answerFrom(RcMap.get(uploads, at), at, TO_READ, (server) =>
            server['Uploads.Remove']({ fileId }).pipe(
              Effect.catchTag('Refused', askRefused),
            ),
          ),
      },
      cards: {
        page: (at, card) =>
          asked(at, TO_FINISH, (server) => server['Cards.Page'](card)),
        call: (at, card, args) =>
          asked(at, TO_FINISH, (server) =>
            server['Cards.Call']({ ...card, args }),
          ),
      },
      schedules: {
        watch: (at) => watch(at, (server) => server['Schedules.Watch']()),
        change: (at, scheduleId, change) =>
          asked(at, TO_READ, (server) =>
            server['Schedules.Change']({ scheduleId, change }),
          ),
        remove: (at, scheduleId) =>
          asked(at, TO_READ, (server) =>
            server['Schedules.Remove']({ scheduleId }),
          ),
        restore: (at, scheduleId) =>
          asked(at, TO_READ, (server) =>
            server['Schedules.Restore']({ scheduleId }),
          ),
      },
      memories: {
        watch: (at) => watch(at, (server) => server['Memories.Watch']()),
        forget: (at, memoryId) =>
          asked(at, TO_READ, (server) =>
            server['Memories.Forget']({ memoryId }),
          ),
        restore: (at, memoryId) =>
          asked(at, TO_READ, (server) =>
            server['Memories.Restore']({ memoryId }),
          ),
      },
      appData: {
        delete: (at, appId) =>
          ask(at, TO_FINISH, (server) =>
            server['AppData.Delete']({ appId }).pipe(
              Effect.catchTag('Refused', ({ why }) =>
                Effect.fail(new DataNotDeleted({ message: why })),
              ),
            ),
          ),
      },
      folders: {
        get: (at, path) =>
          ask(at, TO_READ, (server) =>
            server['Folders.Get']({ path }).pipe(
              Effect.catchTag('Refused', ({ why }) =>
                Effect.fail(new FolderUnreadable({ message: why })),
              ),
            ),
          ),
      },
      localApps: {
        create: (at, app) =>
          ask(at, TO_FINISH, (server) =>
            server['LocalApps.Create']({ app }).pipe(
              Effect.map(({ folder }) => folder),
              Effect.catchTag('Refused', askRefused),
            ),
          ),
        made: (at) =>
          ask(at, TO_READ, (server) =>
            server['LocalApps.Get']().pipe(
              Effect.map(({ made }) => made),
              Effect.catchTag('Refused', ({ why }) =>
                Effect.fail(unreachable(why)),
              ),
            ),
          ),
        reload: (at, appId) =>
          ask(at, TO_CHECK, (server) =>
            server['LocalApps.Reload']({ appId }).pipe(
              Effect.catchTag('Refused', notBuilding),
            ),
          ),
        stop: (at, appId) =>
          ask(at, TO_CHECK, (server) =>
            server['LocalApps.Stop']({ appId }).pipe(
              Effect.catchTag('Refused', notBuilding),
            ),
          ),
      },
      cloud: {
        check: (at) =>
          ask(at, TO_CHECK, (server) =>
            server['Cloud.Check']().pipe(
              Effect.catchTag('Refused', ({ why }) =>
                Effect.fail(unreachable(why)),
              ),
            ),
          ),
      },
    };
  }),
);
