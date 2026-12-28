import type { SessionUpdate } from '@agentclientprotocol/sdk/unstable';
import { describe, expect, it } from '@effect/vitest';
import { Effect } from 'effect';
import type {
  AntigravityService,
  RunInput,
  SendInput,
} from '../../harness/antigravity/contract/index.ts';
import {
  makeAntigravity,
  recordings,
  type Recording,
} from '../../harness/antigravity/fake/index.ts';
import { makeAgent, type StartInput } from '../index.ts';
import {
  ending,
  firstAsked,
  lastText,
  listen,
  only,
  types,
  type OnAsked,
} from './kit.ts';

const cwd = '/tmp/agent-antigravity-fake';

const said = (text: string): { readonly update: SessionUpdate } => ({
  update: {
    sessionUpdate: 'agent_message_chunk',
    content: { type: 'text', text },
  },
});

const thought = (text: string): { readonly update: SessionUpdate } => ({
  update: {
    sessionUpdate: 'agent_thought_chunk',
    content: { type: 'text', text },
  },
});

const usage: { readonly update: SessionUpdate } = {
  update: { sessionUpdate: 'usage_update', used: 1, size: 100 },
};

const tool: { readonly update: SessionUpdate } = {
  update: {
    sessionUpdate: 'tool_call',
    toolCallId: 'call_1',
    title: 'ls',
    kind: 'execute',
    status: 'completed',
  },
};

const chunks: Recording = {
  steps: [
    thought('Thinking '),
    thought('hard'),
    said('one two '),
    usage,
    said('three four'),
    tool,
    said('\n\nfive '),
    said('six'),
  ],
  response: { stopReason: 'end_turn' },
};

const setup = (onAsked?: OnAsked) =>
  Effect.gen(function* () {
    const agy = yield* makeAntigravity({
      linger: '1 minute',
      pace: '5 millis',
      recordings: { ...recordings, chunks },
    });
    const created: Array<RunInput> = [];
    const sent: Array<SendInput> = [];
    const watched: AntigravityService = {
      ...agy,
      run: (given) => {
        created.push(given);
        return agy.run(given);
      },
      send: (given) => {
        sent.push(given);
        return agy.send(given);
      },
    };
    const service = yield* makeAgent(watched);
    return { created, sent, service, log: yield* listen(service, onAsked) };
  });

const input = (
  prompt: string,
  extra: Partial<StartInput<'antigravity'>> = {},
): StartInput<'antigravity'> => ({
  cwd,
  prompt,
  ...extra,
});

const texts = (played: Parameters<typeof only>[0]) =>
  only(played, 'text').map(({ block, channel, offset, text }) => ({
    block,
    channel,
    offset,
    text,
  }));

const allow = () => Effect.succeed({ decision: { choices: ['allow'] } });

describe('the Agent over the fake Antigravity', () => {
  it.live('a run is started, prompted, its text, then ended', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const played = yield* log.play(service.start(input('create')));
      expect(types(played)).toEqual(['started', 'prompted', 'text', 'ended']);
      expect(played.records[0]).toMatchObject({
        harness: 'antigravity',
        version: '1.6.0',
      });
      expect(ending(played).status).toBe('completed');
      expect(lastText(played)).toBe('hi');
    }).pipe(Effect.scoped),
  );

  it.live('chunks are blocks per channel and tool call', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const first = yield* log.play(service.start(input('chunks')));
      const blocks = texts(first);
      const prefix = blocks[0]?.block.split(':')[0];
      expect(blocks).toEqual([
        {
          block: `${prefix}:1`,
          channel: 'reasoning',
          offset: 0,
          text: 'Thinking hard',
        },
        { block: `${prefix}:2`, channel: 'text', offset: 0, text: 'one two ' },
        {
          block: `${prefix}:2`,
          channel: 'text',
          offset: 8,
          text: 'three four',
        },
        {
          block: `${prefix}:3`,
          channel: 'text',
          offset: 0,
          text: '\n\nfive six',
        },
      ]);
      expect(JSON.stringify(only(first, 'raw'))).not.toContain(
        'agent_message_chunk',
      );
      const { session } = first;
      const next = yield* log.play(
        service.send({ ...input('chunks'), session }),
      );
      const ids = new Set(blocks.map(({ block }) => block));
      expect(texts(next).some(({ block }) => ids.has(block))).toBe(false);
    }).pipe(Effect.scoped),
  );

  it.live('a permission waits for respond, then is answered', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup(allow);
      const played = yield* log.play(service.start(input('permission')));
      const question = yield* firstAsked(log);
      expect(question.kind).toBe('approval');
      expect(question.items[0]?.choices.map((one) => one.id)).toEqual([
        'allow',
        'deny',
      ]);
      const order = types(played);
      expect(order.indexOf('asked')).toBeLessThan(order.indexOf('answered'));
      expect(order).not.toContain('expired');
      expect(ending(played).status).toBe('completed');
    }).pipe(Effect.scoped),
  );

  it.live('an agy question is answered with the chosen value', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup(() =>
        Effect.succeed({ q1: { choices: ['2'] } }),
      );
      const played = yield* log.play(service.start(input('question')));
      expect((yield* firstAsked(log)).kind).toBe('question');
      expect(only(played, 'answered')).toHaveLength(1);
      expect(ending(played).status).toBe('completed');
    }).pipe(Effect.scoped),
  );

  it.live('cancel expires the open question and ends cancelled', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const started = yield* service.start(input('cancel'));
      yield* firstAsked(log);
      yield* service.cancel(started.session);
      const played = yield* log.played(started);
      const order = types(played);
      expect(order.indexOf('expired')).toBeLessThan(order.indexOf('ended'));
      expect(order).not.toContain('answered');
      expect(ending(played).status).toBe('cancelled');
    }).pipe(Effect.scoped),
  );

  it.live('a steer joins the run in progress', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const first = yield* service.start(input('steer'));
      const { request } = yield* firstAsked(log);
      const steered = yield* service.send({
        ...input('steered'),
        session: first.session,
        mode: 'steer',
      });
      expect(steered).toEqual(first);
      yield* service.respond(first.session, request, {
        decision: { choices: ['allow'] },
      });
      const played = yield* log.played(first);
      expect(only(played, 'steered')).toHaveLength(1);
      expect(ending(played).status).toBe('completed');
    }).pipe(Effect.scoped),
  );

  it.live('setup, model, effort and policy reach session/new', () =>
    Effect.gen(function* () {
      const { created, service } = yield* setup();
      yield* service.start(
        input('create', {
          model: { id: 'gemini-4-hydrogen', effort: 'max' },
          policy: { level: 'full' },
          setup: {
            instructions: 'Be brief.',
            mcp: {
              local: { command: 'node', args: ['mcp.mjs'], env: { A: '1' } },
              remote: { url: 'http://x/mcp', headers: { B: '2' } },
            },
          },
        }),
      );
      expect(created[0]).toMatchObject({
        systemPrompt: 'Be brief.',
        flags: { dangerouslySkipPermissions: true },
        config: [
          { configId: 'model', value: 'gemini-4-hydrogen' },
          { configId: 'thought_level', value: 'xhigh' },
          { configId: 'mode', value: 'auto' },
        ],
        session: {
          cwd,
          mcpServers: [
            {
              name: 'local',
              command: 'node',
              args: ['mcp.mjs'],
              env: [{ name: 'A', value: '1' }],
            },
            {
              type: 'http',
              name: 'remote',
              url: 'http://x/mcp',
              headers: [{ name: 'B', value: '2' }],
            },
          ],
        },
      });
    }).pipe(Effect.scoped),
  );

  it.live('a send names every setting, so what is left out resets', () =>
    Effect.gen(function* () {
      const { created, sent, service, log } = yield* setup();
      const { session } = yield* log.play(
        service.start(
          input('create', { policy: { level: 'full', plan: true } }),
        ),
      );
      expect(created[0]).toMatchObject({
        config: [{ configId: 'mode', value: 'plan' }],
        flags: {},
      });
      yield* log.play(service.send({ ...input('send'), session }));
      expect(sent[0]).toMatchObject({
        config: [
          { configId: 'model', value: 'gemini-3.8-flash' },
          { configId: 'thought_level', value: expect.any(String) },
          { configId: 'mode', value: 'default' },
        ],
        flags: {},
        session: { mcpServers: [] },
      });
    }).pipe(Effect.scoped),
  );

  it.live('it forks from the last reply only, and has no jobs', () =>
    Effect.gen(function* () {
      const { service, log } = yield* setup();
      const { session } = yield* log.play(service.start(input('create')));
      const forked = yield* log.play(
        service.fork({ ...input('send'), session }),
      );
      expect(forked.session).not.toBe(session);
      expect(
        yield* Effect.flip(
          service.fork({ ...input('send'), session, at: 'earlier' }),
        ),
      ).toMatchObject({ _tag: 'Unsupported' });
      expect(service.capabilities).toMatchObject({
        steer: true,
        fork: 'last',
        jobs: false,
        always: false,
        elicitation: false,
        clean: { settings: false, skills: false, mcp: false },
      });
    }).pipe(Effect.scoped),
  );

  it.live('status shows Antigravity installed with its tier', () =>
    Effect.gen(function* () {
      const { service } = yield* setup();
      const status = yield* service.status;
      expect(status).toMatchObject({
        installed: true,
        signedIn: true,
        plan: 'Antigravity Starter Quota',
      });
      if (!status.installed) return;
      expect(status.models.find((model) => model.default)?.id).toBe(
        'gemini-3.8-flash',
      );
    }).pipe(Effect.scoped),
  );
});
