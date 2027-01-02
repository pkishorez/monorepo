import {
  Duration,
  Effect,
  Exit,
  Fiber,
  Layer,
  Redacted,
  Ref,
  Schedule,
  Scope,
  Stream,
} from 'effect';
import { McpSchema } from 'effect/ai';
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpRouter,
} from 'effect/http';
import { expect, it } from 'vitest';
import type { NodeProgram } from '@kestack/cli-platform';
import {
  askTool,
  askTools,
  mcpRoute,
  offerTools,
} from '@kestack/connect-contracts/mcp';
import { OWN_TOOLS } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { When } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { McpAddress, OfferedTool } from '@kestack/connect-contracts/mcp';
import { netHttpServerLayer } from '@kestack/rpc-toolkit/rpc/fake';
import { AppKeys } from '../services/app-keys/contract/index.ts';
import { secretAppKeysLayer } from '../services/app-keys/real/index.ts';
import type {
  AgentRecord,
  ChatRecord,
} from '../services/assistant-data/contract/index.ts';
import {
  APP_SECRET,
  COMPUTER,
  COMPUTER_ID,
  CONNECT,
  connectOnFakeNet,
  followSetup,
  local,
  wanted,
} from './connect.ts';
import type { Started } from './connect.ts';

const MINI_ID = 'ada-mini';

const CHAT: ChatRecord = {
  chatId: 'errands',
  list: 'all',
  title: 'Errands',
  agentId: 'claude',
  settings: { model: null, effort: null, speed: null },
  without: [],
  startedAt: 1,
  saidAt: 1,
  removedAt: null,
  prompts: [],
  begun: null,
  session: null,
  problem: null,
};

const CLAUDE: AgentRecord = {
  agentId: 'claude',
  list: 'all',
  provider: 'claude',
  name: 'Claude',
  home: 'claude',
  addedAt: 1,
  removedAt: null,
};

const MILK = { id: 'milk', title: 'Milk', line: null, picture: null };

const PAGE = { uri: 'ui://todos/one.html', html: '<p>Todos</p>' };

const answering = (done: string[], where: string, prefix = '') =>
  (
    [
      ['list', { readOnlyHint: true }],
      ['add', { destructiveHint: false }],
      ['delete', { destructiveHint: true }],
      ['show', { readOnlyHint: true }],
    ] as const
  ).map(([name, annotations]): OfferedTool => ({
    tool: new McpSchema.Tool({
      name: `${prefix}${name}`,
      annotations,
      inputSchema: { type: 'object', properties: {} },
      ...(name === 'show' && { _meta: { ui: { resourceUri: PAGE.uri } } }),
    }),
    ...(name === 'show' && { page: Effect.succeed(PAGE.html) }),
    call: (args) =>
      Effect.sync(() => {
        const text = `${name} on ${where} ${JSON.stringify(args)}`;
        done.push(text);
        if (name === 'show')
          return new McpSchema.CallToolResult({
            content: [{ type: 'text', text }],
            structuredContent: { collection: 'Todos', cards: [MILK] },
          });
        return new McpSchema.CallToolResult({
          content: [{ type: 'text', text }],
        });
      }),
  }));

const appServer = (done: string[]) => (program: NodeProgram) =>
  Effect.gen(function* () {
    const { first } = yield* followSetup(
      program.env['CONNECT_URL'] ?? '',
      program.env['APP_PASS'] ?? '',
    );
    const { port, key } = yield* first;
    yield* serving(COMPUTER, port, key, answering(done, 'macbook'));
    return yield* Effect.never;
  });

const serving = (
  host: string,
  port: number | undefined,
  key: string,
  tools: ReadonlyArray<OfferedTool>,
) =>
  Layer.build(
    HttpRouter.serve(
      mcpRoute(offerTools(Effect.succeed(tools), Stream.empty), {
        name: 'test',
        version: '1',
        path: '/mcp',
        key,
      }),
      { disableListenLog: true, disableLogger: true },
    ).pipe(Layer.provide(netHttpServerLayer(host, port))),
  );

const here = (apps: ReadonlyArray<string>) => ({
  computerId: COMPUTER_ID,
  name: 'Ada-MacBook',
  apps,
  status: { _tag: 'Away' } as const,
});

const mini = (host: string | null, key = 'mini-key') => ({
  computerId: MINI_ID,
  name: 'Ada-Mini',
  apps: ['todos'],
  status:
    host === null
      ? ({ _tag: 'Away' } as const)
      : ({ _tag: 'Online', address: `http://${host}`, key } as const),
});

const textOf = ({ content, isError }: McpSchema.CallToolResult) => {
  const [first] = content;
  const text = first?.type === 'text' ? first.text : '';
  return isError === true ? `Failed: ${text}` : text;
};

interface Asked extends Started {
  readonly done: string[];
  readonly names: Effect.Effect<
    ReadonlyArray<string>,
    unknown,
    HttpClient.HttpClient
  >;
  readonly tools: Effect.Effect<
    ReadonlyArray<McpSchema.Tool>,
    unknown,
    HttpClient.HttpClient
  >;
  readonly ask: (
    tool: string,
    args?: Readonly<Record<string, unknown>>,
  ) => Effect.Effect<string, unknown, HttpClient.HttpClient>;
  readonly notices: Effect.Effect<
    Stream.Stream<string, unknown>,
    unknown,
    HttpClient.HttpClient
  >;
  readonly decide: (
    isYes: boolean,
    when?: When | null,
  ) => Effect.Effect<unknown, unknown>;
}

const NEWEST = '2026-07-28';

const noticesAt = ({ url, key }: McpAddress) =>
  HttpClientRequest.post(url).pipe(
    HttpClientRequest.setHeaders({
      authorization: `Bearer ${key}`,
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': NEWEST,
      'mcp-method': 'subscriptions/listen',
    }),
    HttpClientRequest.bodyJsonUnsafe({
      jsonrpc: '2.0',
      id: 1,
      method: 'subscriptions/listen',
      params: {
        notifications: { toolsListChanged: true },
        _meta: {
          'io.modelcontextprotocol/protocolVersion': NEWEST,
          'io.modelcontextprotocol/clientInfo': { name: 'test', version: '1' },
          'io.modelcontextprotocol/clientCapabilities': {},
        },
      },
    }),
    HttpClient.execute,
    Effect.map(({ stream }) =>
      stream.pipe(Stream.decodeText(), Stream.splitLines),
    ),
  );

const asAgent = (
  options: Omit<
    Parameters<typeof connectOnFakeNet>[0],
    'apps' | 'chats' | 'programs'
  >,
  test: (
    asked: Asked,
  ) => Effect.Effect<
    void,
    unknown,
    | Scope.Scope
    | HttpClient.HttpClient
    | Layer.Services<ReturnType<typeof netHttpServerLayer>>
  >,
) => {
  const done: string[] = [];
  return Effect.runPromise(
    connectOnFakeNet(
      {
        ...options,
        apps: [wanted('todos')],
        agents: [CLAUDE],
        chats: [CHAT],
        programs: {
          todos: appServer(done),
          pulse: appServer(done),
          habits: appServer(done),
          stuck: () => Effect.never,
        },
      },
      (started) =>
        Effect.gen(function* () {
          const key = yield* Effect.flatMap(AppKeys, (keys) =>
            keys.forChat(CHAT.chatId),
          ).pipe(Effect.provide(secretAppKeysLayer(Redacted.make(APP_SECRET))));
          const address = { url: `${CONNECT}/mcp/chats/errands`, key };
          const tools = askTools(address);
          const names = Effect.map(tools, (all) => all.map(({ name }) => name));
          yield* names.pipe(
            Effect.filterOrFail((now) => now.includes('todos_list')),
            Effect.retry(Schedule.spaced('10 millis')),
          );
          yield* started.pressAgents('HoldReplies');
          yield* started.ui['Chats.Send']({
            chatId: CHAT.chatId,
            promptId: 'first',
            text: 'Hello',
            files: [],
          });
          yield* test({
            ...started,
            done,
            tools,
            names,
            notices: noticesAt(address),
            ask: (name, args = {}) =>
              askTool(
                address,
                new McpSchema.Tool({ name, inputSchema: { type: 'object' } }),
                args,
              ).pipe(Effect.map(textOf)),
            decide: (isYes, when = null) =>
              started.ui['Chats.Watch']().pipe(
                Stream.map(([chat]) => chat?.asks[0]),
                Stream.filter((ask) => ask !== undefined),
                Stream.take(1),
                Stream.runForEach(({ askId }) =>
                  started.ui['Chats.Decide']({
                    chatId: CHAT.chatId,
                    askId,
                    isYes,
                    when,
                  }),
                ),
              ),
          });
        }).pipe(
          Effect.timeout('20 seconds'),
          Effect.provide(FetchHttpClient.layer),
        ),
    ),
  );
};

const required = (tools: ReadonlyArray<McpSchema.Tool>, name: string) =>
  tools.find((tool) => tool.name === name)?.inputSchema['required'] ?? [];

it('gives a chat the Apps of its own Computer, and its key opens no other chat', () =>
  asAgent({ computers: [here(['todos'])] }, ({ ask, names, tools }) =>
    Effect.gen(function* () {
      expect([...(yield* names)].toSorted()).toEqual(
        [
          ...OWN_TOOLS,
          'todos_add',
          'todos_delete',
          'todos_list',
          'todos_show',
        ].toSorted(),
      );
      expect(required(yield* tools, 'todos_list')).toEqual([]);
      expect(yield* ask('todos_add', { title: 'Milk' })).toBe(
        'add on macbook {"title":"Milk"}',
      );
      const key = yield* Effect.flatMap(AppKeys, (keys) =>
        keys.forChat('errands'),
      ).pipe(Effect.provide(secretAppKeysLayer(Redacted.make(APP_SECRET))));
      const other = yield* Effect.exit(
        askTools({ url: `${CONNECT}/mcp/chats/other`, key }),
      );
      expect(other._tag).toBe('Failure');
    }),
  ));

const PULSE = {
  id: 'pulse',
  name: 'Pulse',
  icon: 'activity',
  description: 'How each day went',
};

const HABITS = '/Users/ada/local-apps/habits';

const addsAsTheUi = ({ ui, wanted: apps, decide }: Asked) =>
  ui['Chats.Watch']().pipe(
    Stream.map(([chat]) => chat?.asks[0]),
    Stream.filter((ask) => ask?._tag === 'AddApp'),
    Stream.take(1),
    Stream.runForEach((ask) =>
      Effect.gen(function* () {
        const { folder } = ask.isNew
          ? yield* ui['LocalApps.Create']({ app: ask.app })
          : ask;
        yield* Ref.update(apps, (now) => [...now, local(ask.app.id, folder)]);
        yield* ui['Cloud.Check']();
        yield* decide(true);
      }),
    ),
  );

const localAppsNow = ({ ask }: Asked) =>
  Effect.map(ask('local_apps'), (text) => JSON.parse(text).localApps);

it('makes a new App only after a yes, and says when it runs', () =>
  asAgent({ computers: [here(['todos'])] }, (asked) =>
    Effect.gen(function* () {
      const { ask, decide } = asked;
      const [no] = yield* Effect.all(
        [ask('add_app', { new: { ...PULSE, id: 'other' } }), decide(false)],
        { concurrency: 2 },
      );
      expect(no).toContain('Failed: The User said no');
      expect(yield* localAppsNow(asked)).toEqual([]);
      const [made] = yield* Effect.all(
        [ask('add_app', { new: PULSE }), addsAsTheUi(asked)],
        { concurrency: 2 },
      );
      const running = {
        folder: expect.stringMatching(/\/sources\/pulse$/),
        app: 'pulse',
        state: 'Running',
        problem: null,
      };
      expect(JSON.parse(made)).toEqual(running);
      expect(yield* localAppsNow(asked)).toEqual([running]);
      expect(yield* ask('add_app', { new: PULSE })).toContain(
        'There is already something in',
      );
    }),
  ));

it('says why a Local App no longer builds, and runs it again once it does', () =>
  asAgent({ computers: [here(['todos'])] }, (asked) =>
    Effect.gen(function* () {
      const { ask, pressFolders } = asked;
      const reload = ask('reload_app', { folder: HABITS });
      expect(yield* reload).toContain('Add it first');
      yield* Effect.all(
        [ask('add_app', { folder: HABITS }), addsAsTheUi(asked)],
        { concurrency: 2 },
      );
      yield* pressFolders('BreakBuilds');
      expect(JSON.parse(yield* reload)).toMatchObject({
        state: 'Build failed',
        problem: expect.stringContaining('src/app-ui.tsx:12'),
      });
      yield* pressFolders('FixBuilds');
      expect(JSON.parse(yield* reload)).toMatchObject({ state: 'Running' });
    }),
  ));

it('asks about no folder that holds no App', () =>
  asAgent({ computers: [here(['todos'])] }, ({ ask }) =>
    Effect.gen(function* () {
      expect(yield* ask('add_app', {})).toContain('either new or folder');
      const add = (name: string) =>
        ask('add_app', { folder: `/Users/ada/local-apps/${name}` });
      expect(yield* add('drafts')).toContain('There is no Connect App in');
      expect(yield* add('recipes')).toContain('Run pnpm install in it first');
    }),
  ));

it('offers and calls no App that is off in its chat, and every other, one added later too', () =>
  asAgent(
    { computers: [here(['todos']), mini('10.0.0.9')] },
    ({ ask, done, names, ui, wanted: apps }) =>
      Effect.gen(function* () {
        yield* serving(
          '10.0.0.9',
          undefined,
          'mini-key',
          answering(done, 'mini', 'todos_'),
        );
        const use = (without: ReadonlyArray<string>) =>
          ui['Chats.UseApps']({ chatId: CHAT.chatId, without });
        yield* use(['todos']);
        expect([...(yield* names)].toSorted()).toEqual(
          [...OWN_TOOLS].toSorted(),
        );
        for (const onComputer of ['Ada-MacBook', 'Ada-Mini'])
          expect(yield* ask('todos_add', { onComputer })).toContain(
            'Failed: The User switched todos off for this chat',
          );
        expect(done).toEqual([]);

        yield* Ref.update(apps, (now) => [...now, wanted('pulse')]);
        yield* ui['Cloud.Check']();
        const later = yield* names.pipe(
          Effect.filterOrFail((now) => now.includes('pulse_list')),
          Effect.retry(Schedule.spaced('10 millis')),
        );
        expect(later.filter((name) => name.startsWith('todos_'))).toEqual([]);
        expect(yield* ask('pulse_add')).toBe('add on macbook {}');

        yield* use([]);
        expect(yield* names).toContain('todos_add');
        expect(yield* ask('todos_add', { onComputer: 'Ada-Mini' })).toBe(
          'add on mini {}',
        );
      }),
  ));

it('tells a connected agent when an App is switched off in its chat, and on again', () =>
  asAgent({ computers: [here(['todos'])] }, ({ notices, ui }) =>
    Effect.gen(function* () {
      const told = yield* Ref.make(0);
      yield* (yield* notices).pipe(
        Stream.filter((line) => line.includes('tools/list_changed')),
        Stream.runForEach(() => Ref.update(told, (times) => times + 1)),
        Effect.forkScoped,
      );
      yield* Effect.sleep('200 millis');
      for (const without of [['todos'], []]) {
        const before = yield* Ref.get(told);
        yield* ui['Chats.UseApps']({ chatId: CHAT.chatId, without });
        yield* Ref.get(told).pipe(
          Effect.filterOrFail((times) => times > before),
          Effect.retry(Schedule.spaced('10 millis')),
          Effect.timeout('3 seconds'),
        );
      }
    }),
  ));

it('asks before it deletes, and deletes only after a yes', () =>
  asAgent({ computers: [here(['todos'])] }, ({ ask, decide, done, tools }) =>
    Effect.gen(function* () {
      expect(required(yield* tools, 'todos_delete')).toEqual(['askFirst']);
      expect(yield* ask('todos_delete')).toContain('Say askFirst');
      const remove = (askFirst: string) => ask('todos_delete', { askFirst });
      const [no] = yield* Effect.all([remove('Delete Milk?'), decide(false)], {
        concurrency: 2,
      });
      expect(no).toContain('Failed: The User said no');
      expect(done).toEqual([]);
      const [one, two] = yield* Effect.all(
        [remove('Delete both?'), remove('Delete both?'), decide(true)],
        { concurrency: 3 },
      );
      expect(done).toEqual(['delete on macbook {}', 'delete on macbook {}']);
      expect([one, two]).toEqual([
        'delete on macbook {}',
        'delete on macbook {}',
      ]);
    }),
  ));

it('reaches the Apps of another Computer, once it is said which', () =>
  asAgent(
    { computers: [here(['todos']), mini('10.0.0.9')] },
    ({ ask, tools }) =>
      Effect.gen(function* () {
        const done: string[] = [];
        yield* serving(
          '10.0.0.9',
          undefined,
          'mini-key',
          answering(done, 'mini', 'todos_'),
        );
        expect(required(yield* tools, 'todos_list')).toEqual(['onComputer']);
        expect(yield* ask('todos_list')).toBe(
          'Failed: Say onComputer: one of Ada-MacBook, Ada-Mini.',
        );
        expect(yield* ask('todos_list', { onComputer: 'Ada-Mini' })).toBe(
          'list on mini {}',
        );
        expect(yield* ask('todos_list', { onComputer: 'Ada-MacBook' })).toBe(
          'list on macbook {}',
        );
      }),
  ));

it('says which App and Computer cards are from', () =>
  asAgent({ computers: [here(['todos'])] }, ({ ask }) =>
    Effect.gen(function* () {
      expect(JSON.parse(yield* ask('todos_show'))).toEqual({
        app: 'todos',
        collection: 'Todos',
        cards: [MILK],
        computerId: COMPUTER_ID,
      });
    }),
  ));

it('gives the Connect UI the page of a card, and passes on what the card asks its own App', () =>
  asAgent({ computers: [here(['todos'])] }, ({ done, ui }) =>
    Effect.gen(function* () {
      const show = { appId: 'todos', tool: 'todos_show' };
      expect(yield* ui['Cards.Page'](show)).toEqual({ html: PAGE.html });
      const add = { appId: 'todos', tool: 'todos_add' };
      expect(yield* ui['Cards.Page'](add)).toEqual({ html: null });
      const added = yield* ui['Cards.Call']({ ...add, args: { title: 'Tea' } });
      expect(textOf(added)).toBe('add on macbook {"title":"Tea"}');
      const other = yield* Effect.flip(
        ui['Cards.Call']({ appId: 'library', tool: 'todos_add', args: {} }),
      );
      expect(other).toMatchObject({ why: 'library is not running now' });
      expect(done).toHaveLength(1);
    }),
  ));

it('says that a Computer is away, and still offers it', () =>
  asAgent({ computers: [here(['todos']), mini(null)] }, ({ ask, tools }) =>
    Effect.gen(function* () {
      expect(required(yield* tools, 'todos_list')).toEqual(['onComputer']);
      expect(yield* ask('todos_add', { onComputer: 'Ada-Mini' })).toContain(
        'Ada-Mini is away, so nothing was read or changed there',
      );
    }),
  ));

it('checks in for the new address of a Computer that moved, and does a change there once', () =>
  asAgent(
    { computers: [here(['todos']), mini('10.0.0.8', 'old-key')] },
    ({ ask, computers }) =>
      Effect.gen(function* () {
        const done: string[] = [];
        yield* serving(
          '10.0.0.9',
          undefined,
          'mini-key',
          answering(done, 'mini', 'todos_'),
        );
        yield* Ref.set(computers, [here(['todos']), mini('10.0.0.9')]);
        expect(yield* ask('todos_add', { onComputer: 'Ada-Mini' })).toBe(
          'add on mini {}',
        );
        expect(done).toHaveLength(1);
      }),
  ));

it('never does a change again when its Computer broke off halfway', () =>
  asAgent({ computers: [here(['todos']), mini('10.0.0.9')] }, ({ ask }) =>
    Effect.gen(function* () {
      let calls = 0;
      const breaking = answering([], 'mini', 'todos_').map((offered) => ({
        ...offered,
        call: () =>
          Effect.sync(() => {
            calls += 1;
          }).pipe(Effect.andThen(Effect.die('The line broke'))),
      }));
      yield* serving('10.0.0.9', undefined, 'mini-key', breaking);
      expect(yield* ask('todos_add', { onComputer: 'Ada-Mini' })).toContain(
        'before it said whether this was done',
      );
      expect(yield* ask('todos_list', { onComputer: 'Ada-Mini' })).toContain(
        'Ask it once more',
      );
      expect(calls).toBe(2);
    }),
  ));

it('offers and calls an App here as before when another Computer has it and it is down there', () =>
  asAgent(
    { computers: [here(['todos']), mini('10.0.0.9')] },
    ({ ask, tools }) =>
      Effect.gen(function* () {
        yield* serving('10.0.0.9', undefined, 'mini-key', []);
        expect(required(yield* tools, 'todos_list')).toEqual(['onComputer']);
        expect(yield* ask('todos_list', { onComputer: 'Ada-MacBook' })).toBe(
          'list on macbook {}',
        );
        expect(yield* ask('todos_list', { onComputer: 'Ada-Mini' })).toBe(
          'Failed: todos is not running on Ada-Mini now.',
        );
      }),
  ));

it('takes its question back when the agent stops waiting', () =>
  asAgent({ computers: [here(['todos'])] }, ({ ask, done, ui }) =>
    Effect.gen(function* () {
      const askSeen = (isOpen: boolean) =>
        ui['Chats.Watch']().pipe(
          Stream.filter(([chat]) => (chat?.asks.length ?? 0) > 0 === isOpen),
          Stream.runHead,
        );
      const call = yield* Effect.forkChild(
        ask('todos_delete', { askFirst: 'Delete Milk?' }),
      );
      yield* askSeen(true);
      yield* Fiber.interrupt(call);
      yield* askSeen(false);
      expect(done).toEqual([]);
    }),
  ));

it('waits for no App but the one it calls', () =>
  asAgent(
    { computers: [here(['todos'])] },
    ({ ask, appsSeen, ui, wanted: apps }) =>
      Effect.gen(function* () {
        yield* Ref.set(apps, [wanted('todos'), wanted('stuck')]);
        yield* ui['Cloud.Check']();
        yield* appsSeen(({ apps }) => apps.some(({ id }) => id === 'stuck'));
        const [took] = yield* Effect.timed(ask('todos_list'));
        expect(Duration.toMillis(took)).toBeLessThan(2_000);
      }),
  ));

it('deletes at the address a Computer has once the User said yes', () =>
  asAgent(
    { computers: [here(['todos']), mini('10.0.0.8')] },
    ({ ask, computers, decide }) =>
      Effect.gen(function* () {
        const old: string[] = [];
        const done: string[] = [];
        const before = yield* Scope.make();
        yield* serving(
          '10.0.0.8',
          undefined,
          'mini-key',
          answering(old, 'mini', 'todos_'),
        ).pipe(Scope.provide(before));
        const deleted = yield* Effect.forkChild(
          ask('todos_delete', {
            askFirst: 'Delete Milk?',
            onComputer: 'Ada-Mini',
          }),
        );
        yield* ask('todos_list', { onComputer: 'Ada-Mini' });
        yield* Effect.sleep('200 millis');
        yield* Scope.close(before, Exit.void);
        yield* serving(
          '10.0.0.9',
          undefined,
          'mini-key',
          answering(done, 'mini', 'todos_'),
        );
        yield* Ref.set(computers, [here(['todos']), mini('10.0.0.9')]);
        yield* decide(true);
        expect(yield* Fiber.join(deleted)).toBe('delete on mini {}');
        expect(done).toEqual(['delete on mini {}']);
      }),
  ));
