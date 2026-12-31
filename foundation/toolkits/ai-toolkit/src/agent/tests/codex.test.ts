import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';
import type {
  CodexService,
  ForkInput,
  RunInput,
  ServerNotification,
  TurnInput,
} from '../../harness/codex/contract/index.ts';
import {
  answers as recorded,
  makeCodex,
  recordings as recordedRuns,
  type Answers,
  type Recording,
  type Step,
} from '../../harness/codex/fake/index.ts';
import { makeCodex as makeRealCodex } from '../../harness/codex/real/index.ts';
import type { Reply } from '../../projection/index.ts';
import { makeAgent, type StartInput } from '../index.ts';
import {
  ending,
  firstAsked,
  lastText,
  listen,
  only,
  rest,
  types,
  type OnAsked,
} from './kit.ts';

const cwd = '/tmp/agent-codex-fake';
const THREAD = 'thread-recorded';
const TURN = 'turn-recorded';

const where = { threadId: THREAD, turnId: TURN };

const note = (method: string, params: object): Step =>
  ({ method, params: { ...where, ...params } }) as unknown as Step;

const completed = (item: object, threadId = THREAD): Step =>
  note('item/completed', { item, threadId, completedAtMs: 0 });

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
    completed(
      {
        type: 'agentMessage',
        id: 'm2',
        text: 'sub',
        phase: null,
        memoryCitation: null,
        delivery: null,
        questions: null,
      },
      'sub-thread',
    ),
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

interface Calls {
  readonly run: Array<RunInput>;
  readonly fork: Array<ForkInput>;
  readonly turns: Array<TurnInput>;
}

const setup = (onAsked?: OnAsked) =>
  Effect.gen(function* () {
    const codex = yield* makeCodex({
      recordings,
      answers,
      linger: '1 minute',
    });
    const calls: Calls = { run: [], fork: [], turns: [] };
    const watched: CodexService = {
      ...codex,
      run: (given) => {
        calls.run.push(given);
        return codex.run(given);
      },
      fork: (given) => {
        calls.fork.push(given);
        return codex.fork(given);
      },
      send: (given) => {
        calls.turns.push(given.turn);
        return codex.send(given);
      },
    };
    const service = yield* makeAgent(watched);
    return { codex, calls, service, log: yield* listen(service, onAsked) };
  });

const input = (
  prompt: string,
  extra: Partial<StartInput<'codex'>> = {},
): StartInput<'codex'> => ({
  cwd,
  prompt,
  ...extra,
});

const texts = (played: Parameters<typeof only>[0]) =>
  only(played, 'text').map(({ agent, channel, text }) => ({
    agent,
    channel,
    text,
  }));

const choose = (choice: string): Reply => ({
  decision: { choices: [choice] },
});

const threadOf = ({ run }: Calls) => run.at(-1)?.thread;

const turnOf = ({ run }: Calls) => run.at(-1)?.turn;

describe('the Agent over the fake Codex', () => {
  it.effect('a run is started, prompted, its text, then ended', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const played = yield* log.play(service.start(input('create')));
      expect(types(played)).toEqual(['started', 'prompted', 'text', 'ended']);
      expect(played.records[0]).toMatchObject({
        harness: 'codex',
        version: '0.164.0',
      });
      expect(texts(played)).toEqual([
        { channel: 'text', agent: null, text: 'one' },
      ]);
      expect(ending(played)).toEqual({
        type: 'ended',
        status: 'completed',
        at: expect.any(String),
      });
      expect(
        only(played, 'raw').some(({ record }) =>
          (record as ServerNotification).method.endsWith('elta'),
        ),
      ).toBe(false);
    }).pipe(Effect.scoped),
  );

  it.effect('text is joined per block, by channel and agent', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const played = yield* log.play(service.start(input('reasoning')));
      expect(texts(played)).toEqual([
        { channel: 'reasoning', agent: null, text: 'thinking' },
        { channel: 'text', agent: null, text: 'apple' },
        { channel: 'text', agent: 'sub-thread', text: 'sub' },
      ]);
      expect(lastText(played)).toBe('apple');
    }).pipe(Effect.scoped),
  );

  it.effect('a prompt, images, model and effort become the turn', () =>
    Effect.gen(function* () {
      const { calls, service } = yield* setup();
      yield* service.start(
        input('create', {
          images: [{ mediaType: 'image/png', data: 'AAAA' }],
          model: { id: 'gpt-6-luna', effort: 'low' },
        }),
      );
      expect(turnOf(calls)).toMatchObject({
        input: [
          { type: 'text', text: 'create', text_elements: [] },
          { type: 'image', url: 'data:image/png;base64,AAAA' },
        ],
        model: 'gpt-6-luna',
        effort: 'low',
      });
    }).pipe(Effect.scoped),
  );

  it.effect('a speed is the tier of that turn, and none asks for none', () =>
    Effect.gen(function* () {
      const { calls, service } = yield* setup();
      const asked = [];
      for (const speed of ['priority', 'standard', undefined]) {
        yield* service.start(
          input('create', speed === undefined ? {} : { model: { speed } }),
        );
        asked.push(turnOf(calls)?.serviceTier);
      }
      expect(asked).toEqual(['priority', 'default', undefined]);
    }).pipe(Effect.scoped),
  );

  it.effect('each level sets the sandbox, approvals and reviewer', () =>
    Effect.gen(function* () {
      const { calls, service } = yield* setup();
      const seen: Array<unknown> = [];
      const levels = [undefined, 'ask', 'edits', 'auto', 'full'] as const;
      for (const level of levels) {
        yield* service.start(
          input('create', level === undefined ? {} : { policy: { level } }),
        );
        const thread = threadOf(calls);
        seen.push([
          thread?.sandbox,
          thread?.approvalPolicy,
          thread?.approvalsReviewer,
        ]);
      }
      expect(seen).toEqual([
        ['read-only', 'untrusted', 'user'],
        ['read-only', 'untrusted', 'user'],
        ['workspace-write', 'on-request', 'user'],
        ['workspace-write', 'on-request', 'auto_review'],
        ['danger-full-access', 'never', 'user'],
      ]);
    }).pipe(Effect.scoped),
  );

  it.effect('plan is a plan collaboration mode on the turn', () =>
    Effect.gen(function* () {
      const { calls, service } = yield* setup();
      yield* service.start(
        input('create', {
          policy: { level: 'ask', plan: true },
          model: { effort: 'high' },
        }),
      );
      expect(turnOf(calls)?.collaborationMode).toEqual({
        mode: 'plan',
        settings: {
          model: 'gpt-recorded',
          reasoning_effort: 'high',
          developer_instructions: null,
        },
      });
    }).pipe(Effect.scoped),
  );

  it.effect('a send names every setting, so what is left out resets', () =>
    Effect.gen(function* () {
      const { calls, service, log } = yield* setup();
      const { session } = yield* log.play(
        service.start(
          input('create', { policy: { level: 'full', plan: true } }),
        ),
      );
      yield* log.play(
        service.send({
          ...input('create', {
            policy: { level: 'edits' },
            model: { id: 'gpt-6-luna', effort: 'low' },
          }),
          session,
        }),
      );
      yield* log.play(service.send({ ...input('create'), session }));
      expect(calls.turns).toMatchObject([
        {
          model: 'gpt-6-luna',
          effort: 'low',
          approvalPolicy: 'on-request',
          collaborationMode: {
            mode: 'default',
            settings: { model: 'gpt-6-luna', reasoning_effort: 'low' },
          },
        },
        {
          model: 'gpt-recorded',
          approvalPolicy: 'untrusted',
          sandboxPolicy: { type: 'readOnly' },
          collaborationMode: {
            mode: 'default',
            settings: { model: 'gpt-recorded' },
          },
        },
      ]);
    }).pipe(Effect.scoped),
  );

  it.effect('a clean setup turns off the user MCP servers and skills', () =>
    Effect.gen(function* () {
      const { calls, service } = yield* setup();
      yield* service.start(
        input('create', {
          setup: {
            defaults: 'none',
            skills: ['/skills/root'],
            mcp: {
              fixture: { command: 'node', args: ['mcp.mjs'] },
              remote: {
                url: 'https://mcp.test',
                headers: { a: 'b' },
                callTimeout: '1 hour',
              },
            },
            instructions: 'Be brief.',
          },
        }),
      );
      const thread = threadOf(calls);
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
          tool_timeout_sec: 3600,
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
    }).pipe(Effect.scoped),
  );

  it.effect('native config adds to the config of setup', () =>
    Effect.gen(function* () {
      const { calls, service } = yield* setup();
      yield* service.start(
        input('create', {
          setup: { mcp: { fixture: { command: 'node' } } },
          native: { thread: { config: { 'features.apps': false } } },
        }),
      );
      expect(threadOf(calls)?.config).toEqual({
        'mcp_servers.fixture': { command: 'node' },
        'features.apps': false,
      });
    }).pipe(Effect.scoped),
  );

  it.effect('a command approval waits for respond, then is answered', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup(() =>
        Effect.succeed(choose('accept')),
      );
      const played = yield* log.play(service.start(input('approval')));
      const question = yield* firstAsked(log);
      expect(question).toMatchObject({ kind: 'approval', request: '0' });
      expect(question.items[0]?.choices.map((choice) => choice.id)).toEqual([
        'accept',
        'acceptForSession',
        'acceptWithExecpolicyAmendment',
        'decline',
        'cancel',
      ]);
      expect(only(played, 'answered')).toHaveLength(1);
      expect(only(played, 'expired')).toEqual([]);
      expect(ending(played).status).toBe('completed');
    }).pipe(Effect.scoped),
  );

  it.effect('an MCP tool call is an approval, then the server question', () =>
    Effect.gen(function* () {
      const { service } = yield* setup();
      const choices: Array<ReadonlyArray<string>> = [];
      const answer = yield* service.ask({
        ...input('elicitation'),
        onRequest: (question) => {
          choices.push(
            question.items[0]?.choices.map((choice) => choice.id) ?? [],
          );
          return Effect.succeed(
            question.kind === 'approval'
              ? choose('acceptForSession')
              : { colour: { choices: ['blue'] } },
          );
        },
      });
      expect(answer).toMatchObject({ status: 'completed', text: 'blue' });
      expect(choices).toEqual([
        ['accept', 'acceptForSession', 'decline'],
        ['red', 'blue'],
      ]);
    }).pipe(Effect.scoped),
  );

  it.effect('a question still open when the run is cancelled expires', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const started = yield* service.start(input('approval'));
      yield* firstAsked(log);
      yield* service.cancel(started.session);
      const played = yield* log.played(started);
      const order = types(played);
      expect(order.indexOf('expired')).toBeLessThan(order.indexOf('ended'));
      expect(ending(played).status).toBe('cancelled');
    }).pipe(Effect.scoped),
  );

  it.effect('send goes on in the session, fork from where a reply ended', () =>
    Effect.gen(function* () {
      const { calls, service, log } = yield* setup();
      const first = yield* log.play(service.start(input('create')));
      const { session } = first;
      const sent = yield* log.play(
        service.send({ ...input('create'), session }),
      );
      expect(sent.session).toBe(session);
      expect(lastText(sent)).toBe('one');
      const { at = '' } = ending(first);
      const forked = yield* log.play(
        service.fork({ ...input('create'), session, at }),
      );
      expect(forked.session).not.toBe(session);
      expect(calls.fork[0]?.thread?.lastTurnId).toBe(at);
    }).pipe(Effect.scoped),
  );

  it.effect('a steer joins the run and is steered', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const first = yield* service.start(input('approval'));
      const { request } = yield* firstAsked(log);
      const steered = yield* service.send({
        ...input('Also say STEERED.'),
        session: first.session,
        mode: 'steer',
      });
      expect(steered).toEqual(first);
      yield* service.respond(first.session, request, choose('accept'));
      const played = yield* log.played(first);
      expect(only(played, 'steered')).toHaveLength(1);
      expect(only(played, 'prompted')).toHaveLength(1);
    }).pipe(Effect.scoped),
  );

  it.effect('a steer Codex refuses is a run of its own', () =>
    Effect.gen(function* () {
      const codex = yield* makeCodex({ recordings, answers });
      const refusing: CodexService = {
        ...codex,
        send: (given) => codex.send({ ...given, mode: 'queue' }),
      };
      const service = yield* makeAgent(refusing);
      const log = yield* listen(service);
      const first = yield* service.start(input('approval'));
      yield* firstAsked(log);
      const second = yield* service.send({
        ...input('create'),
        session: first.session,
        mode: 'steer',
      });
      expect(second.run).not.toBe(first.run);
      yield* service.cancel(first.session);
      expect(ending(yield* log.played(first)).status).toBe('cancelled');
      expect(types(yield* log.played(second))).toEqual([
        'started',
        'prompted',
        'queued',
        'began',
        'text',
        'ended',
      ]);
    }).pipe(Effect.scoped),
  );

  it.effect('a background command outlives its run, until it is stopped', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const { session } = yield* log.play(service.start(input('background')));
      const job = yield* log.until((event) =>
        event.type === 'session' && event.status === 'idle'
          ? event.jobs[0]
          : undefined,
      );
      expect(job).toMatchObject({ kind: 'command', call: job.id });
      yield* service.stopJob(session, job.id);
      yield* rest(log);
      expect(only({ records: log.records() }, 'jobEnded')).toEqual([
        { type: 'jobEnded', job: job.id, status: 'stopped' },
      ]);
    }).pipe(Effect.scoped),
  );

  it.effect('a crash ends the run failed and stops the session', () =>
    Effect.gen(function* () {
      const approval = recordedRuns['approval'];
      if (approval === undefined) throw new Error('No approval recording');
      const upTo = approval.messages.findIndex((step) => 'id' in step);
      const dying: Recording = {
        ...approval,
        messages: [...approval.messages.slice(0, upTo + 1), { exit: 'boom' }],
      };
      const service = yield* Effect.flatMap(
        makeCodex({ recordings: { dying }, answers }),
        makeAgent,
      );
      const log = yield* listen(service);
      const played = yield* log.play(service.start(input('dying')));
      expect(only(played, 'expired')).toHaveLength(1);
      expect(ending(played)).toMatchObject({
        status: 'failed',
        error: expect.stringContaining('boom'),
      });
      const stopped = yield* log.until((event) =>
        event.type === 'session' && event.status === 'stopped'
          ? event
          : undefined,
      );
      expect(stopped).toMatchObject({
        questions: [],
        error: expect.stringContaining('boom'),
      });
    }).pipe(Effect.scoped),
  );

  it.effect('Codex can do everything the Agent asks of it', () =>
    Effect.gen(function* () {
      const { service } = yield* setup();
      expect(service.harness).toBe('codex');
      expect(service.capabilities).toEqual({
        steer: true,
        fork: 'any',
        jobs: true,
        always: true,
        elicitation: true,
        plan: true,
        levels: ['ask', 'edits', 'auto', 'full'],
        clean: { settings: false, skills: true, mcp: true },
      });
    }).pipe(Effect.scoped),
  );

  it.live('status tells Codex that is missing from Codex that stops', () =>
    Effect.gen(function* () {
      const asked = (command: string) =>
        makeRealCodex({ command }).pipe(
          Effect.flatMap(makeAgent),
          Effect.flatMap(({ status }) => status),
        );
      expect(yield* asked('codex-not-installed-for-this-test')).toEqual({
        installed: false,
      });
      expect(yield* Effect.flip(asked('false'))).toMatchObject({
        _tag: 'Failed',
      });
    }).pipe(Effect.scoped),
  );

  it.effect('status shows Codex installed with its models', () =>
    Effect.gen(function* () {
      const { service } = yield* setup();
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
    }).pipe(Effect.scoped),
  );
});
