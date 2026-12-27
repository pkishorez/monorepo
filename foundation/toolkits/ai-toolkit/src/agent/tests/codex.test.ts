import { describe, expect, it } from '@effect/vitest';
import { Deferred, Effect, Fiber, Layer, Stream } from 'effect';
import {
  type CodexService,
  type ForkInput,
  type RunInput as CodexRunInput,
  type ServerNotification,
  type TurnInput,
} from '../../harness/codex/contract/index.ts';
import {
  answers as recorded,
  makeCodex,
  recordings as recordedRuns,
  type Answers,
  type Recording,
  type Step,
} from '../../harness/codex/fake/index.ts';
import {
  Agent,
  makeAgent,
  type Entry,
  type Event,
  type Request,
  type RunInput,
} from '../index.ts';

const cwd = '/tmp/agent-codex-fake';
const THREAD = 'thread-recorded';
const TURN = 'turn-recorded';

const where = { threadId: THREAD, turnId: TURN };

const note = (method: string, params: object): Step =>
  ({ method, params: { ...where, ...params } }) as unknown as Step;

const completed = (item: object): Step =>
  note('item/completed', { item, completedAtMs: 0 });

const ended: Step = {
  method: 'turn/completed',
  params: {
    threadId: THREAD,
    turn: {
      id: TURN,
      rootTurnId: TURN,
      items: [],
      itemsView: 'notLoaded',
      status: 'completed',
      error: null,
      startedAt: null,
      completedAt: null,
      durationMs: null,
    },
  },
} as unknown as Step;

const message = (id: string, text: string): Step =>
  completed({
    type: 'agentMessage',
    id,
    text,
    phase: 'final_answer',
    memoryCitation: null,
    delivery: null,
    questions: null,
  });

const recording = (messages: ReadonlyArray<Step>): Recording => ({
  thread: THREAD,
  turn: TURN,
  messages,
});

const elicitation = (id: number, meta: unknown, schema: object): Step =>
  ({
    method: 'mcpServer/elicitation/request',
    id,
    params: {
      ...where,
      serverName: 'fixture',
      mode: 'form',
      _meta: meta,
      message: meta === null ? 'Pick a colour' : 'Allow pick_colour?',
      requestedSchema: schema,
    },
  }) as unknown as Step;

const recordings: Readonly<Record<string, Recording>> = {
  ...recordedRuns,
  reasoning: recording([
    note('item/reasoning/summaryTextDelta', {
      itemId: 'r1',
      delta: 'think',
      summaryIndex: 0,
    }),
    note('item/reasoning/summaryTextDelta', {
      itemId: 'r1',
      delta: 'ing',
      summaryIndex: 0,
    }),
    completed({
      type: 'reasoning',
      id: 'r1',
      summary: ['thinking'],
      content: [],
    }),
    note('item/agentMessage/delta', { itemId: 'm1', delta: 'ap' }),
    note('item/commandExecution/outputDelta', { itemId: 'c1', delta: 'x' }),
    note('item/agentMessage/delta', { itemId: 'm1', delta: 'ple' }),
    message('m1', 'apple'),
    note('item/agentMessage/delta', {
      threadId: 'sub-thread',
      itemId: 'm2',
      delta: 'sub',
    }),
    completed({
      type: 'agentMessage',
      id: 'm2',
      text: 'sub',
      phase: null,
      memoryCitation: null,
      delivery: null,
      questions: null,
    }),
    ended,
  ]),
  elicitation: recording([
    elicitation(
      5,
      { codex_approval_kind: 'mcp_tool_call', persist: ['session', 'always'] },
      { type: 'object', properties: {} },
    ),
    elicitation(6, null, {
      type: 'object',
      properties: { colour: { type: 'string', enum: ['red', 'blue'] } },
      required: ['colour'],
    }),
    message('m1', 'blue'),
    ended,
  ]),
};

const answers: Answers = {
  ...recorded,
  'config/read': {
    ...recorded['config/read'],
    config: {
      ...recorded['config/read']?.config,
      model: 'gpt-recorded',
      mcp_servers: { node_repl: { command: 'node' } },
    },
  } as never,
};

const calls = {
  run: [] as Array<CodexRunInput>,
  fork: [] as Array<ForkInput>,
};

const spied = Layer.effect(
  Agent,
  Effect.gen(function* () {
    const service = yield* makeCodex({
      recordings,
      answers,
      linger: '1 minute',
    });
    const watched: CodexService = {
      ...service,
      run: (input) => {
        calls.run.push(input);
        return service.run(input);
      },
      fork: (input) => {
        calls.fork.push(input);
        return service.fork(input);
      },
    };
    return yield* makeAgent(watched);
  }),
);

const agent = Effect.provide(spied);

const input = (
  prompt: string,
  extra: Partial<RunInput<'codex'>> = {},
): RunInput<'codex'> => ({
  cwd,
  prompt,
  ...extra,
});

const collect = <E>(stream: Stream.Stream<Entry, E>) =>
  Effect.map(Stream.runCollect(stream), (entries) => [...entries]);

const events = (entries: ReadonlyArray<Entry>): ReadonlyArray<Event> =>
  entries.map((entry) => entry.event);

const tags = (entries: ReadonlyArray<Entry>) =>
  events(entries)
    .map((event) => event._tag)
    .filter((tag) => tag !== 'Record');

const texts = (entries: ReadonlyArray<Entry>) =>
  events(entries).flatMap((event) =>
    event._tag === 'Text'
      ? [{ channel: event.channel, agent: event.agent, text: event.text }]
      : [],
  );

const endOf = (entries: ReadonlyArray<Entry>) => {
  const last = entries.at(-1)?.event;
  if (last?._tag !== 'Ended') throw new Error('No Ended last');
  return last;
};

const records = (entries: ReadonlyArray<Entry>) =>
  events(entries).flatMap((event) =>
    event._tag === 'Record' ? [event.record as ServerNotification] : [],
  );

const requests = (entries: ReadonlyArray<Entry>): ReadonlyArray<Request> =>
  events(entries).flatMap((event) =>
    event._tag === 'Requested' ? [event.request] : [],
  );

const lastRun = () => {
  const found = calls.run.at(-1);
  if (found === undefined) throw new Error('No run');
  return found;
};

describe('the Agent over the fake Codex', () => {
  it.effect('a Run is Started, Prompted, its Text, then Ended', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(service.run(input('create')));
      expect(tags(entries)).toEqual(['Started', 'Prompted', 'Text', 'Ended']);
      expect(entries.every((entry) => entry.harness === 'codex')).toBe(true);
      expect(texts(entries)).toEqual([
        { channel: 'text', agent: null, text: 'one' },
      ]);
      const end = endOf(entries);
      expect(end.status).toBe('completed');
      expect(end.text).toBe('one');
      expect(end.at).toBeDefined();
      expect(end.native).toEqual({
        status: 'completed',
        at: end.at,
        result: 'one',
      });
      expect(
        records(entries).some((record) => record.method.endsWith('Delta')),
      ).toBe(false);
    }).pipe(agent),
  );

  it.effect('deltas batch per block, by channel and agent', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(service.run(input('reasoning')));
      expect(texts(entries)).toEqual([
        { channel: 'reasoning', agent: null, text: 'thinking' },
        { channel: 'text', agent: null, text: 'apple' },
        { channel: 'text', agent: 'sub-thread', text: 'sub' },
      ]);
      expect(tags(entries)).not.toContain('Drift');
      expect(endOf(entries).text).toBe('apple');
    }).pipe(agent),
  );

  it.effect('raw keeps every delta as a record and adds no Text', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(input('reasoning', { stream: 'raw' })),
      );
      expect(texts(entries)).toEqual([]);
      expect(
        records(entries).filter((record) => record.method.endsWith('elta')),
      ).toHaveLength(6);
      expect(endOf(entries).text).toBe('apple');
    }).pipe(agent),
  );

  it.effect('a prompt and images become the turn input', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      yield* collect(
        service.run(
          input('create', {
            images: [{ mediaType: 'image/png', data: 'AAAA' }],
            model: { id: 'gpt-6-luna', effort: 'low' },
          }),
        ),
      );
      const { turn } = lastRun();
      expect(turn.input).toEqual([
        { type: 'text', text: 'create', text_elements: [] },
        { type: 'image', url: 'data:image/png;base64,AAAA' },
      ]);
      expect(turn.model).toBe('gpt-6-luna');
      expect(turn.effort).toBe('low');
    }).pipe(agent),
  );

  it.effect('each level sets the sandbox, approvals and reviewer', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const seen: Array<unknown> = [];
      for (const level of ['ask', 'edits', 'auto', 'full'] as const) {
        yield* collect(service.run(input('create', { policy: { level } })));
        const { thread } = lastRun();
        seen.push([
          thread?.sandbox,
          thread?.approvalPolicy,
          thread?.approvalsReviewer,
        ]);
      }
      expect(seen).toEqual([
        ['read-only', 'untrusted', 'user'],
        ['workspace-write', 'on-request', 'user'],
        ['workspace-write', 'on-request', 'auto_review'],
        ['danger-full-access', 'never', 'user'],
      ]);
    }).pipe(agent),
  );

  it.effect('plan is a plan collaboration mode on the turn', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      yield* collect(
        service.run(
          input('create', {
            policy: { level: 'ask', plan: true },
            model: { effort: 'high' },
          }),
        ),
      );
      expect(lastRun().turn.collaborationMode).toEqual({
        mode: 'plan',
        settings: {
          model: 'gpt-recorded',
          reasoning_effort: 'high',
          developer_instructions: null,
        },
      });
    }).pipe(agent),
  );

  it.effect('a clean setup turns off the user MCP servers and skills', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      yield* collect(
        service.run(
          input('create', {
            setup: {
              defaults: 'none',
              skills: ['/skills/root'],
              mcp: {
                fixture: { command: 'node', args: ['mcp.mjs'] },
                remote: { url: 'https://mcp.test', headers: { a: 'b' } },
              },
              instructions: 'Be brief.',
            },
          }),
        ),
      );
      const { thread } = lastRun();
      const config = thread?.config ?? {};
      expect(config).toMatchObject({
        'features.apps': false,
        'features.hooks': false,
        'skills.bundled.enabled': false,
        'mcp_servers.node_repl.enabled': false,
        'mcp_servers.fixture': { command: 'node', args: ['mcp.mjs'] },
        'mcp_servers.remote': {
          url: 'https://mcp.test',
          http_headers: { a: 'b' },
        },
      });
      const skills = config['skills.config'] as unknown as ReadonlyArray<{
        enabled: boolean;
      }>;
      expect(skills.length).toBeGreaterThan(0);
      expect(skills.every((skill) => !skill.enabled)).toBe(true);
      expect(thread?.developerInstructions).toBe('Be brief.');
      expect(thread?.selectedCapabilityRoots).toEqual([
        {
          id: 'skills-0',
          location: {
            type: 'environment',
            environmentId: 'local',
            path: '/skills/root',
          },
        },
      ]);
    }).pipe(agent),
  );

  it.effect('a command approval waits for respond, then is Answered', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(input('approval')).pipe(
          Stream.tap((entry) =>
            entry.event._tag === 'Requested'
              ? service.respond(entry.session, entry.event.request.id, {
                  decision: { choices: ['accept'] },
                })
              : Effect.void,
          ),
        ),
      );
      const [request] = requests(entries);
      expect(request?.kind).toBe('approval');
      expect(request?.id).toBe('0');
      expect(request?.items[0]?.choices.map((choice) => choice.id)).toEqual([
        'accept',
        'acceptForSession',
        'acceptWithExecpolicyAmendment',
        'decline',
        'cancel',
      ]);
      expect(tags(entries)).toContain('Answered');
      expect(tags(entries)).not.toContain('Expired');
      expect(endOf(entries).status).toBe('completed');
    }).pipe(agent),
  );

  it.effect('an MCP tool call is an approval, then the server question', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const answer = yield* service.ask({
        ...input('elicitation'),
        onRequest: (request) =>
          Effect.succeed(
            request.kind === 'approval'
              ? { decision: { choices: ['acceptForSession'] } }
              : { colour: { choices: ['blue'] } },
          ),
      });
      expect(answer).toMatchObject({ status: 'completed', text: 'blue' });
    }).pipe(agent),
  );

  it.effect('the tool approval offers this session, never always', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service
          .run(input('elicitation'))
          .pipe(
            Stream.tap((entry) =>
              entry.event._tag === 'Requested'
                ? service.respond(
                    entry.session,
                    entry.event.request.id,
                    entry.event.request.kind === 'approval'
                      ? { decision: { choices: ['accept'] } }
                      : { colour: { choices: ['red'] } },
                  )
                : Effect.void,
            ),
          ),
      );
      const [approval, question] = requests(entries);
      expect(approval?.items[0]?.choices.map((choice) => choice.id)).toEqual([
        'accept',
        'acceptForSession',
        'decline',
      ]);
      expect(question?.kind).toBe('question');
      expect(question?.items[0]?.choices.map((choice) => choice.id)).toEqual([
        'red',
        'blue',
      ]);
    }).pipe(agent),
  );

  it.effect('a request still open when the Run is cancelled is Expired', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const fiber = yield* collect(
        service
          .run(input('approval'))
          .pipe(
            Stream.tap((entry) =>
              entry.event._tag === 'Requested'
                ? service.cancel(entry.session)
                : Effect.void,
            ),
          ),
      ).pipe(Effect.forkChild);
      const entries = yield* Fiber.join(fiber);
      const order = tags(entries);
      expect(order.indexOf('Expired')).toBeLessThan(order.indexOf('Ended'));
      expect(endOf(entries).status).toBe('cancelled');
    }).pipe(agent),
  );

  it.effect('send goes on the same session, fork from where it ended', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const first = yield* collect(service.run(input('create')));
      const session = first[0]?.session ?? '';
      const sent = yield* collect(
        service.send({ ...input('create'), session }),
      );
      expect(sent[0]?.session).toBe(session);
      expect(endOf(sent).text).toBe('one');
      const at = endOf(first).at;
      const forked = yield* collect(
        service.fork({ ...input('create'), session, ...(at ? { at } : {}) }),
      );
      expect(forked[0]?.session).not.toBe(session);
      expect(calls.fork.at(-1)?.thread?.lastTurnId).toBe(at);
    }).pipe(agent),
  );

  it.effect('a steer joins the Run and is Steered', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(input('steer')).pipe(
          Stream.tap((entry) =>
            entry.event._tag === 'Started'
              ? service
                  .send({
                    ...input('Also say STEERED.'),
                    session: entry.session,
                    mode: 'steer',
                  })
                  .pipe(Stream.runDrain, Effect.forkChild, Effect.asVoid)
              : Effect.void,
          ),
        ),
      );
      expect(tags(entries)).toContain('Steered');
      expect(endOf(entries).status).toBe('completed');
    }).pipe(agent),
  );

  it.effect('Codex can do everything the Agent asks of it', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      expect(service.harness).toBe('codex');
      expect(service.capabilities).toEqual({
        steer: true,
        fork: true,
        always: true,
        elicitation: true,
        plan: true,
        levels: ['ask', 'edits', 'auto', 'full'],
        clean: { settings: false, skills: true, mcp: true },
      });
    }).pipe(agent),
  );

  it.effect('status shows Codex installed with its models', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const status = yield* service.status;
      expect(status).toMatchObject({
        installed: true,
        version: '0.164.0',
        signedIn: true,
        plan: 'plus',
      });
      if (!status.installed) return;
      expect(status.models.find((model) => model.default)?.id).toBe(
        'gpt-6.1-terra',
      );
    }).pipe(agent),
  );

  it.effect('a steer Codex refuses is a Run of its own', () =>
    Effect.gen(function* () {
      const codex = yield* makeCodex({ recordings, answers });
      const refusing: CodexService = {
        ...codex,
        send: (given) => codex.send({ ...given, mode: 'queue' }),
      };
      const service = yield* makeAgent(refusing);
      const asked = yield* Deferred.make<string>();
      const first = yield* collect(
        service
          .run(input('approval'))
          .pipe(
            Stream.tap((entry) =>
              entry.event._tag === 'Requested'
                ? Deferred.succeed(asked, entry.session)
                : Effect.void,
            ),
          ),
      ).pipe(Effect.forkChild);
      const session = yield* Deferred.await(asked);
      const steered = yield* collect(
        service
          .send({ ...input('approval'), session, mode: 'steer' })
          .pipe(
            Stream.tap((entry) =>
              entry.event._tag === 'Queued' || entry.event._tag === 'Requested'
                ? service.cancel(session)
                : Effect.void,
            ),
          ),
      );
      expect(tags(yield* Fiber.join(first)).at(-1)).toBe('Ended');
      expect(tags(steered)).toEqual([
        'Started',
        'Prompted',
        'Queued',
        'Text',
        'Requested',
        'Expired',
        'Ended',
      ]);
    }).pipe(Effect.scoped),
  );

  it.effect('a send without plan leaves plan mode, model and effort kept', () =>
    Effect.gen(function* () {
      const codex = yield* makeCodex({ recordings, answers });
      const turns: Array<TurnInput> = [];
      const start = answers['thread/start'];
      if (start === undefined) throw new Error('No thread/start answer');
      const thread = {
        ...start.thread,
        model: 'gpt-thread',
        reasoningEffort: 'high',
      } as const;
      const watched: CodexService = {
        ...codex,
        read: () => Effect.succeed({ thread, readState: null }),
        send: (given) => {
          turns.push(given.turn);
          return codex.send(given);
        },
      };
      const service = yield* makeAgent(watched);
      const send = (extra: Partial<RunInput<'codex'>>) =>
        collect(
          service.send({
            ...input('create', extra),
            session: crypto.randomUUID(),
          }),
        );
      yield* send({ policy: { level: 'edits' } });
      yield* send({});
      expect(turns.map((turn) => turn.collaborationMode)).toEqual([
        {
          mode: 'default',
          settings: {
            model: 'gpt-thread',
            reasoning_effort: 'high',
            developer_instructions: null,
          },
        },
        undefined,
      ]);
    }).pipe(Effect.scoped),
  );

  it.effect('native config adds to the config of setup', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      yield* collect(
        service.run(
          input('create', {
            setup: { mcp: { fixture: { command: 'node' } } },
            native: { thread: { config: { 'features.apps': false } } },
          }),
        ),
      );
      expect(lastRun().thread?.config).toEqual({
        'mcp_servers.fixture': { command: 'node' },
        'features.apps': false,
      });
    }).pipe(agent),
  );
});
