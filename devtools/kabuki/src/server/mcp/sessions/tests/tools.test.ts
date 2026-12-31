import { createServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import type { Scope } from 'effect';
import { Context, Effect, Layer, Schema, SubscriptionRef } from 'effect';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { McpProtocol, McpServer } from 'effect/ai';
import { HttpRouter } from 'effect/http';
import { NodeHttpServer } from '@effect/platform-node';
import { Actor, Command } from '@kestack/kabuki';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { connect } from '../../../../app.tsx';
import { kabukiRoutes, kabukiSessionsLayer } from '../../../../devtools.ts';
import {
  running,
  started,
} from '../../../../services/kabuki-session/tests/diary.ts';
import {
  BROKEN,
  Lamp,
  Room,
  lampWorld,
  roomWorld,
} from '../../../../services/kabuki-session/tests/lamp.ts';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const freePort = () =>
  new Promise<number>((resolve) => {
    const server = createNetServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });

const devtools = (port: number) =>
  Layer.build(
    HttpRouter.serve(
      kabukiRoutes({ origins: [] }).pipe(
        Layer.provide(kabukiSessionsLayer),
        Layer.provideMerge(
          McpServer.layerHttp({
            name: 'devtools',
            version: '0.0.0',
            path: '/mcp',
            protocols: [McpProtocol.v2025_06_18],
          }),
        ),
      ),
      { disableLogger: true, disableListenLog: true },
    ).pipe(
      Layer.provide(
        NodeHttpServer.layer(createServer, {
          host: '127.0.0.1',
          port,
          disablePreemptiveShutdown: true,
        }),
      ),
    ),
  );

interface ToolResult {
  readonly isError: boolean;
  readonly structuredContent: any;
  readonly content: ReadonlyArray<{ readonly text: string }>;
}

const mcp = (port: number) =>
  Effect.promise(async () => {
    const url = `http://127.0.0.1:${port}/mcp`;
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2025-06-18',
    };
    const opened = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 0,
        method: 'initialize',
        params: {
          protocolVersion: '2025-06-18',
          capabilities: {},
          clientInfo: { name: 'test', version: '0.0.0' },
        },
      }),
    });
    await opened.text();
    headers['mcp-session-id'] = opened.headers.get('mcp-session-id') ?? '';
    await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'notifications/initialized',
      }),
    }).then((response) => response.text());
    let id = 1;
    const rpc = (method: string, params: object) =>
      Effect.promise(async (): Promise<ToolResult> => {
        const answered = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify({ jsonrpc: '2.0', id: id++, method, params }),
        });
        const text = await answered.text();
        const json = text.startsWith('{')
          ? text
          : text
              .split('\n')
              .filter((line) => line.startsWith('data:'))
              .map((line) => line.slice(5))
              .at(-1)!;
        const parsed = JSON.parse(json);
        return (
          parsed.result ?? {
            isError: true,
            structuredContent: null,
            content: [{ text: JSON.stringify(parsed.error) }],
          }
        );
      });
    return {
      call: (name: string, args: object = {}) =>
        rpc('tools/call', { name, arguments: args }),
      list: () =>
        Effect.map(
          rpc('tools/list', {}),
          (result) =>
            (result as unknown as { tools: Array<{ name: string }> }).tools,
        ),
    };
  });

class Lights extends Context.Service<
  Lights,
  { readonly on: Effect.Effect<boolean> }
>()('Test/service/Lights') {}

const Lit = Schema.Struct({ on: Schema.Boolean });

const lights = Fake.make({
  name: 'lights',
  state: Lit,
  initial: { on: false },
  controls: {
    Switched: Fake.control(
      Lit,
      Schema.Struct({ on: Schema.Boolean }).annotate({
        description: 'The lights go on or off',
      }),
      ({ on }, state) => SubscriptionRef.set(state, { on }),
    ),
  },
  layer: (state) =>
    Layer.succeed(Lights)({
      on: Effect.map(SubscriptionRef.get(state), ({ on }) => on),
    }),
});

const until = <A>(
  read: Effect.Effect<A>,
  test: (a: A) => boolean,
): Effect.Effect<A> =>
  Effect.flatMap(read, (a) =>
    test(a)
      ? Effect.succeed(a)
      : Effect.flatMap(Effect.sleep('20 millis'), () => until(read, test)),
  );

const fetchOne = Command.make('fetch', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    Effect.as(Effect.sleep('300 millis'), { _tag: 'Fetched' as const, id }),
});

const explode = Command.make('explode', {
  run: () => Effect.die(new Error('exploded')),
});

const Fetcher = Actor.define('Fetcher', {
  model: { fetched: Schema.Array(Schema.String) },
  message: {
    Fetch: Schema.Struct({ id: Schema.String }).annotate({
      description: 'Fetch one by id',
    }),
    Fetched: { id: Schema.String },
    Explode: Schema.Struct({}).annotate({ description: 'Fail on purpose' }),
  },
}).build({
  init: () => ({ model: { fetched: [] } }),
  on: {
    Fetch: ({ id }) => ({ command: fetchOne({ id }) }),
    Fetched: ({ id }, { model }) => ({
      model: { fetched: [...model.fetched, id] },
    }),
    Explode: () => ({ command: explode() }),
  },
});

const textOf = (result: ToolResult) =>
  result.content.map(({ text }) => text).join('\n');

const linked = (
  port: number,
  name: string,
  app: AppRuntime,
  world?: FakeWorld,
) =>
  Effect.gen(function* () {
    const stop = connect({
      url: `ws://127.0.0.1:${port}`,
      name,
      environment: 'kishores-mbp',
      ...(world === undefined ? {} : { world }),
    })(app);
    yield* Effect.addFinalizer(() => Effect.sync(stop));
    return stop;
  });

describe('the Kabuki tools over MCP', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it(
    'read and move a live Kabuki Session by its name, and run its Fakes’ Controls',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const { call, list } = yield* mcp(port);
          const tools = yield* list();
          expect(tools.map(({ name }) => name).sort()).toEqual([
            'js_eval',
            'kabuki_control',
            'kabuki_fakes',
            'kabuki_flows',
            'kabuki_instance',
            'kabuki_look',
            'kabuki_move',
            'kabuki_moves',
            'kabuki_play',
            'kabuki_play_flow',
            'kabuki_scenes',
            'kabuki_send',
            'kabuki_sessions',
            'kabuki_step',
            'kabuki_timeline',
          ]);
          expect(JSON.stringify(tools).length).toBeLessThan(7_400);

          const none = yield* call('kabuki_look', { session: 'diary' });
          expect(none.isError).toBe(true);
          expect(JSON.parse(textOf(none))).toEqual({
            _tag: 'KabukiSessionNotFound',
            name: 'diary',
            available: [],
          });

          const world = FakeWorld.make([lights]);
          const services = yield* Layer.build(world.layer);
          const diary = yield* started;
          diary.write('first', 5);
          const stop = yield* linked(port, 'diary', diary.app, world);

          const listed = yield* until(call('kabuki_sessions'), (result) =>
            textOf(result).startsWith('diary'),
          );
          expect(listed.structuredContent).toBeUndefined();
          expect(textOf(listed)).toBe('diary  Diary  web page');
          expect(
            textOf(yield* call('kabuki_sessions', { within: 'shop' })),
          ).toBe('no Kabuki app is connected within shop');
          expect(
            textOf(yield* call('kabuki_sessions', { within: 'diary' })),
          ).toBe('diary  Diary  web page');

          expect(textOf(yield* call('kabuki_look', { session: 'diary' }))).toBe(
            [
              'at 0 (head), settled',
              'Diary  { notes: [{ at: 1970-01-01T00:00:00.005Z, text: first }] }',
              '  Counter  { count: 0 }',
            ].join('\n'),
          );
          expect(
            textOf(
              yield* call('kabuki_look', { session: 'diary', open: ['Diary'] }),
            ),
          ).toBe(
            [
              'at 0 (head), settled',
              'Diary',
              '  about: Notes, each with when it was written',
              '  model: { notes: [{ at: 1970-01-01T00:00:00.005Z, text: first }] }',
              '  takes:',
              '    Wrote { note: { at: string; text: string } }  // A note was written',
            ].join('\n'),
          );
          expect(
            textOf(yield* call('kabuki_timeline', { session: 'diary' })),
          ).toBe(
            [
              'head 0 · 1 Chain, newest first; id → kabuki_step',
              '0  outside  Wrote → Diary  · model notes',
            ].join('\n'),
          );

          const sent = textOf(
            yield* call('kabuki_send', {
              session: 'diary',
              to: 'Diary',
              message: {
                _tag: 'Wrote',
                note: { at: new Date(9).toISOString(), text: 'second' },
              },
            }),
          );
          expect(sent).toMatch(/^handled · settled in \d+\.\ds\nChain 1 @/);
          expect(sent.split('\n').slice(2)).toEqual([
            '1  Wrote → Diary  from devtools · handled',
            '  message: { note: { at: 1970-01-01T00:00:00.009Z, text: second } }',
            '  Diary:',
            '    notes: 1 → 2 items',
            '      + { at: 1970-01-01T00:00:00.009Z, text: second }',
          ]);

          diary.bump();
          diary.bump();
          expect(
            textOf(yield* call('kabuki_timeline', { session: 'diary' })),
          ).toBe(
            [
              'head 3 · 4 Chains, newest first; id → kabuki_step',
              '3  outside  Bumped → Counter  · model count',
              '2  outside  Bumped → Counter  · model count',
              '1  devtools  Wrote → Diary  · model notes',
              '0  outside  Wrote → Diary  · model notes',
            ].join('\n'),
          );
          expect(
            textOf(
              yield* call('kabuki_timeline', {
                session: 'diary',
                instance: 'counter',
              }),
            ).split('\n'),
          ).toHaveLength(3);
          expect(
            textOf(yield* call('kabuki_step', { session: 'diary', id: 2 })),
          ).toMatch(
            /^Chain 2 @\d+\.\ds, 1 Step\n2  Bumped → Counter  from outside · handled\n  Counter:\n    count: 0 → 1\nthe tree after it: kabuki_look at: 2$/,
          );
          expect(
            JSON.parse(
              textOf(yield* call('kabuki_step', { session: 'diary', id: 99 })),
            ),
          ).toEqual({
            _tag: 'StepNotFound',
            step: 99,
            oldest: 0,
            newest: 3,
          });

          const unknown = yield* call('kabuki_send', {
            session: 'diary',
            to: 'Nobody',
            message: { _tag: 'Wrote' },
          });
          expect(JSON.parse(textOf(unknown))).toMatchObject({
            _tag: 'InstanceNotFound',
            instance: 'Nobody',
            available: ['Diary', 'Counter'],
          });
          const refused = yield* call('kabuki_send', {
            session: 'diary',
            to: 'Diary',
            message: { _tag: 'Nope' },
          });
          expect(refused.isError).toBe(true);
          expect(textOf(refused)).toContain('MessageRefused');

          const switched = textOf(
            yield* call('kabuki_control', {
              session: 'diary',
              fake: 'lights',
              control: 'Switched',
              payload: { on: true },
            }),
          );
          expect(switched).toMatch(/^lights\.Switched: done · settled in /);
          expect(yield* Context.get(services, Lights).on).toBe(true);
          expect(
            textOf(yield* call('kabuki_fakes', { session: 'diary' })),
          ).toBe(
            [
              'fake lights',
              '  state: { on: true }',
              '  Switched { on: boolean }  // The lights go on or off',
            ].join('\n'),
          );
          expect(
            textOf(yield* call('kabuki_scenes', { session: 'diary' })),
          ).toBe(
            'no Scenes: the app runs no FakeWorld, or its FakeWorld was given none',
          );

          expect(
            textOf(
              yield* call('kabuki_instance', {
                session: 'diary',
                instance: 'Counter',
              }),
            ),
          ).toBe(
            textOf(
              yield* call('kabuki_look', {
                session: 'diary',
                open: ['Counter'],
              }),
            ),
          );
          const nobody = yield* call('kabuki_instance', {
            session: 'diary',
            instance: 'Nobody',
          });
          expect(nobody.isError).toBe(true);
          expect(JSON.parse(textOf(nobody))).toMatchObject({
            _tag: 'InstanceNotFound',
            instance: 'Nobody',
          });

          expect(
            textOf(
              yield* call('js_eval', {
                session: 'diary',
                code: 'await null; return { sum: 1 + 2, list: [1n] }',
              }),
            ),
          ).toBe('sum: 3\nlist: [1n]');
          expect(
            textOf(
              yield* call('js_eval', {
                session: 'diary',
                code: 'throw new TypeError("no such thing")',
              }),
            ),
          ).toMatch(/^threw TypeError: no such thing\n/);

          stop();
          const left = yield* until(call('kabuki_sessions'), (result) =>
            textOf(result).endsWith('[Reconnecting]'),
          );
          expect(textOf(left)).toBe('diary  Diary  web page  [Reconnecting]');
        }),
      ),
    20_000,
  );

  it(
    'wait after a Send for its Commands, and answer with what followed and any failure',
    () =>
      run(
        Effect.gen(function* () {
          vi.spyOn(console, 'error').mockImplementation(() => {});
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const { call } = yield* mcp(port);
          const { app } = yield* running(Fetcher);
          yield* linked(port, 'fetcher', app);
          yield* until(call('kabuki_sessions'), (result) =>
            textOf(result).startsWith('fetcher'),
          );

          const fetched = textOf(
            yield* call('kabuki_send', {
              session: 'fetcher',
              to: 'Fetcher',
              message: { _tag: 'Fetch', id: 'a' },
            }),
          ).split('\n');
          expect(fetched[0]).toMatch(/^handled · settled in (0\.[3-9]|[1-9])/);
          expect(fetched.slice(1)).toEqual([
            expect.stringMatching(/^Chain 0 @/),
            '0  Fetch → Fetcher  from devtools · handled',
            '  message: { id: a }',
            '  command fetch { id: a }',
            'then:',
            '  1  command fetch  Fetched → Fetcher  · model fetched',
          ]);

          const exploded = textOf(
            yield* call('kabuki_send', {
              session: 'fetcher',
              to: 'Fetcher',
              message: { _tag: 'Explode' },
            }),
          ).split('\n');
          expect(exploded[0]).toMatch(/^handled · a failure after /);
          expect(exploded.at(-2)).toBe('new failures:');
          expect(exploded.at(-1)).toMatch(
            /^ {2}Fetcher: command explode failed @\d+\.\ds: .*exploded/,
          );

          yield* call('kabuki_send', {
            session: 'fetcher',
            to: 'Fetcher',
            message: { _tag: 'Explode' },
          });
          const look = textOf(
            yield* call('kabuki_look', { session: 'fetcher' }),
          ).split('\n');
          expect(look[0]).toBe('at 3 (head), settled');
          expect(look[1]).toBe('problems:');
          expect(
            look.filter((line) => line.includes('explode failed')),
          ).toHaveLength(2);
          expect(look.at(-1)).toBe('Fetcher  { fetched: [a] }');
        }),
      ),
    20_000,
  );

  it(
    'list the Scenes as a tree, and play one by its last id part, answering the report and the look',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const { call } = yield* mcp(port);
          const world = lampWorld();
          const { app } = yield* running(Lamp, world.layer);
          yield* linked(port, 'lamp', app, world);
          yield* until(call('kabuki_sessions'), (result) =>
            textOf(result).startsWith('lamp'),
          );

          expect(
            textOf(yield* call('kabuki_scenes', { session: 'lamp' })),
          ).toBe(
            [
              '5 Scenes, each its last id part and name; kabuki_play takes the part, or the whole id when two share it',
              'the-lamp-is-plugged-in  The lamp is plugged in',
              '  is-switched-on  is switched on',
              '    is-dimmed  is dimmed',
              '  is-broken  is broken',
              'the-lamp-is-plugged-in-while-lit  The lamp is plugged in while lit',
            ].join('\n'),
          );

          const played = textOf(
            yield* call('kabuki_play', { session: 'lamp', id: 'is-dimmed' }),
          ).split('\n');
          expect(played[0]).toMatch(
            /^✓ played the-lamp-is-plugged-in\/is-switched-on\/is-dimmed · settled after \d+\.\ds$/,
          );
          expect(played.slice(1)).toEqual([
            '✓ The lamp is plugged in · expect held',
            '✓ is switched on · expect held',
            '  ✓ lights: Switched',
            '✓ is dimmed · expect held',
            '  ✓ send Dimmed to Lamp',
            expect.stringMatching(/^at \d+ \(head\), settled$/),
            'Lamp  { on: true, dimmed: true }',
          ]);
          expect(app.runtime!.snapshot.root.model).toEqual({
            on: true,
            dimmed: true,
          });

          const broken = textOf(
            yield* call('kabuki_play', { session: 'lamp', id: BROKEN }),
          ).split('\n');
          expect(broken[0]).toMatch(
            /^✗ failed the-lamp-is-plugged-in\/is-broken · settled after /,
          );
          expect(broken.slice(1, 5)).toEqual([
            '✓ The lamp is plugged in · expect held',
            '✗ is broken',
            '  ✗ lights: Broke: lights has no control Broke',
            'failed: lights has no control Broke',
          ]);
          expect(broken.at(-1)).toBe('Lamp  { on: false, dimmed: false }');

          const sent = textOf(
            yield* call('kabuki_send', {
              session: 'lamp',
              to: 'Lamp',
              message: { _tag: 'Dimmed' },
            }),
          );
          expect(sent).toMatch(/^handled · settled in /);
          expect(
            textOf(yield* call('kabuki_look', { session: 'lamp' }))
              .split('\n')
              .at(-1),
          ).toBe('Lamp  { on: false, dimmed: true }');
          expect(
            textOf(yield* call('kabuki_timeline', { session: 'lamp' })),
          ).toMatch(/devtools {2}Dimmed → Lamp/);

          const unknown = yield* call('kabuki_play', {
            session: 'lamp',
            id: 'is-lit',
          });
          expect(unknown.isError).toBe(true);
          expect(JSON.parse(textOf(unknown))).toEqual({
            _tag: 'SceneRefused',
            id: 'is-lit',
            reason: 'No Scene has the id is-lit: kabuki_scenes lists them',
          });
        }),
      ),
    20_000,
  );

  it(
    'play every Scene, and what can happen next',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const { call } = yield* mcp(port);
          const world = lampWorld();
          const { app } = yield* running(Lamp, world.layer);
          yield* linked(port, 'lamp', app, world);
          yield* until(call('kabuki_sessions'), (result) =>
            textOf(result).startsWith('lamp'),
          );

          expect(textOf(yield* call('kabuki_play', { session: 'lamp' }))).toBe(
            [
              '4 of 5 Scenes passed',
              '✓ the-lamp-is-plugged-in',
              '  ✓ the-lamp-is-plugged-in/is-switched-on',
              '    ✓ the-lamp-is-plugged-in/is-switched-on/is-dimmed',
              '  ✗ the-lamp-is-plugged-in/is-broken: lights has no control Broke',
              '✓ the-lamp-is-plugged-in-while-lit',
            ].join('\n'),
          );

          yield* call('kabuki_play', {
            session: 'lamp',
            id: 'the-lamp-is-plugged-in',
          });
          expect(textOf(yield* call('kabuki_moves', { session: 'lamp' }))).toBe(
            [
              'Lamp/the-lights-go-on  The lights go on: The power is back',
              '  wait 1s',
              '  lights: Switched',
            ].join('\n'),
          );
          const moved = textOf(
            yield* call('kabuki_move', {
              session: 'lamp',
              id: 'the-lights-go-on',
            }),
          );
          expect(moved).toMatch(/^Lamp\/the-lights-go-on: done · settled in /);
          expect(app.runtime!.snapshot.root.model).toMatchObject({ on: true });

          const refused = yield* call('kabuki_move', {
            session: 'lamp',
            id: 'the-lights-go-on',
          });
          expect(refused.isError).toBe(true);
          expect(JSON.parse(textOf(refused))).toMatchObject({
            _tag: 'MoveRefused',
            reason: 'It cannot happen now; what can: Lamp/dim-it',
          });
        }),
      ),
    20_000,
  );

  it(
    'list the flows in their groups, say what may come next in a story, and play one, a group or a story of one’s own',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const { call } = yield* mcp(port);
          const world = lampWorld();
          const { app } = yield* running(Lamp, world.layer);
          yield* linked(port, 'lamp', app, world);
          yield* until(call('kabuki_sessions'), (result) =>
            textOf(result).startsWith('lamp'),
          );
          const flows = (story?: ReadonlyArray<string>) =>
            Effect.map(
              call('kabuki_flows', {
                session: 'lamp',
                ...(story === undefined ? {} : { story }),
              }),
              textOf,
            );
          const play = (asked: Record<string, unknown>) =>
            call('kabuki_play_flow', { session: 'lamp', ...asked });

          expect(yield* flows()).toBe(
            [
              '2 flows; kabuki_play_flow takes the id of one or of a group',
              'power  Power: The power comes and goes.',
              '  power/on-and-off  On, then off',
              '  power/stays-on  Stays on',
            ].join('\n'),
          );
          const [opens] = (yield* flows([])).split('  ');
          const [goesOn] = (yield* flows([opens!])).split('  ');
          expect(yield* flows([opens!, goesOn!])).toMatch(
            /The lights go off\n[^]*The lights stay on/,
          );

          const group = [
            '1 of 2 flows passed',
            '✓ power/on-and-off',
            '✗ power/stays-on: at “The lights stay on”: its check does not hold',
          ].join('\n');
          expect(textOf(yield* play({}))).toBe(group);
          expect(textOf(yield* play({ id: 'power' }))).toBe(group);
          expect(textOf(yield* play({ id: 'on-and-off' }))).toMatch(
            /^✓ played\n/,
          );
          expect(textOf(yield* play({ story: [opens!, goesOn!] }))).toMatch(
            /^✓ played\n[^]*Lamp  .*on: true/,
          );

          for (const asked of [
            { id: 'nothing' },
            { story: [opens!, goesOn!, goesOn!] },
          ]) {
            const refused = yield* play(asked);
            expect(refused.isError).toBe(true);
            expect(JSON.parse(textOf(refused))).toMatchObject({
              _tag: 'FlowRefused',
            });
          }
        }),
      ),
    40_000,
  );

  it(
    'leave isolated Scenes out, and play none of them',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const { call } = yield* mcp(port);
          const world = roomWorld();
          const { app } = yield* running(Room, world.layer);
          yield* linked(port, 'room', app, world);
          yield* until(call('kabuki_sessions'), (result) =>
            textOf(result).startsWith('room'),
          );

          expect(
            textOf(yield* call('kabuki_scenes', { session: 'room' })),
          ).toBe(
            [
              '1 Scene, each its last id part and name; kabuki_play takes the part, or the whole id when two share it',
              'the-room-opens  The room opens',
            ].join('\n'),
          );

          const alone = yield* call('kabuki_play', {
            session: 'room',
            id: 'Lamp:plugged-in-alone/is-dimmed',
          });
          expect(alone.isError).toBe(true);
          expect(app.runtime!.actor).toBe(Room);
        }),
      ),
    20_000,
  );
});
