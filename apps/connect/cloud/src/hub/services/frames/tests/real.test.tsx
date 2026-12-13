import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Effect, Fiber, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  FRAME_CONNECT,
  FRAME_FAILED,
  HostRpc,
  HostRefused,
  noPhone,
} from '@kestack/connect-protocol/frame';
import { client as portClient } from '@kestack/rpc-toolkit/rpc/message-port';
import type { ChatEvent } from '@kestack/connect-protocol/agent';
import { Agents, Away } from '../../agents/contract/index.ts';
import { Cloud, type Computer } from '../../cloud/contract/index.ts';
import { Framed } from '../../../actor-device/children/actor-account/children/actor-plugin-tab/view/framed.tsx';
import { PageRefused, Pages } from '../../pages/contract/index.ts';
import { Phone } from '../../phone/contract/index.ts';
import { Frames } from '../contract/index.ts';
import { framesLayer } from '../real/index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const ORIGIN = 'https://todos-plugin.kishore.test';

const AT = { plugin: 'todos', account: 'ada' };

let resized: () => void = () => {};

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      targets: Array<Element> = [];
      constructor(told: (entries: ReadonlyArray<object>) => void) {
        resized = () => told(this.targets.map((target) => ({ target })));
      }
      observe(target: Element) {
        this.targets.push(target);
      }
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('CSS', { escape: (text: string) => text });
});

afterEach(() => vi.unstubAllGlobals());

const draw = (url = `${ORIGIN}/`) => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <Framed
        url={url}
        title="Todos"
        at={AT}
        ready={false}
        onLoad={() => {}}
      />,
    ),
  );
  const frame = host.querySelector('iframe')!;
  Object.defineProperty(frame, 'contentWindow', {
    value: Object.create(window) as Window,
  });
  const say = (
    data: unknown,
    origin = ORIGIN,
    ports: ReadonlyArray<MessagePort> = [],
  ) =>
    window.dispatchEvent(
      Object.assign(new Event('message'), {
        data,
        origin,
        source: frame.contentWindow,
        ports,
      }),
    );
  const sized = (bottom: number) => {
    frame.getBoundingClientRect = () =>
      ({ top: 0, left: 0, right: bottom === 0 ? 0 : 393, bottom }) as DOMRect;
  };
  return {
    say,
    sized,
    done: () => {
      act(() => root.unmount());
      host.remove();
    },
  };
};

const quietPhone = Layer.succeed(
  Phone,
  Phone.of({
    offers: Effect.succeed(noPhone),
    state: () => Stream.make({ offers: noPhone, downloads: [] }),
    feel: () => Effect.void,
    notify: () => Effect.void,
    download: () => Effect.fail(new HostRefused({ why: 'no phone' })),
    readDownload: () => Effect.fail(new HostRefused({ why: 'no phone' })),
    removeDownload: () => Effect.void,
    shared: Stream.make([]),
    taken: () => Effect.void,
    keepAccounts: () => Effect.void,
    keepComputers: () => Effect.void,
    tapped: Stream.empty,
    shown: Effect.void,
  }),
);

const pagesOf = (local: boolean) =>
  Layer.succeed(
    Pages,
    Pages.of({
      url: () => Effect.succeed(null),
      back: Effect.succeed(null),
      open: () => Effect.void,
      local: Effect.succeed(local),
      page: (plugin) => ({ stage: null, plugin, zone: 'kishore.test' }),
      kept: () => Effect.succeed(null),
      install: () => Effect.fail(new PageRefused({ why: 'unused' })),
      served: () => Effect.fail(new PageRefused({ why: 'unused' })),
      relay: (at, asked) =>
        Stream.make(
          {
            _tag: 'Head' as const,
            status: 200,
            headers: { 'x-plugin': at.plugin },
          },
          {
            _tag: 'Bytes' as const,
            bytes: Uint8Array.from(new TextEncoder().encode(asked.path)),
          },
        ),
    }),
  );

const LOCAL = 'kestack-page://todos/';

const computerOf = (id: string, online: boolean): Computer => ({
  id,
  name: id,
  reported: id,
  kind: 'mac',
  online,
  lastSeen: 1,
  outdated: false,
  plugins: [],
});

const MODEL = { provider: 'claude', model: 'claude-sonnet-4-5' } as const;

const cloudOf = (computers: ReadonlyArray<Computer>) =>
  Layer.succeed(
    Cloud,
    Cloud.of({
      listing: () => Stream.make({ _tag: 'Listed', computers, plugins: [] }),
      awaitComputer: () => Effect.never,
      change: () => Effect.void,
      releases: () => Stream.empty,
    }),
  );

const asked: Array<unknown> = [];

const unused = () => Effect.die('unused');

const STARTED: ReadonlyArray<ChatEvent> = [
  {
    _tag: 'Started',
    chat: 'c1',
    computer: 'mac',
    target: 'mini',
    model: MODEL,
    at: 1,
  },
  { _tag: 'Text', block: 'b', channel: 'text', offset: 0, text: 'Hi', at: 2 },
  { _tag: 'Ended', outcome: 'completed', at: 3 },
];

const agentsStub = Layer.succeed(
  Agents,
  Agents.of({
    providers: unused,
    setAgent: unused,
    models: ({ computer }) =>
      computer === 'old'
        ? Effect.fail(new Away({ why: 'old', tooOld: true }))
        : Effect.succeed([MODEL]),
    setModels: unused,
    keys: unused,
    setKey: unused,
    removeKey: unused,
    chats: ({ computer }, plugin) =>
      Effect.succeed(
        [1, 2].map((at) => ({
          id: `${computer}-${at}`,
          plugin,
          computer,
          target: 'mini',
          model: MODEL,
          title: null,
          status: 'done' as const,
          startedAt: at,
          updatedAt: computer === 'mac' ? at * 10 : at,
          tokens: { input: 0, output: 0 },
        })),
      ),
    start: (at, start) => {
      asked.push({ start: at.computer, ...start });
      return Stream.fromIterable(STARTED);
    },
    send: (at, send) => {
      asked.push({ send: at.computer, ...send });
      return Stream.fromIterable(STARTED.slice(1));
    },
    open: () => Stream.fromIterable(STARTED),
    respond: (at, respond) =>
      Effect.sync(() => {
        asked.push({ respond: at.computer, ...respond });
      }),
    cancel: () => Effect.void,
    notes: ({ computer }, plugin) =>
      Effect.succeed({ skill: `${plugin} on ${computer}`, learnings: '' }),
    attention: () => Stream.empty,
  }),
);

const COMPUTERS = [
  computerOf('mac', true),
  computerOf('mini', true),
  computerOf('old', true),
  computerOf('away', false),
];

const testLayer = framesLayer.pipe(
  Layer.provide(
    Layer.mergeAll(quietPhone, pagesOf(false), agentsStub, cloudOf(COMPUTERS)),
  ),
);

it('connects a MessagePort from the app’s own frame and runs HostRpc over it', async () => {
  const page = draw();
  page.sized(700);
  const channel = new MessageChannel();
  const result = await Effect.scoped(
    Effect.gen(function* () {
      const frames = yield* Frames;
      const listening = yield* Effect.forkChild(
        frames.events(AT).pipe(Stream.take(3), Stream.runCollect),
      );
      yield* Effect.sleep('10 millis');
      page.say({ _tag: FRAME_FAILED, why: 'a stranger' }, 'https://evil.test');
      page.say({ _tag: 'NotAMessage' });
      page.say({ _tag: FRAME_CONNECT }, ORIGIN, [channel.port2]);
      const clientContext = yield* Layer.build(
        portClient(HostRpc, channel.port1),
      );
      const rpc = yield* RpcClient.make(HostRpc).pipe(
        Effect.provideContext(clientContext),
      );
      const firstState = yield* rpc
        .Watch()
        .pipe(Stream.take(1), Stream.runCollect);
      yield* rpc.Ready();
      yield* rpc.SetFills({ fills: true });
      const events = yield* Fiber.join(listening);
      return { events: [...events], firstState: [...firstState] };
    }),
  ).pipe(Effect.provide(testLayer), Effect.runPromise);

  expect(result.events).toEqual([
    { _tag: 'Connected' },
    { _tag: 'Ready' },
    { _tag: 'Fills', fills: true },
  ]);
  expect(result.firstState).toEqual([
    {
      insets: { top: 0, right: 0, bottom: 0, left: 0 },
      screen: { top: 0, right: 0, bottom: 0, left: 0 },
      offers: { feel: false, notify: false, download: false, links: false },
      downloads: [],
      links: [],
      account: 'ada',
    },
  ]);
  channel.port1.close();
  channel.port2.close();
  page.done();
});

it('hears boot failure from the app’s frame and ignores strangers', async () => {
  const page = draw();
  const events = await Effect.scoped(
    Effect.gen(function* () {
      const frames = yield* Frames;
      const listening = yield* Effect.forkChild(
        frames.events(AT).pipe(Stream.take(1), Stream.runCollect),
      );
      yield* Effect.sleep('10 millis');
      page.say({ _tag: FRAME_FAILED, why: 'stranger' }, 'https://evil.test');
      page.say({ _tag: FRAME_FAILED, why: 'no bundle' });
      return yield* Fiber.join(listening);
    }),
  ).pipe(Effect.provide(testLayer), Effect.runPromise);
  expect([...events]).toEqual([{ _tag: 'Failed', why: 'no bundle' }]);
  expect(typeof resized).toBe('function');
  page.done();
});

const INSTALLED = {
  version: '1',
  installedAt: 1,
  newer: null,
  busy: null,
  failed: null,
};

const LINK = { id: 'shared-1', url: 'https://example.test/a', at: 1 };

it('relays a Local page’s calls to its door, shows what the page Actor keeps, and passes on what the page asks', async () => {
  const page = draw(`${LOCAL}?connect-version=1`);
  page.sized(700);
  const channel = new MessageChannel();
  const result = await Effect.scoped(
    Effect.gen(function* () {
      const frames = yield* Frames;
      yield* Effect.forkChild(
        frames.showInstalled(
          AT,
          Stream.concat(Stream.make(INSTALLED), Stream.never),
        ),
      );
      yield* Effect.forkChild(
        frames.showLinks(AT, Stream.concat(Stream.make([LINK]), Stream.never)),
      );
      const listening = yield* Effect.forkChild(
        frames.events(AT).pipe(Stream.take(4), Stream.runCollect),
      );
      yield* Effect.sleep('10 millis');
      page.say({ _tag: FRAME_CONNECT }, 'kestack-page://todos', [
        channel.port2,
      ]);
      const clientContext = yield* Layer.build(
        portClient(HostRpc, channel.port1),
      );
      const rpc = yield* RpcClient.make(HostRpc).pipe(
        Effect.provideContext(clientContext),
      );
      const [state] = yield* rpc
        .Watch()
        .pipe(Stream.take(1), Stream.runCollect);
      const parts = yield* rpc
        .Fetch({ method: 'GET', path: '/connect/computers', headers: {} })
        .pipe(Stream.runCollect);
      const stranger = yield* rpc
        .TakeLink({ id: 'not-given' })
        .pipe(Effect.flip);
      yield* rpc.CheckForUpdate();
      yield* rpc.UpdateNow();
      yield* rpc.TakeLink({ id: LINK.id });
      const events = yield* Fiber.join(listening);
      return { state, parts: [...parts], stranger, events: [...events] };
    }),
  ).pipe(
    Effect.provide(
      framesLayer.pipe(
        Layer.provide(
          Layer.mergeAll(
            quietPhone,
            pagesOf(true),
            agentsStub,
            cloudOf(COMPUTERS),
          ),
        ),
      ),
    ),
    Effect.runPromise,
  );
  expect(result.state).toMatchObject({
    page: { stage: null, plugin: 'todos', zone: 'kishore.test' },
    calls: 'relay',
    installed: INSTALLED,
    links: [LINK],
  });
  expect(result.parts).toEqual([
    { _tag: 'Head', status: 200, headers: { 'x-plugin': 'todos' } },
    {
      _tag: 'Bytes',
      bytes: Uint8Array.from(new TextEncoder().encode('/connect/computers')),
    },
  ]);
  expect(result.stranger).toBeInstanceOf(HostRefused);
  expect(result.events).toEqual([
    { _tag: 'Connected' },
    { _tag: 'CheckAsked' },
    { _tag: 'UpdateAsked' },
    { _tag: 'LinkTaken', id: LINK.id },
  ]);
  channel.port1.close();
  channel.port2.close();
  page.done();
});

it('answers a page’s Agent calls for its own Plugin only, streaming each Chat', async () => {
  const page = draw();
  page.sized(700);
  const channel = new MessageChannel();
  asked.length = 0;
  const result = await Effect.scoped(
    Effect.gen(function* () {
      yield* Frames;
      yield* Effect.sleep('10 millis');
      page.say({ _tag: FRAME_CONNECT }, ORIGIN, [channel.port2]);
      const clientContext = yield* Layer.build(
        portClient(HostRpc, channel.port1),
      );
      const rpc = yield* RpcClient.make(HostRpc).pipe(
        Effect.provideContext(clientContext),
      );
      const choices = yield* rpc.AgentChoices();
      const chats = yield* rpc.AgentChats();
      const started = yield* rpc
        .AgentStart({
          computer: 'mac',
          target: 'mini',
          model: MODEL,
          text: 'Tidy',
        })
        .pipe(Stream.runCollect);
      const sent = yield* rpc
        .AgentSend({ computer: 'mac', chat: 'mac-1', text: 'More' })
        .pipe(Stream.runCollect);
      yield* rpc.AgentRespond({
        computer: 'mac',
        chat: 'mac-1',
        approval: 'a1',
        approve: true,
      });
      const foreign = yield* rpc
        .AgentStart({
          computer: 'mac',
          target: 'stranger',
          model: MODEL,
          text: 'x',
        })
        .pipe(Stream.runCollect, Effect.flip);
      const notes = yield* rpc.AgentNotes({ computer: 'mini' });
      return {
        choices,
        chats,
        started: [...started],
        sent: [...sent],
        foreign,
        notes,
      };
    }),
  ).pipe(Effect.provide(testLayer), Effect.runPromise);

  expect(result.choices).toEqual([
    { id: 'mac', name: 'mac', online: true, tooOld: false, models: [MODEL] },
    { id: 'mini', name: 'mini', online: true, tooOld: false, models: [MODEL] },
    { id: 'old', name: 'old', online: true, tooOld: true, models: [] },
    { id: 'away', name: 'away', online: false, tooOld: false, models: [] },
  ]);
  expect(result.chats.map(({ id }) => id)).toEqual(['mac-2', 'mac-1']);
  expect(result.started).toEqual(STARTED);
  expect(result.sent).toEqual(STARTED.slice(1));
  expect(asked).toEqual([
    {
      start: 'mac',
      plugin: 'todos',
      target: 'mini',
      model: MODEL,
      text: 'Tidy',
      skill: 'todos on mini',
    },
    {
      send: 'mac',
      plugin: 'todos',
      chat: 'mac-1',
      target: 'mini',
      text: 'More',
    },
    {
      respond: 'mac',
      plugin: 'todos',
      chat: 'mac-1',
      target: 'mini',
      approval: 'a1',
      approve: true,
    },
  ]);
  expect(result.foreign).toBeInstanceOf(HostRefused);
  expect(result.notes).toEqual({ skill: 'todos on mini', learnings: '' });
  channel.port1.close();
  channel.port2.close();
  page.done();
});
