import type { SessionUpdate } from '@agentclientprotocol/sdk/unstable';
import { describe, expect, it } from '@effect/vitest';
import { Effect, Layer, Stream } from 'effect';
import type {
  AntigravityService,
  RunInput as AntigravityRunInput,
} from '../../harness/antigravity/contract/index.ts';
import {
  makeAntigravity,
  recordings,
  type Recording,
} from '../../harness/antigravity/fake/index.ts';
import {
  Agent,
  makeAgent,
  type Entry,
  type Event,
  type RunInput,
} from '../index.ts';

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

const fake = makeAntigravity({
  linger: '1 second',
  pace: '5 millis',
  recordings: { ...recordings, chunks },
});

const provided = Effect.provide(
  Layer.effect(Agent, Effect.flatMap(fake, makeAgent)),
);

const spied = (created: Array<AntigravityRunInput>) =>
  Effect.gen(function* () {
    const agy = yield* fake;
    const watched: AntigravityService = {
      ...agy,
      run: (input) => {
        created.push(input);
        return agy.run(input);
      },
    };
    return yield* makeAgent(watched);
  });

const input = (
  prompt: string,
  extra: Partial<RunInput<'antigravity'>> = {},
): RunInput<'antigravity'> => ({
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
      ? [
          {
            block: event.block,
            channel: event.channel,
            offset: event.offset,
            text: event.text,
          },
        ]
      : [],
  );

const ended = (entries: ReadonlyArray<Entry>) => {
  const last = entries.at(-1)?.event;
  if (last?._tag !== 'Ended') throw new Error('No Ended last');
  return last;
};

const allow = (service: Agent['Service']) => (entry: Entry) =>
  entry.event._tag === 'Requested'
    ? service.respond(entry.session, entry.event.request.id, {
        decision: { choices: ['allow'] },
      })
    : Effect.void;

describe('the Agent over the fake Antigravity', () => {
  it.effect('a Run is Started, Prompted, its Text, then Ended', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(service.run(input('create')));
      expect(tags(entries)).toEqual(['Started', 'Prompted', 'Text', 'Ended']);
      expect(entries.every((entry) => entry.harness === 'antigravity')).toBe(
        true,
      );
      expect(ended(entries).status).toBe('completed');
      expect(ended(entries).text).toBe('hi');
    }).pipe(provided),
  );

  it.effect('chunks get block ids per channel and tool call, in batches', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(
          input('chunks', { stream: { words: 100, every: '1 minute' } }),
        ),
      );
      const batches = texts(entries);
      const run = batches[0]?.block.split(':')[0];
      expect(batches).toEqual([
        {
          block: `${run}:1`,
          channel: 'reasoning',
          offset: 0,
          text: 'Thinking hard',
        },
        { block: `${run}:2`, channel: 'text', offset: 0, text: 'one two ' },
        {
          block: `${run}:2`,
          channel: 'text',
          offset: 8,
          text: 'three four',
        },
        {
          block: `${run}:3`,
          channel: 'text',
          offset: 0,
          text: '\n\nfive six',
        },
      ]);
      expect(ended(entries).text).toBe('\n\nfive six');
      expect(
        events(entries).some(
          (event) =>
            event._tag === 'Record' &&
            (event.record as { update: SessionUpdate }).update.sessionUpdate ===
              'agent_message_chunk',
        ),
      ).toBe(false);
    }).pipe(provided),
  );

  it.effect('a block keeps its id across batches, a new Run gets new ids', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const first = yield* collect(
        service.run(
          input('chunks', { stream: { words: 2, every: '1 minute' } }),
        ),
      );
      const second = yield* collect(service.run(input('chunks')));
      const blocks = texts(first)
        .filter((text) => text.channel === 'text')
        .map(({ block, offset, text }) => ({ block, offset, text }));
      const run = blocks[0]?.block.split(':')[0];
      expect(blocks).toEqual([
        { block: `${run}:2`, offset: 0, text: 'one two ' },
        { block: `${run}:2`, offset: 8, text: 'three four' },
        { block: `${run}:3`, offset: 0, text: '\n\nfive six' },
      ]);
      const ids = new Set(texts(first).map((text) => text.block));
      expect(texts(second).some((text) => ids.has(text.block))).toBe(false);
    }).pipe(provided),
  );

  it.effect('raw keeps every chunk as a record and adds no Text', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(input('chunks', { stream: 'raw' })),
      );
      expect(texts(entries)).toEqual([]);
      expect(ended(entries).text).toBe('\n\nfive six');
    }).pipe(provided),
  );

  it.effect('a permission waits for respond, then is Answered', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(input('permission')).pipe(Stream.tap(allow(service))),
      );
      const requested = events(entries).find(
        (event) => event._tag === 'Requested',
      );
      if (requested?._tag !== 'Requested') throw new Error('No request');
      expect(requested.request.kind).toBe('approval');
      expect(requested.request.items[0]?.choices.map((one) => one.id)).toEqual([
        'allow',
        'deny',
      ]);
      const order = tags(entries);
      expect(order.indexOf('Requested')).toBeLessThan(
        order.indexOf('Answered'),
      );
      expect(order).not.toContain('Expired');
      expect(ended(entries).status).toBe('completed');
    }).pipe(provided),
  );

  it.effect('an agy question is answered with the chosen value', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(input('question')).pipe(
          Stream.tap((entry) =>
            entry.event._tag === 'Requested'
              ? service.respond(entry.session, entry.event.request.id, {
                  q1: { choices: ['2'] },
                })
              : Effect.void,
          ),
        ),
      );
      const requested = events(entries).find(
        (event) => event._tag === 'Requested',
      );
      if (requested?._tag !== 'Requested') throw new Error('No request');
      expect(requested.request.kind).toBe('question');
      expect(tags(entries)).toContain('Answered');
      expect(ended(entries).status).toBe('completed');
    }).pipe(provided),
  );

  it.effect('cancel expires the open request and ends cancelled', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service
          .run(input('cancel'))
          .pipe(
            Stream.tap((entry) =>
              entry.event._tag === 'Requested'
                ? service.cancel(entry.session)
                : Effect.void,
            ),
          ),
      );
      const order = tags(entries);
      expect(order).toContain('Expired');
      expect(order.indexOf('Expired')).toBeLessThan(order.indexOf('Ended'));
      expect(order).not.toContain('Answered');
      expect(ended(entries).status).toBe('cancelled');
    }).pipe(provided),
  );

  it.effect('a steer joins the Run in progress', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(input('steer')).pipe(
          Stream.tap((entry) =>
            entry.event._tag === 'Requested'
              ? allow(service)(entry).pipe(
                  Effect.andThen(
                    service
                      .send({
                        ...input('steered'),
                        session: entry.session,
                        mode: 'steer',
                      })
                      .pipe(Stream.runDrain, Effect.forkChild),
                  ),
                )
              : Effect.void,
          ),
        ),
      );
      expect(tags(entries)).toContain('Steered');
      expect(ended(entries).status).toBe('completed');
      expect(ended(entries).text).toBe('steered');
    }).pipe(provided),
  );

  it.effect('setup, model, effort and policy reach session/new', () =>
    Effect.gen(function* () {
      const created: Array<AntigravityRunInput> = [];
      const service = yield* spied(created);
      yield* collect(
        service.run(
          input('create', {
            model: { id: 'gemini-4-hydrogen', effort: 'max' },
            policy: { level: 'full' },
            setup: {
              defaults: 'none',
              instructions: 'Be brief.',
              mcp: {
                local: { command: 'node', args: ['mcp.mjs'], env: { A: '1' } },
                remote: { url: 'http://x/mcp', headers: { B: '2' } },
              },
            },
          }),
        ),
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

  it.effect('plan wins over the level', () =>
    Effect.gen(function* () {
      const created: Array<AntigravityRunInput> = [];
      const service = yield* spied(created);
      yield* collect(
        service.run(input('create', { policy: { level: 'full', plan: true } })),
      );
      expect(created[0]?.config).toEqual([{ configId: 'mode', value: 'plan' }]);
      expect(created[0]?.flags).toBeUndefined();
    }).pipe(Effect.scoped),
  );

  it.effect('fork is Unsupported', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const error = yield* collect(
        service.fork({ ...input('create'), session: 'any' }),
      ).pipe(Effect.flip);
      expect(error).toMatchObject({ _tag: 'Unsupported', feature: 'fork' });
      expect(service.capabilities).toMatchObject({
        steer: true,
        fork: false,
        always: false,
        elicitation: false,
        clean: { settings: false, skills: false, mcp: false },
      });
    }).pipe(provided),
  );

  it.effect('status shows Antigravity installed with its tier', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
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
    }).pipe(provided),
  );
});
