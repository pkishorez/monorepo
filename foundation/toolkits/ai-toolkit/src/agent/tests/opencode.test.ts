import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';
import type {
  Answer,
  Event,
  ForkInput,
  OpenCodeService,
  RunInput,
  SessionID,
} from '../../harness/opencode/contract/index.ts';
import { makeOpenCode } from '../../harness/opencode/fake/index.ts';
import type { Reply } from '../../projection/index.ts';
import { makeAgent, type AgentError, type StartInput } from '../index.ts';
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

const cwd = '/tmp/opencode-e2e';

const setup = (onAsked?: OnAsked, clean = false) =>
  Effect.gen(function* () {
    const opencode = yield* makeOpenCode({
      linger: '1 minute',
      ...(clean ? { defaults: 'none' as const } : {}),
    });
    const calls = {
      created: [] as Array<RunInput>,
      forked: [] as Array<ForkInput>,
      answered: [] as Array<Answer>,
      changed: [] as Array<unknown>,
      served: new Set<{ readonly name: string; readonly server: unknown }>(),
    };
    let now = yield* opencode.session({ sessionID: 'any' as SessionID });
    const change = (next: Partial<typeof now>) =>
      Effect.sync(() => {
        calls.changed.push(next);
        now = { ...now, ...next };
      });
    const watched: OpenCodeService = {
      ...opencode,
      run: (given) => {
        calls.created.push(given);
        now = { ...now, permissions: given.options?.permissions ?? [] };
        return opencode.run(given);
      },
      fork: (given) => {
        calls.forked.push(given);
        return opencode.fork(given);
      },
      respond: (id, request, answer) => {
        calls.answered.push(answer);
        return opencode.respond(id, request, answer);
      },
      session: () => Effect.sync(() => now),
      update: ({ permissions = [] }) => change({ permissions }),
      switchModel: ({ model }) => change({ model }),
      switchAgent: ({ agent }) => change({ agent }),
      addMcp: ({ name, server }) =>
        Effect.asVoid(
          Effect.acquireRelease(
            Effect.sync(() => {
              const held = { name, server };
              calls.served.add(held);
              return held;
            }),
            (held) => Effect.sync(() => calls.served.delete(held)),
          ),
        ),
    };
    const service = yield* makeAgent(watched);
    return {
      calls,
      service,
      log: yield* listen(service, onAsked),
      changes: () => calls.changed.splice(0),
      add: (rule: NonNullable<typeof now.permissions>[number]) => {
        now = { ...now, permissions: [...(now.permissions ?? []), rule] };
      },
    };
  });

const input = (
  prompt: string,
  extra: Partial<StartInput<'opencode'>> = {},
): StartInput<'opencode'> => ({
  cwd,
  prompt,
  ...extra,
});

const answering = (reply: Reply) => setup(() => Effect.succeed(reply));

const choose = (choice: string, text?: string): Reply => ({
  decision: { choices: [choice], ...(text === undefined ? {} : { text }) },
});

const messageOf = (error: AgentError): string =>
  error._tag === 'Failed' ? error.message : error._tag;

const NO_SERVERS = { action: 'mcp-*', resource: '*', effect: 'deny' };

const ASK = [
  { action: 'shell', resource: '*', effect: 'ask' },
  { action: 'edit', resource: '*', effect: 'ask' },
  { action: 'external_directory', resource: '*', effect: 'ask' },
  NO_SERVERS,
];

const FULL = [{ action: '*', resource: '*', effect: 'allow' }, NO_SERVERS];

describe('the Agent over the fake OpenCode', () => {
  it.effect('a run is started, prompted, its text, then ended', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const played = yield* log.play(service.start(input('create')));
      expect(types(played)).toEqual(['started', 'prompted', 'text', 'ended']);
      expect(played.records[0]).toMatchObject({
        harness: 'opencode',
        version: expect.any(String),
      });
      expect(only(played, 'text')).toMatchObject([
        { offset: 0, text: 'hi', channel: 'text', agent: null },
      ]);
      const raw = only(played, 'raw').map(
        ({ record }) => (record as Event).type,
      );
      expect(raw).not.toContain('session.text.delta');
      expect(raw).toContain('session.text.ended');
      const { at = '', status } = ending(played);
      expect(status).toBe('completed');
      expect(only(played, 'text')[0]?.block).toBe(`${at}:0`);
    }).pipe(Effect.scoped),
  );

  it.effect('a permission is asked, then answered once', () =>
    Effect.gen(function* () {
      const { calls, service, log } = yield* answering(choose('allow'));
      const played = yield* log.play(service.start(input('permission')));
      expect(yield* firstAsked(log)).toMatchObject({
        kind: 'approval',
        title: 'Run echo hi?',
        call: expect.any(String),
        items: [
          { choices: [{ id: 'allow' }, { id: 'always' }, { id: 'deny' }] },
        ],
      });
      expect(only(played, 'answered')).toHaveLength(1);
      expect(only(played, 'expired')).toEqual([]);
      expect(calls.answered).toEqual([{ decision: 'once' }]);
      expect(calls.changed).toEqual([]);
      expect(ending(played).status).toBe('completed');
    }).pipe(Effect.scoped),
  );

  it.effect('a deny rejects with the feedback', () =>
    Effect.gen(function* () {
      const { calls, service, log } = yield* answering(
        choose('deny', 'not now'),
      );
      yield* log.play(service.start(input('permission')));
      expect(calls.answered).toEqual([
        { decision: 'reject', message: 'not now' },
      ]);
    }).pipe(Effect.scoped),
  );

  it.effect('always is once, then a rule on the session', () =>
    Effect.gen(function* () {
      const { calls, service, log } = yield* answering(choose('always'));
      const played = yield* log.play(service.start(input('permission')));
      expect(calls.answered).toEqual([{ decision: 'once' }]);
      expect(calls.changed).toEqual([
        {
          permissions: [
            ...ASK,
            { action: 'shell', resource: 'echo *', effect: 'allow' },
          ],
        },
      ]);
      expect(only(played, 'answered')).toHaveLength(1);
      expect(ending(played).status).toBe('completed');
    }).pipe(Effect.scoped),
  );

  it.effect('cancel expires the open question and ends cancelled', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const started = yield* service.start(input('permission'));
      yield* firstAsked(log);
      yield* service.cancel(started.session);
      const played = yield* log.played(started);
      const order = types(played);
      expect(order.indexOf('expired')).toBeLessThan(order.indexOf('ended'));
      expect(order).not.toContain('answered');
      expect(ending(played).status).toBe('cancelled');
    }).pipe(Effect.scoped),
  );

  it.effect('an MCP form filed under global is a question of the run', () =>
    Effect.gen(function* () {
      const { calls, service, log } = yield* answering({
        colour: { choices: ['blue'] },
      });
      const played = yield* log.play(service.start(input('elicitation')));
      expect(yield* firstAsked(log)).toMatchObject({
        kind: 'question',
        title: 'Pick a colour',
        items: [
          {
            id: 'colour',
            choices: [
              { id: 'red', label: 'red' },
              { id: 'blue', label: 'blue' },
            ],
          },
        ],
      });
      expect(only(played, 'asked')[0]?.agent).toBe(null);
      expect(calls.answered).toEqual([{ answer: { colour: 'blue' } }]);
      expect(lastText(played)).toContain('blue');
    }).pipe(Effect.scoped),
  );

  it.effect('policy, plan and model become the session options', () =>
    Effect.gen(function* () {
      const { calls, service } = yield* setup();
      yield* service.start(input('create'));
      yield* service.start(
        input('create', {
          policy: { level: 'edits', plan: true },
          model: { id: 'openrouter/upstage/solar-mini-4-5', effort: 'low' },
        }),
      );
      yield* service.start(input('create', { policy: { level: 'full' } }));
      expect(calls.created.map(({ options }) => options)).toEqual([
        { location: { directory: cwd }, permissions: ASK },
        {
          location: { directory: cwd },
          permissions: [
            { action: 'external_directory', resource: '*', effect: 'ask' },
            { action: 'shell', resource: '*', effect: 'ask' },
            NO_SERVERS,
          ],
          agent: 'plan',
          model: {
            providerID: 'openrouter',
            id: 'upstage/solar-mini-4-5',
            variant: 'low',
          },
        },
        { location: { directory: cwd }, permissions: FULL },
      ]);
    }).pipe(Effect.scoped),
  );

  it.effect("a clean host hides the user's skills for the run", () =>
    Effect.gen(function* () {
      const { calls, service } = yield* setup(undefined, true);
      yield* service.start(input('create', { setup: { defaults: 'none' } }));
      expect(calls.created[0]?.options?.permissions).toEqual([
        ...ASK,
        { action: 'skill', resource: '*', effect: 'deny' },
      ]);
    }).pipe(Effect.scoped),
  );

  it.effect('setup refuses what the host cannot give', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const none = yield* Effect.flip(
        service.start(input('create', { setup: { defaults: 'none' } })),
      );
      expect(messageOf(none)).toContain('host');
      const model = yield* Effect.flip(
        service.start(input('create', { model: { id: 'haiku' } })),
      );
      expect(messageOf(model)).toContain('provider/model');
      expect(log.events).toEqual([]);
    }).pipe(Effect.scoped),
  );

  it.effect('a refused send leaves the session as it was', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const { session } = yield* log.play(service.start(input('create')));
      yield* Effect.flip(
        service.send({ ...input('send', { model: { id: 'haiku' } }), session }),
      );
      expect((yield* rest(log)).status).toBe('idle');
      expect(
        log.records().filter(({ data }) => data.type === 'prompted'),
      ).toHaveLength(1);
    }).pipe(Effect.scoped),
  );

  it.effect('a session has its MCP servers until it closes', () =>
    Effect.gen(function* () {
      const { calls, service, log } = yield* setup();
      const door = (port: number) => ({
        url: `http://127.0.0.1:${port}/mcp`,
        headers: { authorization: `Bearer ${port}` },
      });
      const played = (
        prompt: string,
        port: number,
        session?: string,
        mode?: 'steer',
      ) => {
        const asked = input(prompt, { setup: { mcp: { door: door(port) } } });
        return log
          .play(
            session === undefined
              ? service.start(asked)
              : service.send({
                  ...asked,
                  session,
                  ...(mode === undefined ? {} : { mode }),
                }),
          )
          .pipe(Effect.tap(() => rest(log)));
      };
      const { session } = yield* played('create', 1);
      const [first] = calls.served;
      expect([...calls.served]).toEqual([
        {
          name: expect.stringMatching(/^mcp-[0-9a-f]{8}-door$/),
          server: { type: 'remote', ...door(1) },
        },
      ]);
      expect(calls.created[0]?.options?.permissions?.slice(-2)).toEqual([
        NO_SERVERS,
        { action: `${first?.name}_*`, resource: '*', effect: 'allow' },
      ]);
      yield* played('send', 1, session);
      expect(calls.served.size).toBe(1);
      yield* played('send', 2, session);
      expect(new Set([...calls.served].map(({ name }) => name)).size).toBe(2);
      yield* service.close(session);
      expect(calls.served.size).toBe(0);
      yield* played('send', 1, session, 'steer');
      expect(calls.served.size).toBe(1);
    }).pipe(Effect.scoped),
  );

  it.effect('a send changes the session to its settings, and back', () =>
    Effect.gen(function* () {
      const { add, changes, service, log } = yield* setup();
      const { session } = yield* log.play(service.start(input('create')));
      const send = (extra: Partial<StartInput<'opencode'>>) =>
        Effect.map(
          log.play(service.send({ ...input('create', extra), session })),
          changes,
        );
      yield* send({});
      expect(yield* send({})).toEqual([]);
      expect(
        yield* send({
          policy: { level: 'full', plan: true },
          model: { id: 'openai/gpt' },
        }),
      ).toEqual([
        { permissions: [NO_SERVERS] },
        { model: { providerID: 'openai', id: 'gpt' } },
        { agent: 'plan' },
      ]);
      expect(yield* send({})).toEqual([
        { permissions: ASK },
        { model: expect.objectContaining({ id: expect.any(String) }) },
        { agent: 'build' },
      ]);
      add({ action: 'shell', resource: 'ls', effect: 'allow' });
      expect(yield* send({})).toEqual([]);
    }).pipe(Effect.scoped),
  );

  it.effect('a fork at a reply keeps it, and what comes after is left', () =>
    Effect.gen(function* () {
      const opencode = yield* makeOpenCode();
      const forked: Array<ForkInput> = [];
      const listed = yield* opencode.messages({
        sessionID: 'any' as SessionID,
      });
      const [newest] = listed.data;
      if (newest === undefined) throw new Error('No message recorded');
      const message = (id: string) => ({
        ...newest,
        id: id as typeof newest.id,
      });
      const pages: Array<unknown> = [];
      const watched: OpenCodeService = {
        ...opencode,
        messages: (given) => {
          pages.push(given);
          return Effect.succeed(
            given.cursor === undefined
              ? {
                  data: [message('m4'), message('m3')],
                  cursor: { next: 'more' },
                }
              : { data: [message('m2'), message('m1')], cursor: {} },
          );
        },
        fork: (given) => {
          forked.push(given);
          return opencode.fork(given);
        },
      };
      const service = yield* makeAgent(watched);
      const { session } = yield* service.start(input('create'));
      const fork = (at: string) =>
        service.fork({ ...input('fork'), session, at });
      yield* fork('m2');
      yield* fork('m4');
      expect(forked.map(({ before }) => before)).toEqual(['m3', undefined]);
      expect(pages).toHaveLength(3);
      expect(messageOf(yield* Effect.flip(fork('none')))).toContain('none');
    }).pipe(Effect.scoped),
  );

  it.effect('a subagent is a job, and its end wakes the agent', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const first = yield* log.play(service.start(input('subagent')));
      yield* rest(log);
      const all = { records: log.records() };
      expect(only(all, 'jobStarted')).toMatchObject([
        { job: { kind: 'agent', call: expect.any(String) } },
      ]);
      expect(only(all, 'jobEnded')).toMatchObject([{ status: 'completed' }]);
      expect(only(all, 'started')).toEqual([
        { type: 'started', by: 'user' },
        { type: 'started', by: 'agent' },
      ]);
      const runs = new Set(log.records().map((record) => record.run));
      expect([...runs].filter((run) => run !== null)).toHaveLength(2);
      expect(ending(first).status).toBe('completed');
    }).pipe(Effect.scoped),
  );
});
