import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { describe, expect, it } from '@effect/vitest';
import { Deferred, Effect, Fiber, Layer, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import type {
  ClaudeOptions,
  ClaudeService,
} from '../../harness/claude/contract/index.js';
import {
  makeClaude,
  recordings as claudeRecordings,
} from '../../harness/claude/fake/index.js';
import type {
  Recording,
  RecordingEntry,
} from '../../harness/claude/fake/index.js';
import type { Reply, Session } from '../../projection/index.ts';
import { Agent, interrupted, makeAgent, type StartInput } from '../index.ts';
import {
  ending,
  firstAsked,
  lastText,
  listen,
  only,
  rest,
  statuses,
  still,
  types,
} from './kit.ts';

const cwd = '/tmp/agent-fake';

const recording = (name: string): Recording => {
  const found = claudeRecordings.find((one) => one.name === name);
  if (found === undefined) throw new Error(`No recording ${name}`);
  return found;
};

const MESSAGE = 'msg_stream';

const streamEvent = (event: object): RecordingEntry => ({
  message: {
    type: 'stream_event',
    event,
    parent_tool_use_id: null,
    uuid: crypto.randomUUID(),
    session_id: 'recorded',
  } as unknown as SDKMessage,
});

const streamed = (
  name: string,
  deltas: ReadonlyArray<string>,
  whole: string,
  waits: Readonly<Record<number, number>> = {},
): Recording => {
  const base = recording('create');
  return {
    name,
    entries: base.entries.flatMap((entry): ReadonlyArray<RecordingEntry> => {
      if (!('message' in entry) || entry.message.type !== 'assistant')
        return [entry];
      const assistant = entry.message;
      return [
        streamEvent({
          type: 'message_start',
          message: { ...assistant.message, id: MESSAGE, content: [] },
        }),
        ...deltas.flatMap((text, index): ReadonlyArray<RecordingEntry> => [
          ...(waits[index] === undefined ? [] : [{ wait: waits[index] }]),
          streamEvent({
            type: 'content_block_delta',
            index: 0,
            delta: { type: 'text_delta', text },
          }),
        ]),
        {
          message: {
            ...assistant,
            message: {
              ...assistant.message,
              id: MESSAGE,
              content: [{ type: 'text', text: whole, citations: null }],
            },
          },
        },
      ];
    }),
  };
};

const words = (count: number) => 'word '.repeat(count);

const recordings: ReadonlyArray<Recording> = [
  ...claudeRecordings,
  streamed('streamed', ['ap', 'ple'], 'apple'),
  streamed('many', [words(20), words(20), words(20)], words(60)),
  streamed('drift', ['ab'], 'apple'),
  streamed('slow', ['first ', 'second'], 'first second', { 1: 500 }),
];

const agent = Effect.provide(
  Layer.effect(Agent, Effect.flatMap(makeClaude({ recordings }), makeAgent)),
);

const input = (
  prompt: string,
  extra: Partial<StartInput<'claude'>> = {},
): StartInput<'claude'> => ({
  cwd,
  prompt,
  ...extra,
});

const allow: Reply = { decision: { choices: ['allow'] } };

const batches = (played: Parameters<typeof only>[0]) =>
  only(played, 'text').map(({ offset, text }) => ({ offset, text }));

const listening = Effect.gen(function* () {
  const service = yield* Agent;
  return { service, log: yield* listen(service) };
});

const allowing = Effect.gen(function* () {
  const service = yield* Agent;
  return {
    service,
    log: yield* listen(service, () => Effect.succeed(allow)),
  };
});

const asked = (session: Session) => session.questions[0]?.request;

describe('the Agent over the fake Claude', () => {
  it.effect('a run is started, prompted, its text, then ended', () =>
    Effect.gen(function* () {
      const { service, log } = yield* listening;
      const played = yield* log.play(service.start(input('create')));
      expect(types(played)).toEqual(['started', 'prompted', 'text', 'ended']);
      for (const record of played.records)
        expect(record).toMatchObject({
          harness: 'claude',
          session: played.session,
          run: played.run,
          version: expect.toSatisfy(
            (version) => version === null || version === '2.1.340',
          ),
        });
      expect(batches(played)).toEqual([{ offset: 0, text: 'apple' }]);
      expect(ending(played)).toMatchObject({
        status: 'completed',
        at: expect.any(String),
      });
      yield* rest(log);
      expect(statuses(log.sessions())).toEqual(['starting', 'working', 'idle']);
    }).pipe(agent),
  );

  it.effect('the text of a whole record comes before the record', () =>
    Effect.gen(function* () {
      const { service, log } = yield* listening;
      const { records } = yield* log.play(service.start(input('create')));
      const kinds = records.map(({ data }) =>
        data.type === 'raw' ? (data.record as SDKMessage).type : data.type,
      );
      expect(kinds.indexOf('text')).toBeLessThan(kinds.indexOf('assistant'));
    }).pipe(agent),
  );

  it.effect('streamed pieces are one text, never stored as raw', () =>
    Effect.gen(function* () {
      const { service, log } = yield* listening;
      const played = yield* log.play(service.start(input('streamed')));
      expect(batches(played)).toEqual([{ offset: 0, text: 'apple' }]);
      expect(
        only(played, 'raw').map(({ record }) => (record as SDKMessage).type),
      ).not.toContain('stream_event');
    }).pipe(agent),
  );

  it.effect('text is saved once it has 200 characters', () =>
    Effect.gen(function* () {
      const { service, log } = yield* listening;
      const played = yield* log.play(service.start(input('many')));
      expect(batches(played)).toEqual([
        { offset: 0, text: words(40) },
        { offset: 200, text: words(20) },
      ]);
      expect(lastText(played)).toBe(words(60));
    }).pipe(agent),
  );

  it.effect('text is saved a moment after it began', () =>
    Effect.gen(function* () {
      const { service, log } = yield* listening;
      const started = yield* service.start(input('slow'));
      yield* rest(log);
      expect(batches(yield* log.played(started))).toEqual([
        { offset: 0, text: 'first ' },
        { offset: 6, text: 'second' },
      ]);
    }).pipe(agent),
  );

  it.effect('a whole text that differs from its pieces replaces them', () =>
    Effect.gen(function* () {
      const { service, log } = yield* listening;
      const played = yield* log.play(service.start(input('drift')));
      expect(batches(played)).toEqual([
        { offset: 0, text: 'ab' },
        { offset: 0, text: 'apple' },
      ]);
    }).pipe(agent),
  );

  it.effect('a permission waits for respond, then is answered', () =>
    Effect.gen(function* () {
      const { service, log } = yield* allowing;
      const played = yield* log.play(service.start(input('permission')));
      const order = types(played);
      expect(order.indexOf('asked')).toBeLessThan(order.indexOf('answered'));
      expect(order).not.toContain('expired');
      expect(ending(played).status).toBe('completed');
      yield* rest(log);
      expect(statuses(log.sessions())).toEqual([
        'starting',
        'working',
        'waiting',
        'working',
        'idle',
      ]);
      const waiting = log.sessions().find(asked);
      expect(waiting?.questions).toMatchObject([
        { type: 'question', kind: 'approval', request: expect.any(String) },
      ]);
    }).pipe(agent),
  );

  it.effect('an MCP elicitation is a question answered in its own words', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const log = yield* listen(service, () =>
        Effect.succeed({ colour: { choices: ['blue'] } }),
      );
      const played = yield* log.play(service.start(input('elicitation')));
      const [question] = log.sessions().find(asked)?.questions ?? [];
      expect(question?.kind).toBe('question');
      expect(question?.items[0]?.choices.map((one) => one.id)).toEqual([
        'red',
        'blue',
      ]);
      expect(only(played, 'answered')).toHaveLength(1);
      expect(ending(played).status).toBe('completed');
    }).pipe(agent),
  );

  it.effect('a question still open when the run is cancelled expires', () =>
    Effect.gen(function* () {
      const { service, log } = yield* listening;
      const started = yield* service.start(input('permission'));
      yield* firstAsked(log);
      yield* service.cancel(started.session);
      const played = yield* log.played(started);
      const order = types(played);
      expect(order.indexOf('expired')).toBeLessThan(order.indexOf('ended'));
      expect(order).not.toContain('answered');
      expect(ending(played).status).toBe('cancelled');
    }).pipe(agent),
  );

  it.effect('a queued message waits, then begins on its own run', () =>
    Effect.gen(function* () {
      const { service, log } = yield* listening;
      const first = yield* service.start(input('permission'));
      const { request } = yield* firstAsked(log);
      const second = yield* service.send({
        ...input('send'),
        session: first.session,
      });
      expect(second.run).not.toBe(first.run);
      yield* log.until((event) =>
        event.type === 'session' && event.queued === 1 ? true : undefined,
      );
      yield* service.respond(first.session, request, allow);
      expect(types(yield* log.played(second))).toEqual([
        'started',
        'prompted',
        'queued',
        'began',
        'text',
        'ended',
      ]);
      expect((yield* rest(log)).queued).toBe(0);
    }).pipe(agent),
  );

  it.effect('a steer joins the run and gives back its id', () =>
    Effect.gen(function* () {
      const { service, log } = yield* listening;
      const first = yield* service.start(input('permission'));
      const { request } = yield* firstAsked(log);
      const steered = yield* service.send({
        ...input('Also say STEERED.'),
        session: first.session,
        mode: 'steer',
      });
      expect(steered).toEqual(first);
      yield* service.respond(first.session, request, allow);
      yield* log.played(first);
      const runs = new Set(log.records().map((record) => record.run));
      expect([...runs].filter((run) => run !== null)).toEqual([first.run]);
      expect(yield* rest(log)).toMatchObject({ status: 'idle', queued: 0 });
    }).pipe(agent),
  );

  it.effect('one cancel ends the run and the steer it has not taken', () =>
    Effect.gen(function* () {
      const { service, log } = yield* listening;
      const first = yield* service.start(input('permission'));
      yield* firstAsked(log);
      yield* service.send({
        ...input('Also say STEERED.'),
        session: first.session,
        mode: 'steer',
      });
      yield* service.cancel(first.session);
      expect(ending(yield* log.played(first)).status).toBe('cancelled');
      expect(yield* rest(log)).toMatchObject({ status: 'idle', queued: 0 });
      const records = log.records().map(({ data }) => data);
      expect(
        records.filter(
          (data) =>
            data.type === 'steered' ||
            (data.type === 'prompted' && data.prompt === 'Also say STEERED.'),
        ),
      ).toHaveLength(1);
      const ends = records.filter((data) => data.type === 'ended');
      expect(ends.every(({ status }) => status === 'cancelled')).toBe(true);
    }).pipe(agent),
  );

  it.effect('a background command outlives its run as a job', () =>
    Effect.gen(function* () {
      const { service, log } = yield* listening;
      const played = yield* log.play(service.start(input('background')));
      const job = yield* log.until((event) =>
        event.type === 'session' && event.status === 'idle'
          ? event.jobs[0]
          : undefined,
      );
      expect(job).toMatchObject({ kind: 'command', call: expect.any(String) });
      yield* service.stopJob(played.session, job.id);
      yield* rest(log);
      expect(only({ records: log.records() }, 'jobEnded')).toEqual([
        { type: 'jobEnded', job: job.id, status: 'stopped' },
      ]);
    }).pipe(agent),
  );

  it.effect('close ends the run and its questions, and stops the session', () =>
    Effect.gen(function* () {
      const { service, log } = yield* listening;
      const started = yield* service.start(input('permission'));
      yield* firstAsked(log);
      yield* service.close(started.session);
      expect(ending(yield* log.played(started)).status).toBe('cancelled');
      expect(yield* still(log)).toMatchObject({
        status: 'stopped',
        questions: [],
      });
      const again = yield* service.send({
        ...input('send'),
        session: started.session,
      });
      expect(ending(yield* log.played(again)).status).toBe('completed');
      expect((yield* rest(log)).status).toBe('idle');
    }).pipe(agent),
  );

  it.effect('ask answers every question and stays out of events', () =>
    Effect.gen(function* () {
      const { service, log } = yield* listening;
      const titles: Array<string> = [];
      const answer = yield* service.ask({
        ...input('permission'),
        onRequest: (question) =>
          Effect.sync(() => {
            titles.push(question.title);
            return allow;
          }),
      });
      expect(titles).toHaveLength(1);
      expect(answer).toMatchObject({ status: 'completed', text: 'done' });
      yield* still(log);
      expect(log.events).toEqual([]);
    }).pipe(agent),
  );

  it.effect('respond to a question it does not hold fails NoRequest', () =>
    Effect.gen(function* () {
      const { service, log } = yield* listening;
      const { session } = yield* service.start(input('permission'));
      const { request } = yield* firstAsked(log);
      expect(
        yield* Effect.flip(service.respond(session, 'missing', allow)),
      ).toMatchObject({ _tag: 'NoRequest' });
      yield* service.respond(session, request, allow);
      expect(
        yield* Effect.flip(service.respond(session, request, allow)),
      ).toMatchObject({ _tag: 'NoRequest' });
    }).pipe(agent),
  );

  it.effect('a session that is not live has nothing to answer or cancel', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const nobody = { _tag: 'NoSession', session: 'nobody' };
      expect(
        yield* Effect.flip(service.respond('nobody', 'request', allow)),
      ).toMatchObject(nobody);
      expect(yield* Effect.flip(service.cancel('nobody'))).toMatchObject(
        nobody,
      );
    }).pipe(agent),
  );

  it.effect('the Agent names its harness and what it can do', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      expect(service.harness).toBe('claude');
      expect(service.capabilities).toMatchObject({
        elicitation: true,
        fork: 'any',
        jobs: true,
      });
    }).pipe(agent),
  );

  it.effect('status shows Claude installed with its models', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const status = yield* service.status;
      expect(status).toMatchObject({
        installed: true,
        signedIn: true,
        account: 'user@example.com',
        plan: 'max',
      });
      if (!status.installed) return;
      expect(status.models.length).toBeGreaterThan(0);
      expect(status.models.filter((model) => model.default)).toHaveLength(1);
    }).pipe(agent),
  );

  it.effect('an interrupted ask stops the agent', () =>
    Effect.gen(function* () {
      const claude = yield* makeClaude({ recordings });
      const service = yield* makeAgent(claude);
      const waiting = yield* Deferred.make<void>();
      const asking = yield* service
        .ask({
          ...input('permission'),
          onRequest: () =>
            Effect.andThen(Deferred.succeed(waiting, undefined), Effect.never),
        })
        .pipe(Effect.forkChild);
      yield* Deferred.await(waiting);
      yield* Fiber.interrupt(asking);
      expect(yield* claude.live).toEqual([]);
    }).pipe(Effect.scoped),
  );

  it.effect('an ask interrupted at its start leaves nothing running', () =>
    Effect.gen(function* () {
      const claude = yield* makeClaude({ recordings });
      const starting = yield* Deferred.make<void>();
      const slow: ClaudeService = {
        ...claude,
        run: (given) =>
          Stream.unwrap(
            Deferred.succeed(starting, undefined).pipe(
              Effect.andThen(Effect.sleep('1 second')),
              Effect.as(claude.run(given)),
            ),
          ),
      };
      const service = yield* makeAgent(slow);
      const asking = yield* service
        .ask({ ...input('permission'), onRequest: () => Effect.never })
        .pipe(Effect.forkChild);
      yield* Deferred.await(starting);
      yield* Fiber.interrupt(asking);
      for (let round = 0; round < 5; round += 1)
        yield* TestClock.adjust('1 second');
      expect(yield* claude.live).toEqual([]);
    }).pipe(Effect.scoped),
  );

  it.effect('a speed turns Fast mode on or off, and none leaves it', () =>
    Effect.gen(function* () {
      const claude = yield* makeClaude({ recordings });
      const asked: Array<ClaudeOptions['settings']> = [];
      const service = yield* makeAgent({
        ...claude,
        run: (given: Parameters<ClaudeService['run']>[0]) => {
          asked.push(given.options?.settings);
          return claude.run(given);
        },
      });
      for (const speed of ['fast', 'standard', undefined])
        yield* service.start(
          input('create', speed === undefined ? {} : { model: { speed } }),
        );
      expect(asked).toEqual([
        { fastMode: true },
        { fastMode: false },
        undefined,
      ]);
    }).pipe(Effect.scoped),
  );

  it.effect('native adds to setup, and wins by name', () =>
    Effect.gen(function* () {
      const claude = yield* makeClaude({ recordings });
      const options: Array<ClaudeOptions | undefined> = [];
      const watched: ClaudeService = {
        ...claude,
        run: (given) => {
          options.push(given.options);
          return claude.run(given);
        },
      };
      const service = yield* makeAgent(watched);
      yield* service.start(
        input('create', {
          setup: {
            skills: ['/skills/root'],
            mcp: {
              kept: { command: 'kept' },
              both: { command: 'setup' },
              remote: { url: 'https://mcp.test', callTimeout: '1 hour' },
            },
          },
          native: {
            plugins: [{ type: 'local', path: '/native' }],
            mcpServers: { both: { command: 'native' } },
          },
        }),
      );
      expect(options[0]?.permissionMode).toBe('default');
      expect(options[0]?.plugins?.map((plugin) => plugin.path)).toEqual([
        '/skills/root',
        '/native',
      ]);
      expect(options[0]?.mcpServers).toEqual({
        kept: { type: 'stdio', command: 'kept' },
        both: { command: 'native' },
        remote: { type: 'http', url: 'https://mcp.test', timeout: 3_600_000 },
      });
    }).pipe(Effect.scoped),
  );
});

describe('interrupted', () => {
  const session: Session = {
    type: 'session',
    session: 's',
    harness: 'claude',
    status: 'working',
    queued: 1,
    questions: [],
    jobs: [],
  };
  const job = { id: 'j', kind: 'command', title: 'sleep' } as const;

  it('stops a session that was cut off, and says so once', () => {
    const [record, stopped] = interrupted(session, 5);
    expect(record).toMatchObject({
      type: 'record',
      run: null,
      at: 5,
      data: { type: 'interrupted' },
    });
    expect(stopped).toMatchObject({ status: 'stopped', queued: 0 });
    expect(interrupted(stopped as Session, 6)).toEqual([]);
  });

  it('leaves a session at rest alone, unless a job ran in it', () => {
    const idle: Session = { ...session, status: 'idle' };
    expect(interrupted(idle, 5)).toEqual([]);
    expect(interrupted({ ...idle, jobs: [job] }, 5)).toHaveLength(2);
  });
});
