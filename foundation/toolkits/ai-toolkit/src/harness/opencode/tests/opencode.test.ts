import { describe, expect, it } from '@effect/vitest';
import { Deferred, Effect, Fiber, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import {
  type Live,
  OpenCode,
  type OpenCodeError,
  type Out,
  type Own,
  type SessionID,
} from '../contract/index.js';
import { layer, type Options, recordings } from '../fake/index.js';

const run = <A, E>(
  body: Effect.Effect<A, E, OpenCode>,
  options: Options = {},
) => body.pipe(Effect.provide(layer(options)));

const start = (stream: Stream.Stream<Out, OpenCodeError>) =>
  Effect.gen(function* () {
    const started = yield* Deferred.make<SessionID>();
    const fiber = yield* stream.pipe(
      Stream.tap((out) =>
        out._tag === 'Started'
          ? Deferred.succeed(started, out.session)
          : Effect.void,
      ),
      Stream.runCollect,
      Effect.forkChild,
    );
    return { id: yield* Deferred.await(started), fiber };
  });

const steering = (stream: Stream.Stream<Out, OpenCodeError>) =>
  Effect.gen(function* () {
    const steered = yield* Deferred.make<void>();
    const fiber = yield* stream.pipe(
      Stream.tap((out) =>
        out._tag === 'Steered'
          ? Deferred.succeed(steered, undefined)
          : Effect.void,
      ),
      Stream.runCollect,
      Effect.forkChild,
    );
    yield* Deferred.await(steered);
    return fiber;
  });

const until = (id: SessionID, check: (live: Live) => boolean) =>
  Effect.gen(function* () {
    const opencode = yield* OpenCode;
    return yield* opencode.watch(id).pipe(Stream.filter(check), Stream.runHead);
  });

const asked = (id: SessionID) =>
  until(id, (live) => live.requests.length > 0).pipe(
    Effect.map((live) => {
      const request = live._tag === 'Some' ? live.value.requests[0] : undefined;
      if (request?.type !== 'permission.asked') throw new Error('No request');
      return request.data.id;
    }),
  );

const tags = (outs: ReadonlyArray<Out>) => outs.map((out) => out._tag);

const last = (outs: ReadonlyArray<Out>) => outs.at(-1);

const joinedTo = (outs: ReadonlyArray<Out>): ReadonlyArray<Out> =>
  outs.map((out) => (out._tag === 'Started' ? { ...out, joined: true } : out));

const permission = { text: 'permission' };

const listening = Effect.gen(function* () {
  const opencode = yield* OpenCode;
  const own: Array<Own> = [];
  const heard = yield* opencode.listen;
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

describe('OpenCode on the fake', () => {
  it.effect('create starts with Started and ends completed', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const outs = yield* opencode
          .run({ prompt: { text: 'hi' } })
          .pipe(Stream.runCollect);
        const first = outs[0];
        expect(first?._tag).toBe('Started');
        expect(last(outs)).toMatchObject({
          _tag: 'Ended',
          status: 'completed',
        });
        const id = first?._tag === 'Started' ? first.session : undefined;
        const original = recordings['create']?.[0];
        expect(id).not.toBe(
          original !== undefined &&
            'type' in original &&
            original.type === 'session.inbox.enqueued'
            ? original.data.sessionID
            : undefined,
        );
        for (const out of outs) {
          if (out._tag === 'Record' && 'sessionID' in out.record.data) {
            expect(out.record.data.sessionID).toBe(id);
          }
        }
      }),
    ),
  );

  it.effect('send is routed to the live instance', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const created = yield* opencode
          .run({ prompt: { text: 'create' } })
          .pipe(Stream.runCollect);
        const id =
          created[0]?._tag === 'Started' ? created[0].session : undefined;
        if (id === undefined) throw new Error('No id');
        expect((yield* opencode.live).map((live) => live.session)).toEqual([
          id,
        ]);
        const sent = yield* opencode
          .send({ session: id, prompt: { text: 'send' } })
          .pipe(Stream.runCollect);
        expect(sent[0]).toMatchObject({ _tag: 'Started', session: id });
        expect(last(sent)).toMatchObject({ status: 'completed' });
        expect(yield* opencode.live).toHaveLength(1);
      }),
    ),
  );

  it.effect('send resumes a session that is not live', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const created = yield* opencode
          .run({ prompt: { text: 'create' } })
          .pipe(Stream.runCollect);
        const id =
          created[0]?._tag === 'Started' ? created[0].session : undefined;
        if (id === undefined) throw new Error('No id');
        yield* TestClock.adjust('31 seconds');
        expect(yield* opencode.live).toEqual([]);
        const sent = yield* opencode
          .send({ session: id, prompt: { text: 'send' } })
          .pipe(Stream.runCollect);
        expect(tags(sent)[0]).toBe('Started');
        expect(last(sent)).toMatchObject({ status: 'completed' });
      }),
    ),
  );

  it.effect('send during a Run queues in order', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const first = yield* start(opencode.run({ prompt: permission }));
        const request = yield* asked(first.id);
        const second = yield* start(
          opencode.send({ session: first.id, prompt: { text: 'send' } }),
        );
        const third = yield* start(
          opencode.send({ session: first.id, prompt: { text: 'send' } }),
        );
        expect((yield* opencode.live)[0]?.queue).toBe(2);
        yield* opencode.respond(first.id, request, { decision: 'once' });
        const outs = yield* Fiber.join(first.fiber);
        const next = yield* Fiber.join(second.fiber);
        const after = yield* Fiber.join(third.fiber);
        expect(last(outs)).toMatchObject({ status: 'completed' });
        expect(tags(next).slice(0, 2)).toEqual(['Started', 'Queued']);
        expect(next[1]).toMatchObject({ position: 1 });
        expect(after[1]).toMatchObject({ _tag: 'Queued', position: 2 });
        expect(last(next)).toMatchObject({ status: 'completed' });
        expect(last(after)).toMatchObject({ status: 'completed' });
      }),
    ),
  );

  it.effect('respond answers a pending permission', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const { id, fiber } = yield* start(
          opencode.run({ prompt: permission }),
        );
        const request = yield* asked(id);
        yield* opencode.respond(id, request, { decision: 'once' });
        const outs = yield* Fiber.join(fiber);
        expect(tags(outs)).toContain('Requested');
        expect(
          outs.some(
            (out) =>
              out._tag === 'Record' && out.record.type === 'permission.replied',
          ),
        ).toBe(true);
        expect(last(outs)).toMatchObject({ status: 'completed' });
        expect((yield* opencode.live)[0]?.requests).toEqual([]);
      }),
    ),
  );

  it.effect('a steer joins the Run in progress and streams it', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const { id, fiber } = yield* start(
          opencode.run({ prompt: permission }),
        );
        const request = yield* asked(id);
        const steer = yield* steering(
          opencode.send({
            session: id,
            prompt: { text: 'also this' },
            mode: 'steer',
          }),
        );
        yield* opencode.respond(id, request, { decision: 'once' });
        const outs = yield* Fiber.join(fiber);
        const steered = outs.find((out) => out._tag === 'Steered');
        expect(steered).toMatchObject({
          message: { payload: { text: 'also this' } },
        });
        expect(last(outs)).toMatchObject({ status: 'completed' });
        expect(yield* Fiber.join(steer)).toEqual(joinedTo(outs));
      }),
    ),
  );

  it.effect('a steer when idle runs as its own Run', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const created = yield* opencode
          .run({ prompt: { text: 'create' } })
          .pipe(Stream.runCollect);
        const id =
          created[0]?._tag === 'Started' ? created[0].session : undefined;
        if (id === undefined) throw new Error('No id');
        const sent = yield* opencode
          .send({ session: id, prompt: { text: 'send' }, mode: 'steer' })
          .pipe(Stream.runCollect);
        expect(sent[0]).toMatchObject({ _tag: 'Started', session: id });
        expect(tags(sent)).not.toContain('Queued');
        expect(tags(sent)).not.toContain('Steered');
        expect(last(sent)).toMatchObject({ status: 'completed' });
      }),
    ),
  );

  it.effect('a steer to a session that is not live resumes it', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const created = yield* opencode
          .run({ prompt: { text: 'create' } })
          .pipe(Stream.runCollect);
        const id =
          created[0]?._tag === 'Started' ? created[0].session : undefined;
        if (id === undefined) throw new Error('No id');
        yield* TestClock.adjust('31 seconds');
        expect(yield* opencode.live).toEqual([]);
        const sent = yield* opencode
          .send({ session: id, prompt: { text: 'send' }, mode: 'steer' })
          .pipe(Stream.runCollect);
        expect(tags(sent)[0]).toBe('Started');
        expect(last(sent)).toMatchObject({ status: 'completed' });
      }),
    ),
  );

  it.effect('a steer skips a queued send and joins the current Run', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const first = yield* start(opencode.run({ prompt: permission }));
        const request = yield* asked(first.id);
        const queued = yield* start(
          opencode.send({ session: first.id, prompt: { text: 'send' } }),
        );
        const steer = yield* steering(
          opencode.send({
            session: first.id,
            prompt: { text: 'also this' },
            mode: 'steer',
          }),
        );
        expect((yield* opencode.live)[0]?.queue).toBe(1);
        yield* opencode.respond(first.id, request, { decision: 'once' });
        const outs = yield* Fiber.join(first.fiber);
        const steered = yield* Fiber.join(steer);
        const after = yield* Fiber.join(queued.fiber);
        expect(steered).toEqual(joinedTo(outs));
        expect(tags(steered)).toContain('Steered');
        expect(tags(steered)).not.toContain('Queued');
        expect(after[1]).toMatchObject({ _tag: 'Queued', position: 1 });
        expect(tags(after)).not.toContain('Steered');
        expect(last(after)).toMatchObject({ status: 'completed' });
      }),
    ),
  );

  it.effect('cancel stops the Run in progress', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const { id, fiber } = yield* start(
          opencode.run({ prompt: permission }),
        );
        yield* asked(id);
        yield* opencode.cancel(id);
        const outs = yield* Fiber.join(fiber);
        expect(last(outs)).toMatchObject({ status: 'cancelled' });
        expect((yield* opencode.live)[0]?.requests).toEqual([]);
      }),
    ),
  );

  it.effect('respond and cancel fail NotLive without an instance', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const id = 'ses_none' as SessionID;
        const errors = yield* Effect.all([
          Effect.flip(opencode.respond(id, 'per_none', { decision: 'once' })),
          Effect.flip(opencode.cancel(id)),
        ]);
        expect(errors.map((error) => error._tag)).toEqual([
          'NotLive',
          'NotLive',
        ]);
      }),
    ),
  );

  it.effect('an instance lingers after its last reader, then goes', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        yield* opencode
          .run({ prompt: { text: 'create' } })
          .pipe(Stream.runDrain);
        yield* TestClock.adjust('5 seconds');
        expect(yield* opencode.live).toHaveLength(1);
        yield* TestClock.adjust('6 seconds');
        expect(yield* opencode.live).toEqual([]);
      }),
      { linger: '10 seconds' },
    ),
  );

  it.effect('a failure mid-Run ends it failed and the next send resumes', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const crashed = yield* start(
          opencode.run({ prompt: { text: 'crash' } }),
        );
        const watched = yield* opencode
          .watch(crashed.id)
          .pipe(Stream.runCollect, Effect.forkChild);
        const outs = yield* Fiber.join(crashed.fiber);
        expect(last(outs)).toMatchObject({ _tag: 'Ended', status: 'failed' });
        yield* Fiber.join(watched);
        expect(yield* opencode.live).toEqual([]);
        const resumed = yield* opencode
          .send({ session: crashed.id, prompt: { text: 'create' } })
          .pipe(Stream.runCollect);
        expect(last(resumed)).toMatchObject({ status: 'completed' });
      }),
      {
        recordings: {
          crash: (recordings['create'] ?? []).slice(0, 5),
          create: recordings['create'] ?? [],
        },
      },
    ),
  );

  it.effect('a late watch reader sees the instance as it is now', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const { id, fiber } = yield* start(
          opencode.run({ prompt: permission }),
        );
        const request = yield* asked(id);
        const now = yield* opencode.watch(id).pipe(Stream.runHead);
        expect(now._tag === 'Some' ? now.value : undefined).toMatchObject({
          session: id,
          status: 'running',
          queue: 0,
        });
        yield* opencode.respond(id, request, { decision: 'once' });
        yield* Fiber.join(fiber);
      }),
    ),
  );

  it.effect('a Run reader gets every element however late it reads', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const latch = yield* Deferred.make<void>();
        const { id, fiber } = yield* start(
          opencode
            .run({ prompt: { text: 'create' } })
            .pipe(
              Stream.tap((out) =>
                out._tag === 'Started' ? Effect.void : Deferred.await(latch),
              ),
            ),
        );
        yield* until(id, (live) => live.status === 'ready');
        yield* Deferred.succeed(latch, undefined);
        const outs = yield* Fiber.join(fiber);
        expect(outs).toHaveLength((recordings['create']?.length ?? 0) + 2);
      }),
    ),
  );

  it.effect('a reader that stops reading does not cancel the Run', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const head = yield* opencode
          .run({ prompt: permission })
          .pipe(Stream.take(1), Stream.runCollect);
        const id = head[0]?._tag === 'Started' ? head[0].session : undefined;
        if (id === undefined) throw new Error('No id');
        const request = yield* asked(id);
        yield* opencode.respond(id, request, { decision: 'once' });
        const ready = yield* until(id, (live) => live.status === 'ready');
        expect(ready._tag).toBe('Some');
      }),
    ),
  );

  it.effect('the Service names its harness and how it was built', () =>
    Effect.gen(function* () {
      const user = yield* OpenCode.pipe(Effect.provide(layer()));
      const none = yield* OpenCode.pipe(
        Effect.provide(layer({ defaults: 'none' })),
      );
      expect([user.harness, user.clean, none.clean]).toEqual([
        'opencode',
        false,
        true,
      ]);
    }),
  );

  it.effect('the recorded methods answer version and connections', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        expect((yield* opencode.info()).version).toBe('2.4.1');
        const { data } = yield* opencode.integrations();
        expect(data.length).toBeGreaterThan(0);
        expect(
          data.every((integration) => Array.isArray(integration.connections)),
        ).toBe(true);
      }),
    ),
  );

  it.effect('harness-specific methods answer from fixed data', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        expect(yield* opencode.providers()).toMatchObject({
          data: expect.any(Array),
        });
        expect(yield* opencode.models()).toEqual({ data: [] });
        const error = yield* Effect.flip(opencode.client);
        expect(error._tag).toBe('OpenCodeError');
      }),
      { methods: { providers: { data: [] }, models: { data: [] } } },
    ),
  );

  it.effect('prepare runs as its own Run starts, not when it is queued', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const prepared: Array<SessionID> = [];
        const first = yield* start(opencode.run({ prompt: permission }));
        yield* asked(first.id);
        const next = yield* start(
          opencode.send({
            session: first.id,
            prompt: { text: 'create' },
            prepare: (id) => Effect.sync(() => void prepared.push(id)),
          }),
        );
        yield* until(first.id, (live) => live.queue === 1);
        expect(prepared).toEqual([]);
        yield* opencode.cancel(first.id);
        yield* Fiber.join(first.fiber);
        expect(last(yield* Fiber.join(next.fiber))).toMatchObject({
          status: 'completed',
        });
        expect(prepared).toEqual([first.id]);
      }),
    ),
  );

  it.effect('cancel right after Started stops the Run', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const outs = yield* opencode.run({ prompt: permission }).pipe(
          Stream.tap((out) =>
            out._tag === 'Started' ? opencode.cancel(out.session) : Effect.void,
          ),
          Stream.runCollect,
        );
        expect(last(outs)).toMatchObject({ status: 'cancelled' });
        const next = yield* Stream.runCollect(
          opencode.send({
            session:
              outs[0]?._tag === 'Started' ? outs[0].session : ('' as SessionID),
            prompt: { text: 'create' },
          }),
        );
        expect(last(next)).toMatchObject({ status: 'completed' });
      }),
    ),
  );

  it.effect.each([
    { name: 'background', kind: 'command', title: 'sleep 4; echo finished' },
    { name: 'subagent', kind: 'agent', title: 'child' },
  ])('a $name job outlives its Run and starts another one', (one) =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const own = yield* listening;
        const outs = yield* opencode
          .run({ prompt: { text: one.name } })
          .pipe(Stream.runCollect);
        expect(last(outs)).toMatchObject({ status: 'completed' });
        yield* TestClock.adjust('3 seconds');
        expect(yield* opencode.live).toHaveLength(1);
        expect(jobsOf(own)).toEqual([
          {
            id: expect.any(String),
            kind: one.kind,
            title: one.title,
            call: 'call_2',
            status: 'running',
          },
        ]);
        yield* TestClock.adjust('1 second');
        yield* settled(() => own.at(-1)?._tag === 'Gone');
        expect(jobsOf(own).at(-1)?.status).toBe('completed');
        const again = own.find((heard) => heard._tag === 'Run');
        if (again?._tag !== 'Run') throw new Error('No own Run');
        const more = yield* Stream.runCollect(again.run);
        expect(tags(more)[0]).toBe('Started');
        expect(last(more)).toMatchObject({ status: 'completed' });
        expect(yield* opencode.live).toEqual([]);
      }).pipe(Effect.scoped),
      { linger: 0 },
    ),
  );

  it.effect('stopJob stops a background command', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const own = yield* listening;
        const { id, fiber } = yield* start(
          opencode.run({ prompt: { text: 'background' } }),
        );
        yield* Fiber.join(fiber);
        yield* settled(() => jobsOf(own).length === 1);
        const failure = yield* opencode.stopJob(id, 'other').pipe(Effect.flip);
        expect(failure.message).toContain('other');
        yield* opencode.stopJob(id, jobsOf(own)[0]?.id ?? '');
        yield* settled(() => own.at(-1)?._tag === 'Gone');
        expect(jobsOf(own).at(-1)?.status).toBe('stopped');
      }).pipe(Effect.scoped),
      { linger: 0 },
    ),
  );

  it.effect('close ends the Run, what waits and the jobs', () =>
    run(
      Effect.gen(function* () {
        const opencode = yield* OpenCode;
        const own = yield* listening;
        const first = yield* start(
          opencode.run({ prompt: { text: 'background' } }),
        );
        yield* Fiber.join(first.fiber);
        yield* settled(() => jobsOf(own).length === 1);
        const second = yield* start(
          opencode.send({ session: first.id, prompt: permission }),
        );
        yield* asked(first.id);
        const third = yield* start(
          opencode.send({ session: first.id, prompt: permission }),
        );
        yield* opencode.close(first.id);
        for (const { fiber } of [second, third])
          expect(last(yield* Fiber.join(fiber))).toMatchObject({
            status: 'cancelled',
          });
        yield* settled(() => own.at(-1)?._tag === 'Gone');
        expect(own.at(-1)).toEqual({ _tag: 'Gone', session: first.id });
        expect(jobsOf(own).at(-1)?.status).toBe('stopped');
        expect(yield* opencode.live).toEqual([]);
      }).pipe(Effect.scoped),
    ),
  );
});
