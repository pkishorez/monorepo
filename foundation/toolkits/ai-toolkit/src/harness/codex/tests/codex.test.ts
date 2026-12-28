import { describe, expect, it } from '@effect/vitest';
import type { Duration } from 'effect';
import { Effect, Fiber, Layer, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import {
  Codex,
  CodexError,
  type Live,
  type Out,
  type Own,
} from '../contract/index.ts';
import { layer as fakeDriverLayer } from '../fake/driver.ts';
import {
  answers,
  layer as codexFakeLayer,
  type Recording,
  recordings,
} from '../fake/index.ts';
import { makeCodex as makeFakeCodex } from '../fake/index.ts';
import { makeCodex as makeRealCodex } from '../real/index.ts';
import { Driver, layer as routerLayer } from '../shared/index.ts';

const text = (value: string) => [
  { type: 'text' as const, text: value, text_elements: [] },
];
const turn = (name: string) => ({ input: text(name) });

const setup = (
  options: {
    linger?: Duration.Input;
    recordings?: Record<string, Recording>;
    refuseSteer?: boolean;
  } = {},
) => {
  const methods: Array<string> = [];
  const asked: Array<unknown> = [];
  const counted = Layer.effect(
    Driver,
    Effect.gen(function* () {
      const inner = yield* Driver;
      return Driver.of({
        start: (cwd) =>
          Effect.map(inner.start(cwd), (connection) => ({
            ...connection,
            request: (method, params) => {
              methods.push(method);
              asked.push(params);
              return options.refuseSteer === true && method === 'turn/steer'
                ? Effect.fail(new CodexError({ message: 'no active turn' }))
                : connection.request(method, params);
            },
          })),
      });
    }),
  ).pipe(
    Layer.provide(
      fakeDriverLayer({
        recordings: options.recordings ?? recordings,
        answers,
      }),
    ),
  );
  return {
    layer: routerLayer({ linger: options.linger ?? 0 }).pipe(
      Layer.provide(counted),
    ),
    methods,
    asked,
  };
};

const startedId = (outs: ReadonlyArray<Out>) => {
  const first = outs[0];
  if (first?._tag !== 'Started') throw new Error('No Started first');
  return first.session;
};

const ended = (outs: ReadonlyArray<Out>) => {
  const last = outs.at(-1);
  if (last?._tag !== 'Ended') throw new Error('No Ended last');
  return last;
};

const joinedTo = (outs: ReadonlyArray<Out>): ReadonlyArray<Out> =>
  outs.map((out) => (out._tag === 'Started' ? { ...out, joined: true } : out));

const until = (id: string, check: (live: Live) => boolean) =>
  Effect.gen(function* () {
    const codex = yield* Codex;
    return yield* codex.watch(id).pipe(Stream.filter(check), Stream.runHead);
  });

const startBlocked = Effect.gen(function* () {
  const codex = yield* Codex;
  const outs: Array<Out> = [];
  const first = yield* codex.run({ turn: turn('approval') }).pipe(
    Stream.runForEach((out) => Effect.sync(() => outs.push(out))),
    Effect.forkChild,
  );
  while (!outs.some((out) => out._tag === 'Requested')) yield* Effect.yieldNow;
  const id = startedId(outs);
  const requested = outs.find((out) => out._tag === 'Requested');
  if (requested?._tag !== 'Requested') throw new Error('No request');
  return { id, outs, first, request: requested.request };
});

const listening = Effect.gen(function* () {
  const codex = yield* Codex;
  const own: Array<Own> = [];
  const heard = yield* codex.listen;
  yield* heard.pipe(
    Stream.runForEach((one) => Effect.sync(() => own.push(one))),
    Effect.forkScoped,
  );
  return own;
});

const jobsOf = (own: ReadonlyArray<Own>) =>
  own.flatMap((one) => (one._tag === 'Job' ? [one.job] : []));

const settled = (test: () => boolean) =>
  Effect.gen(function* () {
    for (let turn = 0; turn < 1_000 && !test(); turn += 1)
      yield* Effect.yieldNow;
    expect(test()).toBe(true);
  });

const subagent = recordings['subagent'];
const isMainTurn = (step: Recording['messages'][number]) =>
  'method' in step &&
  step.method === 'turn/completed' &&
  step.params.threadId === subagent?.thread;
const longSubagent: Recording = {
  thread: subagent?.thread ?? '',
  turn: subagent?.turn ?? '',
  messages: (subagent?.messages ?? []).flatMap((step) =>
    'method' in step &&
    step.method === 'item/started' &&
    step.params.item.type === 'collabAgentToolCall'
      ? [...(subagent?.messages.filter(isMainTurn) ?? []), { wait: 20_000 }]
      : isMainTurn(step)
        ? []
        : [step],
  ),
};

const created = recordings['create'];
const twice: Recording = {
  thread: created?.thread ?? '',
  turn: created?.turn ?? '',
  messages: [
    ...(created?.messages ?? []),
    { wait: 1_000 },
    ...(JSON.parse(
      JSON.stringify(created?.messages ?? []).replaceAll(
        created?.turn ?? '',
        'own-turn',
      ),
    ) as Recording['messages']),
  ],
};

const accept = { decision: 'accept' } as const;

const gone = Effect.gen(function* () {
  const codex = yield* Codex;
  while ((yield* codex.live).length > 0) yield* Effect.yieldNow;
});

describe('Codex on the fake driver', () => {
  it.effect(
    'creates a thread: Started first with a fresh id, then records, then Ended',
    () =>
      Effect.gen(function* () {
        const codex = yield* Codex;
        const outs = yield* Stream.runCollect(
          codex.run({ turn: turn('create') }),
        );
        const id = startedId(outs);
        expect(id).not.toBe(recordings['create']?.thread);
        expect(outs.some((out) => out._tag === 'Record')).toBe(true);
        expect(ended(outs)).toMatchObject({
          status: 'completed',
          result: expect.any(String),
        });
      }).pipe(Effect.provide(codexFakeLayer({ linger: 0 }))),
  );

  it.effect('gives structured output as the result', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const outs = yield* Stream.runCollect(
        codex.run({ turn: turn('structured') }),
      );
      expect(JSON.parse(ended(outs).result ?? '')).toEqual({ answer: 'ok' });
    }).pipe(Effect.provide(codexFakeLayer({ linger: 0 }))),
  );

  it.effect('routes send to the live instance', () => {
    const { layer, methods } = setup({ linger: '1 minute' });
    return Effect.gen(function* () {
      const codex = yield* Codex;
      const id = startedId(
        yield* Stream.runCollect(codex.run({ turn: turn('create') })),
      );
      const sent = yield* Stream.runCollect(
        codex.send({ session: id, turn: turn('create') }),
      );
      expect(startedId(sent)).toBe(id);
      expect(ended(sent).status).toBe('completed');
      expect(methods).not.toContain('thread/resume');
      expect((yield* codex.live).map((live) => live.session)).toEqual([id]);
    }).pipe(Effect.provide(layer));
  });

  it.effect('resumes on send when the thread is not live', () => {
    const { layer, methods } = setup();
    return Effect.gen(function* () {
      const codex = yield* Codex;
      const id = startedId(
        yield* Stream.runCollect(codex.run({ turn: turn('create') })),
      );
      yield* gone;
      const sent = yield* Stream.runCollect(
        codex.send({ session: id, turn: turn('create') }),
      );
      expect(startedId(sent)).toBe(id);
      expect(ended(sent).status).toBe('completed');
      expect(methods).toContain('thread/resume');
    }).pipe(Effect.provide(layer));
  });

  it.effect('forks a thread into a new one', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const first = yield* Stream.runCollect(
        codex.run({ turn: turn('create') }),
      );
      const id = startedId(first);
      const at = ended(first).at ?? null;
      const forked = yield* Stream.runCollect(
        codex.fork({
          session: id,
          thread: { lastTurnId: at },
          turn: turn('create'),
        }),
      );
      expect(startedId(forked)).not.toBe(id);
      expect(ended(forked).status).toBe('completed');
    }).pipe(Effect.provide(setup().layer)),
  );

  it.effect('queues a send that arrives during a Run, in order', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const { id, first, request } = yield* startBlocked;
      const second = yield* Stream.runCollect(
        codex.send({ session: id, turn: turn('create') }),
      ).pipe(Effect.forkChild);
      const third = yield* Stream.runCollect(
        codex.send({ session: id, turn: turn('create') }),
      ).pipe(Effect.forkChild);
      yield* until(id, (live) => live.queue === 2);
      yield* codex.respond(id, request.id, accept);
      yield* Fiber.join(first);
      const [two, three] = [
        yield* Fiber.join(second),
        yield* Fiber.join(third),
      ];
      expect(two.slice(0, 2)).toEqual([
        { _tag: 'Started', session: id, version: '0.164.0' },
        { _tag: 'Queued', position: 1 },
      ]);
      expect(three[1]).toEqual({ _tag: 'Queued', position: 2 });
      expect(ended(two).status).toBe('completed');
      expect(ended(three).status).toBe('completed');
    }).pipe(Effect.provide(setup().layer)),
  );

  it.effect('a steer send joins the Run in progress, echoed as Steered', () => {
    const { layer, methods } = setup();
    return Effect.gen(function* () {
      const codex = yield* Codex;
      const { id, outs, first, request } = yield* startBlocked;
      const steer = yield* Stream.runCollect(
        codex.send({
          session: id,
          turn: turn('Also say STEERED.'),
          mode: 'steer',
        }),
      ).pipe(Effect.forkChild);
      while (!outs.some((out) => out._tag === 'Steered'))
        yield* Effect.yieldNow;
      yield* codex.respond(id, request.id, accept);
      yield* Fiber.join(first);
      const joined = yield* Fiber.join(steer);
      expect(joined).toEqual(joinedTo(outs));
      expect(joined.some((out) => out._tag === 'Queued')).toBe(false);
      const steered = joined.filter((out) => out._tag === 'Steered');
      expect(steered).toHaveLength(1);
      expect(steered[0]).toMatchObject({
        message: {
          params: {
            item: { type: 'userMessage', content: text('Also say STEERED.') },
          },
        },
      });
      expect(ended(joined).status).toBe('completed');
      expect(methods.filter((method) => method === 'turn/start')).toHaveLength(
        1,
      );
    }).pipe(Effect.provide(layer));
  });

  it.effect('a steer send to an idle thread runs as its own Run', () => {
    const { layer, methods } = setup({ linger: '1 minute' });
    return Effect.gen(function* () {
      const codex = yield* Codex;
      const id = startedId(
        yield* Stream.runCollect(codex.run({ turn: turn('create') })),
      );
      const sent = yield* Stream.runCollect(
        codex.send({ session: id, turn: turn('create'), mode: 'steer' }),
      );
      expect(startedId(sent)).toBe(id);
      expect(sent.some((out) => out._tag === 'Steered')).toBe(false);
      expect(ended(sent).status).toBe('completed');
      expect(methods).not.toContain('turn/steer');
      expect(methods.filter((method) => method === 'turn/start')).toHaveLength(
        2,
      );
    }).pipe(Effect.provide(layer));
  });

  it.effect('a steer send to a thread that is not live resumes it', () => {
    const { layer, methods } = setup();
    return Effect.gen(function* () {
      const codex = yield* Codex;
      const id = startedId(
        yield* Stream.runCollect(codex.run({ turn: turn('create') })),
      );
      yield* gone;
      const sent = yield* Stream.runCollect(
        codex.send({ session: id, turn: turn('create'), mode: 'steer' }),
      );
      expect(startedId(sent)).toBe(id);
      expect(ended(sent).status).toBe('completed');
      expect(methods).toContain('thread/resume');
      expect(methods).not.toContain('turn/steer');
    }).pipe(Effect.provide(layer));
  });

  it.effect('a steer send skips the queue and joins the current Run', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const { id, outs, first, request } = yield* startBlocked;
      const queued = yield* Stream.runCollect(
        codex.send({ session: id, turn: turn('create') }),
      ).pipe(Effect.forkChild);
      yield* until(id, (live) => live.queue === 1);
      const steer = yield* Stream.runCollect(
        codex.send({ session: id, turn: turn('Hurry.'), mode: 'steer' }),
      ).pipe(Effect.forkChild);
      while (!outs.some((out) => out._tag === 'Steered'))
        yield* Effect.yieldNow;
      const [live] = yield* codex.live;
      expect(live?.queue).toBe(1);
      yield* codex.respond(id, request.id, accept);
      yield* Fiber.join(first);
      const joined = yield* Fiber.join(steer);
      const later = yield* Fiber.join(queued);
      expect(joined).toEqual(joinedTo(outs));
      expect(later[1]).toEqual({ _tag: 'Queued', position: 1 });
      expect(later.some((out) => out._tag === 'Steered')).toBe(false);
      expect(ended(later).status).toBe('completed');
    }).pipe(Effect.provide(setup().layer)),
  );

  it.effect('a refused steer falls back to the queue', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const { id, outs, first, request } = yield* startBlocked;
      const steer = yield* Stream.runCollect(
        codex.send({ session: id, turn: turn('create'), mode: 'steer' }),
      ).pipe(Effect.forkChild);
      yield* until(id, (live) => live.queue === 1);
      yield* codex.respond(id, request.id, accept);
      yield* Fiber.join(first);
      const later = yield* Fiber.join(steer);
      expect(outs.some((out) => out._tag === 'Steered')).toBe(false);
      expect(later.slice(0, 2)).toEqual([
        { _tag: 'Started', session: id, version: '0.164.0' },
        { _tag: 'Queued', position: 1 },
      ]);
      expect(ended(later).status).toBe('completed');
    }).pipe(Effect.provide(setup({ refuseSteer: true }).layer)),
  );

  it.effect('holds a request in Live until respond answers it', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const { id, outs, first, request } = yield* startBlocked;
      const [live] = yield* codex.live;
      expect(live).toMatchObject({
        session: id,
        status: 'running',
        requests: [request],
      });
      expect(
        yield* Effect.flip(codex.respond(id, 'nope', accept)),
      ).toMatchObject({ _tag: 'CodexError' });
      yield* codex.respond(id, request.id, accept);
      yield* Fiber.join(first);
      expect(ended(outs).status).toBe('completed');
    }).pipe(Effect.provide(setup().layer)),
  );

  it.effect('cancels the Run in progress', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const { id, outs, first } = yield* startBlocked;
      yield* codex.cancel(id);
      yield* Fiber.join(first);
      expect(ended(outs).status).toBe('cancelled');
      expect((yield* codex.live).flatMap((live) => live.requests)).toEqual([]);
    }).pipe(Effect.provide(setup({ linger: '1 minute' }).layer)),
  );

  it.effect('fails NotLive for a thread with no live instance', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      expect(
        yield* Effect.flip(codex.respond('none', 1, accept)),
      ).toMatchObject({ _tag: 'NotLive', id: 'none' });
      expect(yield* Effect.flip(codex.cancel('none'))).toMatchObject({
        _tag: 'NotLive',
      });
      expect(
        yield* Effect.flip(
          codex.request('none', 'thread/read', { threadId: 'none' }),
        ),
      ).toMatchObject({ _tag: 'NotLive' });
      expect(yield* Effect.flip(codex.compact('none'))).toMatchObject({
        _tag: 'NotLive',
      });
      expect(yield* Stream.runCollect(codex.watch('none'))).toEqual([]);
    }).pipe(Effect.provide(setup().layer)),
  );

  it.effect('lingers after the last reader, then stops', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const id = startedId(
        yield* Stream.runCollect(codex.run({ turn: turn('create') })),
      );
      yield* TestClock.adjust('29 seconds');
      expect((yield* codex.live).map((live) => live.session)).toEqual([id]);
      yield* TestClock.adjust('2 seconds');
      expect(yield* codex.live).toEqual([]);
    }).pipe(Effect.provide(setup({ linger: '30 seconds' }).layer)),
  );

  it.effect(
    'ends the Run failed when the process dies, drops requests, and resumes on the next send',
    () => {
      const approval = recordings['approval'];
      if (approval === undefined) throw new Error('No approval recording');
      const upTo = approval.messages.findIndex((step) => 'id' in step);
      const dying: Recording = {
        ...approval,
        messages: [...approval.messages.slice(0, upTo + 1), { exit: 'boom' }],
      };
      const { layer, methods } = setup({
        linger: '1 minute',
        recordings: { dying, create: recordings['create']! },
      });
      return Effect.gen(function* () {
        const codex = yield* Codex;
        const outs = yield* Stream.runCollect(
          codex.run({ turn: turn('dying') }),
        );
        const id = startedId(outs);
        expect(outs.some((out) => out._tag === 'Requested')).toBe(true);
        expect(ended(outs)).toMatchObject({
          status: 'failed',
          error: { _tag: 'CodexError', message: 'boom' },
        });
        yield* gone;
        const sent = yield* Stream.runCollect(
          codex.send({ session: id, turn: turn('create') }),
        );
        expect(ended(sent).status).toBe('completed');
        expect(methods).toContain('thread/resume');
      }).pipe(Effect.provide(layer));
    },
  );

  it.effect('gives a late watch reader the instance as it is now', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const { id, first, request } = yield* startBlocked;
      const now = yield* codex.watch(id).pipe(Stream.runHead);
      expect(now).toMatchObject({
        _tag: 'Some',
        value: { session: id, status: 'running', requests: [request] },
      });
      yield* codex.respond(id, request.id, accept);
      yield* Fiber.join(first);
      const after = yield* codex.watch(id).pipe(Stream.runHead);
      expect(after).toMatchObject({
        _tag: 'Some',
        value: { status: 'ready', requests: [] },
      });
    }).pipe(Effect.provide(setup({ linger: '1 minute' }).layer)),
  );

  it.effect('gives a slow reader every element of its Run from the start', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const outs = yield* Stream.runCollect(
        codex
          .run({ turn: turn('create') })
          .pipe(Stream.tap(() => Effect.yieldNow)),
      );
      const recorded = recordings['create']?.messages.length ?? 0;
      expect(outs.filter((out) => out._tag === 'Record')).toHaveLength(
        recorded,
      );
      expect(outs[0]?._tag).toBe('Started');
    }).pipe(Effect.provide(setup().layer)),
  );

  it.effect('keeps the Run going when its reader stops reading', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const head = yield* Stream.runCollect(
        codex.run({ turn: turn('approval') }).pipe(Stream.take(1)),
      );
      const id = startedId(head);
      const [blocked] = yield* until(
        id,
        (live) => live.requests.length === 1,
      ).pipe(
        Effect.map((found) => (found._tag === 'Some' ? [found.value] : [])),
      );
      expect(blocked?.status).toBe('running');
      const request = blocked?.requests[0];
      if (request === undefined) throw new Error('No request');
      yield* codex.respond(id, request.id, accept);
      const done = yield* until(id, (live) => live.status === 'ready');
      expect(done._tag).toBe('Some');
    }).pipe(Effect.provide(setup({ linger: '1 minute' }).layer)),
  );

  it.effect('answers harness-specific methods from fixed data', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      expect((yield* codex.models()).data.length).toBeGreaterThan(0);
      expect(yield* codex.account()).toEqual(answers['account/read']);
      expect(yield* codex.rateLimits()).toEqual(
        answers['account/rateLimits/read'],
      );
      expect(yield* codex.usage()).toEqual(answers['account/usage/read']);
      expect(yield* codex.threads()).toEqual(answers['thread/list']);
      expect(yield* codex.read({ threadId: 'any' })).toEqual(
        answers['thread/read'],
      );
      expect(yield* codex.skills()).toEqual(answers['skills/list']);
      expect(yield* codex.mcpStatus()).toEqual(answers['mcpServerStatus/list']);
      expect(yield* codex.config()).toEqual(answers['config/read']);
    }).pipe(Effect.provide(codexFakeLayer())),
  );

  it.effect('names its harness and tells what Codex it runs', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      expect(codex.harness).toBe('codex');
      expect((yield* codex.about()).userAgent).toMatch(/^[^/]+\/\d+\.\d+/);
    }).pipe(Effect.provide(codexFakeLayer())),
  );

  it.effect('makes the fake Service as a plain value', () =>
    Effect.gen(function* () {
      const codex = yield* makeFakeCodex({ linger: 0 });
      const outs = yield* Stream.runCollect(
        codex.run({ turn: turn('create') }),
      );
      expect(ended(outs).status).toBe('completed');
    }),
  );

  it.effect('a send with another config reopens the thread with it', () => {
    const { layer, methods, asked } = setup({ linger: '1 minute' });
    return Effect.gen(function* () {
      const codex = yield* Codex;
      const thread = { config: { 'features.apps': false } };
      const other = { config: { 'features.apps': true } };
      const id = startedId([
        ...(yield* Stream.runCollect(
          codex.run({ thread, turn: turn('create') }),
        )),
      ]);
      const send = (next?: typeof thread) =>
        Stream.runCollect(
          codex.send({
            session: id,
            turn: turn('create'),
            ...(next === undefined ? {} : { thread: next }),
          }),
        );
      yield* send();
      yield* send({ ...thread });
      expect(methods).not.toContain('thread/resume');
      expect(ended([...(yield* send(other))]).status).toBe('completed');
      expect(asked[methods.indexOf('thread/resume')]).toMatchObject(other);
      expect(yield* codex.live).toHaveLength(1);
    }).pipe(Effect.provide(layer));
  });

  it.effect('another config during a Run fails, and a steer still joins', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const { id, first, request } = yield* startBlocked;
      const thread = { developerInstructions: 'Be brief.' };
      const error = yield* codex
        .send({ session: id, thread, turn: turn('create') })
        .pipe(Stream.runDrain, Effect.flip);
      expect(error.message).toContain('is running with another config');
      const head = yield* codex
        .send({ session: id, thread, turn: turn('create'), mode: 'steer' })
        .pipe(Stream.runHead);
      expect(head).toMatchObject({ value: { session: id, joined: true } });
      yield* codex.respond(id, request.id, accept);
      yield* Fiber.join(first);
    }).pipe(Effect.provide(setup().layer)),
  );

  it.effect('a start that hangs can be interrupted', () =>
    Effect.gen(function* () {
      let closed = 0;
      const hung = routerLayer().pipe(
        Layer.provide(
          Layer.succeed(
            Driver,
            Driver.of({
              start: () =>
                Effect.acquireRelease(Effect.void, () =>
                  Effect.sync(() => void (closed += 1)),
                ).pipe(Effect.andThen(Effect.never)),
            }),
          ),
        ),
      );
      const fiber = yield* Effect.gen(function* () {
        const codex = yield* Codex;
        return yield* codex
          .run({ turn: turn('create') })
          .pipe(Stream.runDrain, Effect.timeoutOption('2 seconds'));
      }).pipe(Effect.provide(hung), Effect.forkChild);
      yield* TestClock.adjust('2 seconds');
      expect((yield* Fiber.join(fiber))._tag).toBe('None');
      expect(closed).toBe(1);
    }),
  );

  it.effect('cancel right after Started stops the Run', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const outs = yield* codex.run({ turn: turn('approval') }).pipe(
        Stream.tap((out) =>
          out._tag === 'Started' ? codex.cancel(out.session) : Effect.void,
        ),
        Stream.runCollect,
      );
      expect(ended([...outs]).status).toBe('cancelled');
    }).pipe(Effect.provide(setup().layer)),
  );
});

describe('Codex on the real driver', () => {
  it.live('makes the Service without the CLI and fails on first use', () =>
    Effect.gen(function* () {
      const codex = yield* makeRealCodex({
        command: 'codex-not-installed-for-this-test',
        home: '/nowhere',
      });
      expect(codex.harness).toBe('codex');
      expect(yield* Effect.flip(codex.models())).toMatchObject({
        _tag: 'CodexError',
      });
      expect(yield* Effect.flip(codex.about())).toMatchObject({
        _tag: 'CodexError',
      });
    }),
  );

  it.effect('a background command is a job that outlives its Run', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const own = yield* listening;
      const outs = yield* Stream.runCollect(
        codex.run({ turn: turn('background') }),
      );
      expect(ended(outs).status).toBe('completed');
      yield* settled(() => own.length === 1);
      yield* TestClock.adjust('10 seconds');
      expect(yield* codex.live).toHaveLength(1);
      expect(jobsOf(own)).toEqual([
        {
          id: expect.stringMatching(/^exec-/),
          kind: 'command',
          title: expect.stringContaining('sleep 25'),
          call: expect.stringMatching(/^exec-/),
          status: 'running',
        },
      ]);
      yield* TestClock.adjust('10 seconds');
      yield* settled(() => own.at(-1)?._tag === 'Gone');
      expect(jobsOf(own).at(-1)).toMatchObject({ status: 'completed' });
      expect(own.some((one) => one._tag === 'Out')).toBe(true);
      expect(yield* codex.live).toEqual([]);
    }).pipe(Effect.scoped, Effect.provide(setup().layer)),
  );

  it.effect('stopJob ends a background command, close ends all of it', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const own = yield* listening;
      const start = Effect.gen(function* () {
        const before = own.length;
        const outs = yield* Stream.runCollect(
          codex.run({ turn: turn('background') }),
        );
        yield* settled(() => own.length > before);
        return startedId(outs);
      });
      const first = yield* start;
      const id = jobsOf(own)[0]?.id ?? '';
      expect(
        (yield* codex.stopJob(first, 'other').pipe(Effect.flip)).message,
      ).toContain('did not stop');
      yield* codex.stopJob(first, id);
      yield* settled(() => own.at(-1)?._tag === 'Gone');
      expect(jobsOf(own).map((job) => job.status)).toEqual([
        'running',
        'stopped',
      ]);
      const second = yield* start;
      yield* codex.close(second);
      yield* settled(() => own.at(-1)?._tag === 'Gone');
      expect(own.at(-1)).toEqual({ _tag: 'Gone', session: second });
      expect(jobsOf(own).at(-1)?.status).toBe('stopped');
      expect(yield* codex.live).toEqual([]);
    }).pipe(Effect.scoped, Effect.provide(setup().layer)),
  );

  it.effect('a subagent still working after the turn is a job', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const own = yield* listening;
      yield* Stream.runCollect(codex.run({ turn: turn('long') }));
      yield* settled(() => own.some((one) => one._tag === 'Job'));
      expect(jobsOf(own)).toEqual([
        {
          id: expect.any(String),
          kind: 'agent',
          title: 'banana_task',
          call: expect.stringMatching(/^call_/),
          status: 'running',
        },
      ]);
      yield* TestClock.adjust('20 seconds');
      yield* settled(() => own.at(-1)?._tag === 'Gone');
      expect(jobsOf(own).at(-1)?.status).toBe('completed');
    }).pipe(
      Effect.scoped,
      Effect.provide(setup({ recordings: { long: longSubagent } }).layer),
    ),
  );

  it.effect('a turn Codex starts by itself is a Run of its own', () =>
    Effect.gen(function* () {
      const codex = yield* Codex;
      const own = yield* listening;
      yield* Stream.runCollect(codex.run({ turn: turn('twice') }));
      yield* TestClock.adjust('1 second');
      yield* settled(() => own.some((one) => one._tag === 'Run'));
      const run = own.find((one) => one._tag === 'Run');
      if (run?._tag !== 'Run') throw new Error('No own Run');
      const outs = yield* Stream.runCollect(run.run);
      expect(startedId(outs)).toBe(run.session);
      expect(ended(outs).status).toBe('completed');
    }).pipe(
      Effect.scoped,
      Effect.provide(setup({ linger: 5_000, recordings: { twice } }).layer),
    ),
  );
});
