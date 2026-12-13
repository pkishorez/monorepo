import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { Agents } from '../../../../services/agents/contract/index.js';
import { agents } from '../../../../services/agents/fake/index.js';
import {
  Chats,
  type KeptChat,
} from '../../../../services/chats/contract/index.js';
import { layer as chatsLayer } from '../../../../services/chats/real/index.js';
import { layer as doorLayer } from '../../../../services/door/real/index.js';
import {
  target,
  type TargetState,
} from '../../../../services/target/fake/index.js';
import { cleanUp, folder } from '../../../../tests/fixtures/folders.js';
import { runTurns } from '../children/actor-chat/logic/workers/turn.js';

afterEach(cleanUp);

const PLUGIN = 'todos';
const COMPUTER = 'computer-1';

const chatOf = (id: string, next: string): KeptChat => ({
  id,
  plugin: PLUGIN,
  computer: COMPUTER,
  target: 'computer-2',
  model: { provider: 'claude', model: 'claude-small' },
  session: null,
  title: null,
  status: 'running',
  startedAt: 1,
  updatedAt: 1,
  tokens: { input: 0, output: 0 },
  next,
  unseen: false,
  events: 0,
  skill: null,
});

const worldOf = (plugins: string) =>
  Effect.gen(function* () {
    const calls = yield* SubscriptionRef.make<TargetState>(target.initial);
    const agentsState = yield* SubscriptionRef.make(agents.initial);
    const prompts: Array<string> = [];
    const told = Layer.effect(
      Agents,
      Effect.map(Effect.service(Agents), (inner) =>
        Agents.of({
          ...inner,
          agent: (provider) =>
            Effect.map(inner.agent(provider), (harness) => ({
              ...harness,
              run: (input) => {
                prompts.push(input.prompt);
                return harness.run(input);
              },
              send: (input) => {
                prompts.push(input.prompt);
                return harness.send(input);
              },
            })),
        }),
      ),
    ).pipe(Layer.provide(agents.layer(agentsState)));
    const layer = Layer.mergeAll(
      chatsLayer({ plugins }),
      doorLayer,
      target.layer(calls),
      told,
    );
    const made = (yield* SubscriptionRef.get(calls)).calls;
    expect(made).toEqual([]);
    return { calls, layer, prompts };
  });

const turn = (chat: string) =>
  runTurns({
    plugin: PLUGIN,
    chat,
    computerId: COMPUTER,
    local: Effect.succeed(null),
  });

const begin = (chat: KeptChat) =>
  Effect.gen(function* () {
    const chats = yield* Chats;
    yield* chats.create(chat);
    yield* chats.keepCredential(PLUGIN, chat.id, 'signed-by-cloud');
    yield* turn(chat.id);
  });

const answer = (chat: string, approve: boolean) =>
  Effect.gen(function* () {
    const chats = yield* Chats;
    const [held] = yield* chats.approvals(PLUGIN, chat);
    yield* chats.putApproval(PLUGIN, {
      ...held!,
      state: approve ? 'approved' : 'declined',
      answeredAt: 2,
    });
    yield* chats.edit(PLUGIN, chat, { status: 'running' });
    yield* chats.keepCredential(PLUGIN, chat, 'signed-by-cloud');
    yield* turn(chat);
  });

const textsFrom = (chat: string, from: number) =>
  Effect.flatMap(Chats, (chats) =>
    chats.events(PLUGIN, chat, { from, untilTurnEnds: false }).pipe(
      Stream.takeUntil(
        (event) => event._tag === 'Ended' || event._tag === 'Failed',
      ),
      Stream.runCollect,
      Effect.map((events) =>
        events.flatMap((event) => (event._tag === 'Text' ? [event.text] : [])),
      ),
    ),
  );

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);

describe('the Door', () => {
  it('passes queries and safe calls, holds a danger call, and makes it once when approved', () =>
    run(
      Effect.gen(function* () {
        const plugins = folder();
        const { calls, layer } = yield* worldOf(plugins);
        const ask = 'call list_items {}\ncall delete_items {"ids":[1,2]}';
        yield* begin(chatOf('chat-a', ask)).pipe(Effect.provide(layer));
        const held = yield* Effect.flatMap(Chats, (chats) =>
          Effect.all([
            chats.approvals(PLUGIN, 'chat-a'),
            chats.chat(PLUGIN, 'chat-a'),
          ]),
        ).pipe(Effect.provide(layer));
        expect(held[0]).toHaveLength(1);
        expect(held[0][0]).toMatchObject({
          tool: 'delete_items',
          input: '{"ids":[1,2]}',
          state: 'waiting',
          risk: 'danger',
        });
        expect(held[1]?.status).toBe('waiting');
        expect(
          (yield* SubscriptionRef.get(calls)).calls.map((call) => call.tool),
        ).toEqual(['list_items']);

        const restarted = Layer.fresh(layer);
        yield* answer('chat-a', true).pipe(Effect.provide(restarted));
        yield* turn('chat-a').pipe(Effect.provide(restarted));
        const made = (yield* SubscriptionRef.get(calls)).calls;
        expect(made.map((call) => call.tool)).toEqual([
          'list_items',
          'delete_items',
        ]);
        expect(JSON.parse(made[1]!.input)).toEqual({ ids: [1, 2] });
        const approved = yield* Effect.flatMap(Chats, (chats) =>
          chats.approvals(PLUGIN, 'chat-a'),
        ).pipe(Effect.provide(restarted));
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
        const { layer } = yield* worldOf(folder());
        const ask =
          'call make_item {"name":"milk"}\ncall make_item {"name":"milk"}';
        yield* begin(chatOf('chat-b', ask)).pipe(Effect.provide(layer));
        const held = yield* Effect.flatMap(Chats, (chats) =>
          chats.approvals(PLUGIN, 'chat-b'),
        ).pipe(Effect.provide(layer));
        expect(held.map((row) => row.tool)).toEqual(['make_item']);
      }),
    ));

  it('never makes a declined call, and tells the agent it was declined', () =>
    run(
      Effect.gen(function* () {
        const { calls, layer, prompts } = yield* worldOf(folder());
        yield* begin(chatOf('chat-c', 'call make_item {"name":"milk"}')).pipe(
          Effect.provide(layer),
        );
        const before = yield* Effect.flatMap(Chats, (chats) =>
          chats.chat(PLUGIN, 'chat-c'),
        ).pipe(Effect.provide(layer));
        yield* answer('chat-c', false).pipe(Effect.provide(layer));
        expect((yield* SubscriptionRef.get(calls)).calls).toEqual([]);
        const texts = yield* textsFrom('chat-c', before!.events).pipe(
          Effect.provide(layer),
        );
        expect(texts.length).toBeGreaterThan(0);
        expect(prompts.at(-1)).toContain('The User declined make_item');
        expect(prompts.at(-1)).toContain('{"name":"milk"}');
        const after = yield* Effect.flatMap(Chats, (chats) =>
          Effect.all([
            chats.approvals(PLUGIN, 'chat-c'),
            chats.chat(PLUGIN, 'chat-c'),
          ]),
        ).pipe(Effect.provide(layer));
        expect(after[0][0]).toMatchObject({ state: 'declined', told: true });
        expect(after[1]?.status).toBe('done');
      }),
    ));
});
