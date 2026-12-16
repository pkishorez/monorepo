import { Effect, Layer, Scope, Exit, SubscriptionRef } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { Chats } from '../../../../services/chats/contract/index.js';
import { layer as chatsLayer } from '../../../../services/chats/real/index.js';
import {
  target,
  type TargetState,
} from '../../../../services/target/fake/index.js';
import { Target } from '../../../../services/target/contract/index.js';
import { cleanUp, folder } from '../../../../tests/fixtures/folders.js';
import { CODEX_ARGS } from '../../../../services/agents/real/index.js';
import { nativeFor } from '../children/actor-chat/logic/workers/agent.js';
import {
  FIELD_MAX,
  makeGate,
  textOf,
  TITLE_MAX,
} from '../children/actor-chat/logic/workers/gate.js';
import {
  collect,
  layerOf,
  makeAgent,
  open,
  PLUGIN,
  textsOf,
} from './fixtures/world.js';

afterEach(cleanUp);

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const worldOf = () =>
  Effect.gen(function* () {
    const plugins = folder();
    const calls = yield* SubscriptionRef.make<TargetState>(target.initial);
    const agent = makeAgent();
    const layer = layerOf(plugins, calls, agent);
    const made = () =>
      Effect.map(SubscriptionRef.get(calls), (now) => now.calls);
    const read = <A, E>(effect: Effect.Effect<A, E, Chats>) =>
      effect.pipe(Effect.provide(chatsLayer({ plugins })));
    return { plugins, calls, agent, layer, made, read };
  });

describe('the Door', () => {
  it('passes queries and safe calls, holds a danger call, and makes it once when approved after a restart', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const first = yield* Scope.make();
        const before = yield* open(world.layer).pipe(Scope.provide(first));
        const { id } = yield* before.start(
          'call list_items {}\ncall delete_items {"ids":[1,2]}',
        );
        const waiting = yield* before.settled(id);
        expect(waiting._tag).toBe('Waiting');
        const held = yield* world.read(
          Effect.flatMap(Chats, (chats) =>
            Effect.all([chats.approvals(PLUGIN, id), chats.chat(PLUGIN, id)]),
          ),
        );
        expect(held[0]).toHaveLength(1);
        expect(held[0][0]).toMatchObject({
          tool: 'delete_items',
          input: '{"ids":[1,2]}',
          state: 'waiting',
          risk: 'danger',
        });
        expect(held[1]?.status).toBe('waiting');
        expect((yield* world.made()).map((call) => call.tool)).toEqual([
          'list_items',
        ]);
        yield* Scope.close(first, Exit.void);

        const after = yield* open(world.layer);
        const chat = yield* after.chat(id);
        yield* chat.operations.answer({
          approval: held[0][0]!.id,
          approve: true,
          credential: 'signed-by-cloud',
        });
        expect((yield* after.settled(id))._tag).toBe('Idle');
        const made = yield* world.made();
        expect(made.map((call) => call.tool)).toEqual([
          'list_items',
          'delete_items',
        ]);
        expect(JSON.parse(made[1]!.input)).toEqual({ ids: [1, 2] });
        const approved = yield* world.read(
          Effect.flatMap(Chats, (chats) => chats.approvals(PLUGIN, id)),
        );
        expect(approved[0]).toMatchObject({
          state: 'approved',
          told: true,
          failed: false,
        });
        expect(approved[0]!.calledAt).not.toBeNull();
      }),
    ));

  it('holds the same call only once while it waits', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const chats = yield* open(world.layer);
        const { id } = yield* chats.start(
          'call make_item {"name":"milk"}\ncall make_item {"name":"milk"}',
        );
        yield* chats.settled(id);
        const held = yield* world.read(
          Effect.flatMap(Chats, (each) => each.approvals(PLUGIN, id)),
        );
        expect(held.map((row) => row.tool)).toEqual(['make_item']);
      }),
    ));

  it('never makes a declined call, and tells the agent it was declined', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const chats = yield* open(world.layer);
        const { id, chat } = yield* chats.start(
          'call make_item {"name":"milk"}',
        );
        const waiting = yield* chats.settled(id);
        const [approval] = waiting.model.approvals;
        const from = waiting.model.events;
        yield* chat.operations.answer({
          approval: approval!.id,
          approve: false,
        });
        expect((yield* chats.settled(id))._tag).toBe('Idle');
        expect(yield* world.made()).toEqual([]);
        const texts = textsOf(
          yield* collect(chat.operations.follow({ from, ends: 1 })),
        );
        expect(texts.length).toBeGreaterThan(0);
        expect(world.agent.prompts.at(-1)).toContain(
          'The User declined make_item',
        );
        expect(world.agent.prompts.at(-1)).toContain('{"name":"milk"}');
        const after = yield* world.read(
          Effect.flatMap(Chats, (each) =>
            Effect.all([each.approvals(PLUGIN, id), each.chat(PLUGIN, id)]),
          ),
        );
        expect(after[0][0]).toMatchObject({ state: 'declined', told: true });
        expect(after[1]?.status).toBe('done');
      }),
    ));
});

describe('what an agent may use in a Chat', () => {
  it('runs the agent with only the Door’s tools and the web', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const chats = yield* open(world.layer);
        const { id } = yield* chats.start('hello');
        yield* chats.settled(id);
        expect(world.agent.inputs[0]?.native).toEqual(nativeFor('claude'));
      }),
    ));

  it('gives Claude only web search and fetch, and denies its own tools', () => {
    expect(nativeFor('claude')).toMatchObject({
      tools: ['WebSearch', 'WebFetch'],
      allowedTools: ['mcp__connect', 'WebSearch', 'WebFetch'],
    });
    const denied = (nativeFor('claude') as { disallowedTools: Array<string> })
      .disallowedTools;
    for (const tool of ['Bash', 'Read', 'Write', 'Edit', 'Glob', 'Grep'])
      expect(denied).toContain(tool);
  });

  it('denies OpenCode everything but the Door’s tools and the web, the last rule winning', () => {
    expect(nativeFor('opencode')).toEqual({
      permissions: [
        { action: '*', resource: '*', effect: 'deny' },
        { action: 'connect_*', resource: '*', effect: 'allow' },
        { action: 'webfetch', resource: '*', effect: 'allow' },
        { action: 'websearch', resource: '*', effect: 'allow' },
      ],
    });
  });

  it('runs Antigravity in its sandbox, and Codex with no shell', () => {
    expect(nativeFor('antigravity')).toEqual({ flags: { sandbox: true } });
    const disabled = CODEX_ARGS.filter(
      (_, at) => CODEX_ARGS[at - 1] === '--disable',
    );
    expect(disabled).toContain('shell_tool');
    expect(disabled).toContain('view_image');
  });
});

describe('a turn that breaks', () => {
  it('ends the Chat failed instead of leaving it running', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        world.agent.dies.now = true;
        const chats = yield* open(world.layer);
        const { id, chat } = yield* chats.start('hello');
        expect((yield* chats.settled(id))._tag).toBe('Failed');
        const events = yield* collect(
          chat.operations.follow({ from: 0, ends: 1 }),
        );
        expect(events.at(-1)).toMatchObject({ _tag: 'Failed' });
        const kept = yield* world.read(
          Effect.flatMap(Chats, (each) => each.chat(PLUGIN, id)),
        );
        expect(kept?.status).toBe('failed');
      }),
    ));
});

describe('saving a learning', () => {
  const save = (args: Record<string, string>) =>
    Effect.gen(function* () {
      const plugins = folder();
      const calls = yield* SubscriptionRef.make<TargetState>(target.initial);
      const layer = Layer.mergeAll(
        chatsLayer({ plugins }),
        target.layer(calls),
      );
      return yield* Effect.gen(function* () {
        const gate = yield* makeGate({
          plugin: PLUGIN,
          chat: 'chat-l',
          at: Effect.succeed({
            plugin: PLUGIN,
            target: 'computer-2',
            credential: null,
            local: null,
          }),
          hold: () => Effect.void,
          note: () => Effect.void,
        });
        const called = yield* gate.call('save_learning', args);
        const kept = yield* Effect.flatMap(Chats, (chats) =>
          chats.learnings(PLUGIN),
        );
        return { called, kept };
      }).pipe(Effect.provide(layer));
    });

  it(`refuses a title over ${TITLE_MAX} characters or a field over ${FIELD_MAX}`, () =>
    run(
      Effect.gen(function* () {
        for (const args of [
          { title: 'x'.repeat(TITLE_MAX + 1), learned: 'a', why: 'b' },
          { title: 'Titles', learned: 'a'.repeat(FIELD_MAX + 1), why: 'b' },
          { title: 'Titles', learned: 'a', why: 'b'.repeat(FIELD_MAX + 1) },
        ]) {
          const { called, kept } = yield* save(args);
          expect(called.isError).toBe(true);
          expect(kept).toBe('');
        }
        const { called, kept } = yield* save({
          title: 'x'.repeat(TITLE_MAX),
          learned: 'a'.repeat(FIELD_MAX),
          why: 'b',
        });
        expect(called.isError).not.toBe(true);
        expect(kept).toContain('x'.repeat(TITLE_MAX));
      }),
    ));
});

describe('input the app would refuse', () => {
  const call = (style: string) =>
    Effect.gen(function* () {
      const held: Array<string> = [];
      const at = {
        plugin: PLUGIN,
        target: 'computer-2',
        credential: null,
        local: null,
      };
      const layer = Layer.merge(
        chatsLayer({ plugins: folder() }),
        Layer.succeed(
          Target,
          Target.of({
            tools: () =>
              Effect.succeed([
                {
                  name: 'make_series',
                  inputSchema: {
                    type: 'object',
                    properties: { style: { type: 'string', maxLength: 80 } },
                    required: ['style'],
                  },
                  risk: 'warning',
                  query: false,
                },
              ]),
            call: () => Effect.die('called without an approval'),
          }),
        ),
      );
      const gate = yield* makeGate({
        plugin: PLUGIN,
        chat: 'chat-i',
        at: Effect.succeed(at),
        hold: ({ tool }) => Effect.sync(() => held.push(tool)),
        note: () => Effect.void,
      }).pipe(Effect.provide(layer));
      const called = yield* gate.call('make_series', { style });
      return { held, text: textOf(called) };
    });

  it('goes back to the agent, and the User is not asked', () =>
    run(
      Effect.gen(function* () {
        const long = yield* call('x'.repeat(81));
        expect(long.held).toEqual([]);
        expect(long.text).toContain('at most 80');
        expect(long.text).toContain('style');
        expect((yield* call('Calm diagrams')).held).toEqual(['make_series']);
      }),
    ));
});
