import { describe, expect, it } from '@effect/vitest';
import { Effect, Fiber, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import {
  Claude,
  ClaudeError,
  type ClaudeOptions,
  NotLive,
  type Live,
} from '../contract/index.js';
import { fakeDriver } from '../fake/driver.js';
import {
  answers,
  makeClaude,
  type Options,
  layer,
  type Recording,
  recordings,
} from '../fake/index.js';
import { makeClaude as makeReal } from '../real/index.js';
import {
  ClaudeDriver,
  type Connection,
  makeRouter,
  Out,
} from '../shared/index.js';

const cwd = '/tmp/claude-fake';

const recording = (name: string): Recording => {
  const found = recordings.find((one) => one.name === name);
  if (found === undefined) throw new Error(`No recording ${name}`);
  return found;
};

const collect = (stream: Stream.Stream<Out, ClaudeError>) =>
  Effect.map(Stream.runCollect(stream), (outs) => [...outs]);

const ended = (outs: ReadonlyArray<Out>) => {
  const last = outs.at(-1);
  if (last?._tag !== 'Ended') throw new Error('No Ended last');
  return last;
};

const idOf = (outs: ReadonlyArray<Out>): string => {
  const first = outs[0];
  if (first?._tag !== 'Started') throw new Error('No Started first');
  return first.session;
};

const tags = (outs: ReadonlyArray<Out>) =>
  outs.map((out) => out._tag).filter((tag) => tag !== 'Record');

const until = (id: string, test: (live: Live) => boolean) =>
  Effect.gen(function* () {
    const claude = yield* Claude;
    return yield* claude.watch(id).pipe(Stream.filter(test), Stream.runHead);
  });

const startedId = (stream: Stream.Stream<Out, ClaudeError>) =>
  Effect.gen(function* () {
    const outs: Array<Out> = [];
    const fiber = yield* stream.pipe(
      Stream.runForEach((out) => Effect.sync(() => outs.push(out))),
      Effect.forkChild,
    );
    while (outs[0]?._tag !== 'Started') yield* Effect.yieldNow;
    return { id: idOf(outs), outs, fiber };
  });

const pausedAtRequest = Effect.gen(function* () {
  const claude = yield* Claude;
  const run = yield* startedId(claude.run({ cwd, prompt: 'permission' }));
  yield* until(run.id, (live) => live.requests.length === 1);
  return run;
});

const requestIdOf = (live: ReadonlyArray<Live>) =>
  live[0]?.requests[0]?.options.requestId ?? '';

const allow = (id: string) =>
  Effect.gen(function* () {
    const claude = yield* Claude;
    const live = yield* claude.live;
    const request = live[0]?.requests[0];
    yield* claude.respond(id, requestIdOf(live), {
      behavior: 'allow',
      updatedInput:
        request !== undefined && 'input' in request ? request.input : {},
    });
  });

const joinedTo = (outs: ReadonlyArray<Out>): ReadonlyArray<Out> =>
  outs.map((out) => (out._tag === 'Started' ? { ...out, joined: true } : out));

const spied = (
  change: (connection: Connection) => Connection = (same) => same,
  more: ReadonlyArray<Recording> = [],
) =>
  Effect.gen(function* () {
    const opened: Array<ClaudeOptions & { readonly resume?: string }> = [];
    const driver = fakeDriver([...recordings, ...more], answers);
    const claude = yield* makeRouter({ env: {}, executable: undefined }).pipe(
      Effect.provideService(ClaudeDriver, {
        ...driver,
        open: (options) => {
          opened.push(options);
          return Effect.map(driver.open(options), change);
        },
      }),
    );
    return { claude, opened };
  });

const fake = (options?: Options) => Effect.provide(layer(options));

describe('Claude on the fake driver', () => {
  it.effect('makeClaude gives the Service as a plain value', () =>
    Effect.gen(function* () {
      const claude = yield* makeClaude();
      expect(claude.harness).toBe('claude');
      const outs = yield* collect(claude.run({ cwd, prompt: 'create' }));
      expect(ended(outs).status).toBe('completed');
    }).pipe(Effect.scoped),
  );

  it.effect('the real makeClaude starts nothing until it is used', () =>
    Effect.gen(function* () {
      const claude = yield* makeReal({ executable: '/nowhere/claude' });
      expect(claude.harness).toBe('claude');
      expect(yield* claude.live).toEqual([]);
    }).pipe(Effect.scoped),
  );

  it.effect('run gives Started first, the records, then Ended', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const outs = yield* collect(claude.run({ cwd, prompt: 'create' }));
      const id = idOf(outs);
      const records = outs.flatMap((out) =>
        out._tag === 'Record' ? [out.record] : [],
      );
      expect(tags(outs)).toEqual(['Started', 'Ended']);
      expect(records).toHaveLength(recording('create').entries.length);
      expect(records.every((record) => record.session_id === id)).toBe(true);
      expect(ended(outs).status).toBe('completed');
      expect(ended(outs).result?.subtype).toBe('success');
      expect(ended(outs).at).toBeDefined();
    }).pipe(fake()),
  );

  it.effect('send goes to the live instance', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const id = idOf(yield* collect(claude.run({ cwd, prompt: 'create' })));
      const watching = yield* claude
        .watch(id)
        .pipe(Stream.runCollect, Effect.forkChild);
      const outs = yield* collect(
        claude.send({ session: id, cwd, prompt: 'send' }),
      );
      expect(outs[0]).toEqual(Out.Started({ session: id }));
      expect(ended(outs).status).toBe('completed');
      expect((yield* claude.live).map((live) => live.session)).toEqual([id]);
      expect(watching.pollUnsafe()).toBeUndefined();
    }).pipe(fake()),
  );

  it.effect('send resumes a session that is not live', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const id = crypto.randomUUID();
      expect(yield* claude.live).toEqual([]);
      const outs = yield* collect(
        claude.send({ session: id, cwd, prompt: 'send' }),
      );
      expect(outs[0]).toEqual(Out.Started({ session: id }));
      expect(ended(outs).status).toBe('completed');
      expect((yield* claude.live).map((live) => live.session)).toEqual([id]);
    }).pipe(fake()),
  );

  it.effect('fork starts a new session', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const first = yield* collect(claude.run({ cwd, prompt: 'create' }));
      const outs = yield* collect(
        claude.fork({
          session: idOf(first),
          at: ended(first).at ?? '',
          cwd,
          prompt: 'fork',
        }),
      );
      expect(idOf(outs)).not.toBe(idOf(first));
      expect(ended(outs).status).toBe('completed');
    }).pipe(fake()),
  );

  it.effect('a send during a Run is queued and runs after it', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const first = yield* pausedAtRequest;
      const second = yield* claude
        .send({ session: first.id, cwd, prompt: 'send' })
        .pipe(collect, Effect.forkChild);
      yield* until(first.id, (live) => live.queue === 1);
      yield* allow(first.id);
      yield* Fiber.join(first.fiber);
      const outs = yield* Fiber.join(second);
      expect(tags(first.outs)).toEqual(['Started', 'Requested', 'Ended']);
      expect(tags(outs)).toEqual(['Started', 'Queued', 'Ended']);
      expect(outs[1]).toEqual(Out.Queued({ position: 1 }));
      expect(ended(outs).status).toBe('completed');
    }).pipe(fake()),
  );

  it.effect('a steer joins the Run in progress and is echoed as Steered', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const run = yield* pausedAtRequest;
      const steer = yield* startedId(
        claude.send({
          session: run.id,
          cwd,
          prompt: 'also this',
          mode: 'steer',
        }),
      );
      yield* allow(run.id);
      yield* Fiber.join(run.fiber);
      yield* Fiber.join(steer.fiber);
      const steered = run.outs.find((out) => out._tag === 'Steered');
      expect(steered?._tag === 'Steered' && steered.message.isReplay).toBe(
        true,
      );
      expect(steer.outs).toEqual(joinedTo(run.outs));
      expect(ended(run.outs).result?.user_message_uuids).toHaveLength(2);
      expect(ended(run.outs).status).toBe('completed');
    }).pipe(fake()),
  );

  it.effect('a steer with no Run in progress runs as its own Run', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const id = idOf(yield* collect(claude.run({ cwd, prompt: 'create' })));
      const outs = yield* collect(
        claude.send({ session: id, cwd, prompt: 'send', mode: 'steer' }),
      );
      expect(tags(outs)).toEqual(['Started', 'Ended']);
      expect(ended(outs).status).toBe('completed');
    }).pipe(fake()),
  );

  it.effect('a steer to a session that is not live resumes it', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const id = crypto.randomUUID();
      const outs = yield* collect(
        claude.send({ session: id, cwd, prompt: 'send', mode: 'steer' }),
      );
      expect(outs[0]).toEqual(Out.Started({ session: id }));
      expect(ended(outs).status).toBe('completed');
      expect((yield* claude.live).map((live) => live.session)).toEqual([id]);
    }).pipe(fake()),
  );

  it.effect('a steer joins the Run in progress ahead of a queued send', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const run = yield* pausedAtRequest;
      const queued = yield* claude
        .send({ session: run.id, cwd, prompt: 'send' })
        .pipe(collect, Effect.forkChild);
      yield* until(run.id, (live) => live.queue === 1);
      const steer = yield* startedId(
        claude.send({
          session: run.id,
          cwd,
          prompt: 'also this',
          mode: 'steer',
        }),
      );
      expect((yield* claude.live)[0]?.queue).toBe(1);
      yield* allow(run.id);
      yield* Fiber.join(steer.fiber);
      const later = yield* Fiber.join(queued);
      expect(tags(steer.outs)).toEqual([
        'Started',
        'Requested',
        'Steered',
        'Ended',
      ]);
      expect(steer.outs).toEqual(joinedTo(run.outs));
      expect(tags(later)).toEqual(['Started', 'Queued', 'Ended']);
    }).pipe(fake()),
  );

  it.effect('respond answers a pending request once', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const run = yield* pausedAtRequest;
      const live = yield* claude.live;
      const request = live[0]?.requests[0];
      expect(
        request !== undefined && 'toolName' in request
          ? request.toolName
          : undefined,
      ).toBe('Write');
      yield* allow(run.id);
      yield* Fiber.join(run.fiber);
      const again = yield* Effect.flip(
        claude.respond(run.id, requestIdOf(live), { behavior: 'allow' }),
      );
      expect(again).toBeInstanceOf(ClaudeError);
      expect(ended(run.outs).status).toBe('completed');
    }).pipe(fake()),
  );

  it.effect('cancel ends the Run cancelled and drops its request', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const run = yield* pausedAtRequest;
      yield* claude.cancel(run.id);
      yield* Fiber.join(run.fiber);
      expect(ended(run.outs).status).toBe('cancelled');
      const live = yield* claude.live;
      expect(live[0]?.status).toBe('ready');
      expect(live[0]?.requests).toEqual([]);
    }).pipe(fake()),
  );

  it.effect('respond, cancel and live methods fail NotLive', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const id = crypto.randomUUID();
      const failures = yield* Effect.all([
        Effect.flip(claude.respond(id, 'r', { behavior: 'allow' })),
        Effect.flip(claude.cancel(id)),
        Effect.flip(claude.contextUsage(id)),
        Effect.flip(claude.setModel(id, 'haiku')),
      ]);
      expect(failures).toEqual(failures.map(() => new NotLive({ id })));
    }).pipe(fake()),
  );

  it.effect('an instance lingers after its last Run, then stops', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      yield* collect(claude.run({ cwd, prompt: 'create' }));
      yield* TestClock.adjust('29 seconds');
      expect(yield* claude.live).toHaveLength(1);
      yield* TestClock.adjust('2 seconds');
      expect(yield* claude.live).toEqual([]);
    }).pipe(fake()),
  );

  it.effect('with no linger, the instance is gone once its Run is read', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const id = idOf(yield* collect(claude.run({ cwd, prompt: 'create' })));
      expect(yield* claude.live).toEqual([]);
      yield* collect(claude.send({ session: id, cwd, prompt: 'send' }));
      expect(yield* claude.live).toEqual([]);
    }).pipe(fake({ linger: 0 })),
  );

  it.effect('a watch reader holds the instance', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const id = idOf(yield* collect(claude.run({ cwd, prompt: 'create' })));
      const watching = yield* claude
        .watch(id)
        .pipe(Stream.runDrain, Effect.forkChild);
      yield* Effect.yieldNow;
      yield* TestClock.adjust('1 minute');
      expect(yield* claude.live).toHaveLength(1);
      yield* Fiber.interrupt(watching);
      yield* TestClock.adjust('1 minute');
      expect(yield* claude.live).toEqual([]);
    }).pipe(fake({ linger: '5 seconds' })),
  );

  it.effect('a late watch reader gets the instance as it is now', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const run = yield* pausedAtRequest;
      const first = yield* claude.watch(run.id).pipe(Stream.runHead);
      expect(first._tag === 'Some' && first.value.status).toBe('running');
      expect(first._tag === 'Some' && first.value.requests).toHaveLength(1);
      expect(first._tag === 'Some' && first.value.model).toBeDefined();
    }).pipe(fake()),
  );

  it.effect('a reader that stops reading does not cancel its Run', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const outs = yield* collect(
        claude
          .run({ cwd, prompt: 'permission' })
          .pipe(Stream.takeUntil((out) => out._tag === 'Requested')),
      );
      const id = idOf(outs);
      yield* allow(id);
      yield* until(id, (live) => live.status === 'ready');
      const next = yield* collect(
        claude.send({ session: id, cwd, prompt: 'send' }),
      );
      expect(tags(next)).toEqual(['Started', 'Ended']);
      expect(ended(next).status).toBe('completed');
    }).pipe(fake()),
  );

  it.effect('the process dying mid-Run ends it failed, and send resumes', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const outs = yield* collect(claude.run({ cwd, prompt: 'dies' }));
      const id = idOf(outs);
      expect(ended(outs)).toMatchObject({ status: 'failed', error: 'killed' });
      yield* Effect.yieldNow;
      expect(yield* claude.live).toEqual([]);
      const next = yield* collect(
        claude.send({ session: id, cwd, prompt: 'create' }),
      );
      expect(ended(next).status).toBe('completed');
    }).pipe(
      fake({
        recordings: [
          {
            name: 'dies',
            entries: [
              ...recording('create').entries.slice(0, 3),
              { exit: 'killed' },
            ],
          },
          recording('create'),
        ],
      }),
    ),
  );

  it.effect('a wait in a recording pauses its replay there', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const run = yield* collect(claude.run({ cwd, prompt: 'slow' })).pipe(
        Effect.forkChild,
      );
      yield* Effect.sleep('10 millis').pipe(TestClock.withLive);
      expect(run.pollUnsafe()).toBeUndefined();
      while (run.pollUnsafe() === undefined) {
        yield* TestClock.adjust('1 second');
        yield* Effect.sleep('1 millis').pipe(TestClock.withLive);
      }
      expect(ended(yield* Fiber.join(run)).status).toBe('completed');
    }).pipe(
      fake({
        recordings: [
          {
            name: 'slow',
            entries: [
              ...recording('create').entries.slice(0, 3),
              { wait: 1000 },
              ...recording('create').entries.slice(3),
            ],
          },
        ],
      }),
    ),
  );

  it.effect('harness-specific methods answer from fixed data', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const about = yield* claude.about({ cwd });
      expect(about.models.length).toBeGreaterThan(0);
      const id = idOf(yield* collect(claude.run({ cwd, prompt: 'create' })));
      expect((yield* claude.contextUsage(id)).totalTokens).toBeGreaterThan(0);
      expect(yield* claude.mcpServerStatus(id)).toEqual([]);
      expect(yield* claude.listSessions()).toEqual([]);
    }).pipe(fake()),
  );

  it.effect('about answers in typed shapes, with no session or folder', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const about = yield* claude.about();
      expect(about.account).toEqual({
        email: 'user@example.com',
        organization: null,
        plan: 'max',
        provider: null,
        apiKey: null,
      });
      expect(about.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(about.models.find((model) => model.id === 'haiku')).toEqual({
        id: 'haiku',
        model: expect.stringMatching(/^claude-haiku-/),
        name: expect.any(String),
        description: expect.any(String),
        efforts: expect.arrayContaining(['low', 'max']),
        adaptiveThinking: true,
        fastMode: false,
        autoMode: true,
      });
      expect(about.commands.some((command) => command.builtin)).toBe(true);
      expect(
        about.commands.every((command) => command.argumentHint !== ''),
      ).toBe(true);
      expect(about.agents.length).toBeGreaterThan(0);
      expect(about.limits.available).toBe(true);
      const session = about.limits.windows.find(
        (window) => window.kind === 'session',
      );
      expect(session?.resetsAt).toBeInstanceOf(Date);
      expect(session?.used).toBeGreaterThanOrEqual(0);
      expect(yield* claude.limits()).toEqual(about.limits);
      expect(yield* claude.live).toEqual([]);
    }).pipe(fake()),
  );

  it.effect('a flag Claude Code leaves out is false, and no hint is null', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const about = yield* claude.about();
      expect(about.models).toEqual([
        {
          id: 'bare',
          model: 'bare',
          name: 'Bare',
          description: '',
          efforts: [],
          adaptiveThinking: false,
          fastMode: false,
          autoMode: false,
        },
      ]);
      expect(about.commands).toEqual([
        {
          name: 'mine',
          description: '',
          argumentHint: null,
          aliases: [],
          builtin: false,
        },
      ]);
      expect(about.agents).toEqual([
        { name: 'helper', description: '', model: null },
      ]);
    }).pipe(
      fake({
        answers: {
          ...answers,
          initialization: {
            ...answers.initialization,
            models: [{ value: 'bare', displayName: 'Bare', description: '' }],
            commands: [{ name: 'mine', description: '', argumentHint: '' }],
            agents: [{ name: 'helper', description: '' }],
          },
        },
      }),
    ),
  );

  it.effect('limits are unavailable without a claude.ai plan', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      expect(yield* claude.limits()).toEqual({
        available: false,
        windows: [],
        extra: null,
      });
      expect((yield* claude.about()).account.plan).toBeNull();
    }).pipe(
      fake({
        answers: {
          ...answers,
          usage: {
            ...answers.usage,
            subscription_type: null,
            rate_limits_available: false,
            rate_limits: null,
          },
        },
      }),
    ),
  );

  it.effect('an answer in an unknown shape fails ClaudeError', () =>
    Effect.gen(function* () {
      const claude = yield* Claude;
      const error = yield* Effect.flip(claude.limits());
      expect(error).toBeInstanceOf(ClaudeError);
      expect(error.message).toContain('a shape the toolkit does not know');
    }).pipe(
      fake({
        answers: {
          ...answers,
          usage: {
            ...answers.usage,
            rate_limits: {
              ...answers.usage.rate_limits,
              five_hour: JSON.parse(
                '{ "utilization": "six", "resets_at": "2026-11-28T23:20:00Z" }',
              ),
            },
          },
        },
      }),
    ),
  );

  it.effect('a send with other options reopens the process with them', () =>
    Effect.gen(function* () {
      const { claude, opened } = yield* spied();
      const free = {
        permissionMode: 'bypassPermissions',
        model: 'haiku',
      } as const;
      const asking = { permissionMode: 'default', model: 'opus' } as const;
      const id = idOf(
        yield* collect(claude.run({ cwd, prompt: 'create', options: free })),
      );
      const send = (options: ClaudeOptions) =>
        collect(claude.send({ session: id, cwd, prompt: 'send', options }));
      yield* send({ ...free });
      expect(opened).toHaveLength(1);
      expect(ended(yield* send(asking)).status).toBe('completed');
      expect(opened).toHaveLength(2);
      expect(opened[1]).toMatchObject({ ...asking, resume: id });
      yield* send({ ...asking });
      expect(opened).toHaveLength(2);
      expect(yield* claude.live).toHaveLength(1);
    }).pipe(Effect.scoped),
  );

  it.effect('a queued send takes its options when its Run starts', () =>
    Effect.gen(function* () {
      const { claude, opened } = yield* spied();
      const first = yield* startedId(claude.run({ cwd, prompt: 'permission' }));
      while ((yield* claude.live)[0]?.requests.length !== 1)
        yield* Effect.yieldNow;
      const next = yield* startedId(
        claude.send({
          session: first.id,
          cwd,
          prompt: 'send',
          options: { permissionMode: 'plan' },
        }),
      );
      expect(opened).toHaveLength(1);
      yield* claude.cancel(first.id);
      yield* Fiber.join(first.fiber);
      yield* Fiber.join(next.fiber);
      expect(opened.map((one) => one.permissionMode)).toEqual([
        undefined,
        'plan',
      ]);
      expect(tags(next.outs)).toEqual(['Started', 'Queued', 'Ended']);
      expect(ended(next.outs).status).toBe('completed');
    }).pipe(Effect.scoped),
  );

  it.effect('plan is applied again after the session left it', () =>
    Effect.gen(function* () {
      const base = recording('create');
      const leaves: Recording = {
        name: 'leaves',
        entries: base.entries.flatMap((entry) =>
          'message' in entry && entry.message.type === 'result'
            ? [
                {
                  message: {
                    type: 'system' as const,
                    subtype: 'status' as const,
                    status: null,
                    permissionMode: 'acceptEdits' as const,
                    uuid: crypto.randomUUID(),
                    session_id: 'recorded',
                  },
                },
                entry,
              ]
            : [entry],
        ),
      };
      const { claude, opened } = yield* spied(undefined, [leaves]);
      const options = { permissionMode: 'plan' } as const;
      const id = idOf(
        yield* collect(claude.run({ cwd, prompt: 'leaves', options })),
      );
      yield* collect(
        claude.send({ session: id, cwd, prompt: 'send', options }),
      );
      expect(opened).toHaveLength(2);
    }).pipe(Effect.scoped),
  );

  it.effect('cancel ends the Run even when Claude Code does not answer', () =>
    Effect.gen(function* () {
      const { claude } = yield* spied((connection) => ({
        ...connection,
        control: {
          ...connection.control,
          interrupt: () => new Promise(() => {}),
        },
      }));
      const run = yield* startedId(claude.run({ cwd, prompt: 'permission' }));
      const cancelling = yield* claude.cancel(run.id).pipe(Effect.forkChild);
      yield* TestClock.adjust('10 seconds');
      yield* Fiber.join(cancelling);
      yield* TestClock.adjust('10 seconds');
      yield* Fiber.join(run.fiber);
      expect(ended(run.outs).status).toBe('cancelled');
    }).pipe(Effect.scoped),
  );
});
