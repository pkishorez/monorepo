import {
  Deferred,
  Effect,
  Exit,
  Fiber,
  Layer,
  Scope,
  SubscriptionRef,
} from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import {
  Chats,
  ChatsFailed,
  type KeptChat,
} from '../../../../services/chats/contract/index.js';
import { layer as chatsLayer } from '../../../../services/chats/real/index.js';
import {
  target,
  type TargetState,
} from '../../../../services/target/fake/index.js';
import { cleanUp, folder } from '../../../../tests/fixtures/folders.js';
import { INTERRUPTED } from '../children/actor-chat/logic/updates/index.js';
import {
  collect,
  COMPUTER,
  CREDENTIAL,
  layerOf,
  makeAgent,
  open,
  PLUGIN,
  TARGET,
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
    const read = <A, E>(effect: Effect.Effect<A, E, Chats>) =>
      effect.pipe(Effect.provide(chatsLayer({ plugins })));
    return {
      plugins,
      calls,
      agent,
      layer: layerOf(plugins, calls, agent),
      read,
    };
  });

const cutShort = (id: string, next: string | null): KeptChat => ({
  id,
  plugin: PLUGIN,
  computer: COMPUTER,
  target: TARGET,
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

describe('a message sent while a turn runs', () => {
  it('waits for the next turn, and its follow stream stays open until that turn ends', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const chats = yield* open(world.layer);
        world.agent.held.gate = yield* Deferred.make<void>();
        const { id, chat } = yield* chats.start('first');
        yield* chat.until((now) => now._tag === 'Running');
        const { from, before } = yield* chat.operations.prompt({
          text: 'second',
        });
        expect(before).toBe(1);
        const following = yield* Effect.forkChild(
          collect(chat.operations.follow({ from, ends: before + 1 })),
        );
        yield* Deferred.succeed(world.agent.held.gate, undefined);
        world.agent.held.gate = null;
        const events = yield* Fiber.join(following);
        expect(events[0]).toMatchObject({ _tag: 'Prompted', text: 'second' });
        expect(textsOf(events)).toContain('You said: second');
        expect(events.at(-1)).toMatchObject({
          _tag: 'Ended',
          outcome: 'completed',
        });
        expect((yield* chats.settled(id))._tag).toBe('Idle');
      }),
    ));

  it('never leaves an old status in chats.db over a newer one', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const chats = yield* open(world.layer);
        const { id, chat } = yield* chats.start('one');
        yield* Effect.all(
          ['two', 'three', 'four'].map((text) =>
            chat.operations.prompt({ text }),
          ),
          { concurrency: 'unbounded' },
        );
        const settled = yield* chats.settled(id);
        expect(settled._tag).toBe('Idle');
        const kept = yield* world.read(
          Effect.flatMap(Chats, (each) => each.chat(PLUGIN, id)),
        );
        expect(kept).toMatchObject({ status: 'done', next: null });
        expect(kept?.events).toBe(settled.model.events);
      }),
    ));
});

describe('a held call answered twice at once', () => {
  it('is answered once, makes its call once, and refuses the other answer', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const chats = yield* open(world.layer);
        const { id, chat } = yield* chats.start(
          'call delete_items {"ids":[1]}',
        );
        const waiting = yield* chats.settled(id);
        const approval = waiting.model.approvals[0]!.id;
        const answers = yield* Effect.all(
          [true, true].map((approve) =>
            Effect.result(chat.operations.answer({ approval, approve })),
          ),
          { concurrency: 'unbounded' },
        );
        const refused = answers.filter((each) => each._tag === 'Failure');
        expect(refused).toHaveLength(1);
        expect(
          refused[0]?._tag === 'Failure' && refused[0].failure,
        ).toMatchObject({
          why: 'That call was already approved',
        });
        yield* chats.settled(id);
        const made = (yield* SubscriptionRef.get(world.calls)).calls;
        expect(
          made.filter((call) => call.tool === 'delete_items'),
        ).toHaveLength(1);
      }),
    ));
});

describe('cancelling', () => {
  it('declines what waits for an answer and ends the Chat', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const chats = yield* open(world.layer);
        const { id, chat } = yield* chats.start(
          'call make_item {"name":"milk"}',
        );
        const waiting = yield* chats.settled(id);
        expect(waiting._tag).toBe('Waiting');
        const from = waiting.model.events;
        yield* chat.operations.cancel();
        const ended = yield* chats.settled(id);
        expect(ended._tag).toBe('Idle');
        expect(ended.model.approvals[0]).toMatchObject({ state: 'declined' });
        const events = yield* collect(
          chat.operations.follow({ from, ends: 1 }),
        );
        expect(events.at(-1)).toMatchObject({
          _tag: 'Ended',
          outcome: 'cancelled',
        });
        expect((yield* SubscriptionRef.get(world.calls)).calls).toEqual([]);
      }),
    ));

  it('stops a running turn', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const chats = yield* open(world.layer);
        world.agent.held.gate = yield* Deferred.make<void>();
        const { id, chat } = yield* chats.start('hello');
        yield* chat.until((now) => now._tag === 'Running');
        yield* chat.operations.cancel();
        expect((yield* chats.settled(id))._tag).toBe('Idle');
        const events = yield* collect(
          chat.operations.follow({ from: 0, ends: 1 }),
        );
        expect(events.at(-1)).toMatchObject({
          _tag: 'Ended',
          outcome: 'cancelled',
        });
      }),
    ));
});

describe('an agent turned off', () => {
  it('cancels its running Chats and leaves the other agents\u2019 Chats running', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const chats = yield* open(world.layer);
        world.agent.held.gate = yield* Deferred.make<void>();
        const claude = yield* chats.start('hello');
        const codex = yield* chats.start('hello', {
          provider: 'codex',
          model: 'codex-small',
        });
        yield* claude.chat.until((now) => now._tag === 'Running');
        yield* codex.chat.until((now) => now._tag === 'Running');
        chats.runtime.root.children.agents.send({
          _tag: 'AgentTurned',
          provider: 'claude',
          on: false,
        });
        expect((yield* chats.settled(claude.id))._tag).toBe('Idle');
        const events = yield* collect(
          claude.chat.operations.follow({ from: 0, ends: 1 }),
        );
        expect(events.at(-1)).toMatchObject({
          _tag: 'Ended',
          outcome: 'cancelled',
        });
        expect((yield* codex.chat.until(() => true))._tag).toBe('Running');
        yield* Deferred.succeed(world.agent.held.gate, undefined);
        world.agent.held.gate = null;
        expect((yield* chats.settled(codex.id))._tag).toBe('Idle');
        const ended = yield* collect(
          codex.chat.operations.follow({ from: 0, ends: 1 }),
        );
        expect(ended.at(-1)).toMatchObject({
          _tag: 'Ended',
          outcome: 'completed',
        });
      }),
    ));

  it('refuses a message to an older Chat when it was already off at startup', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        yield* world.read(
          Effect.flatMap(Chats, (each) =>
            each.create({ ...cutShort('old', null), status: 'done' }),
          ),
        );
        const chats = yield* open(
          layerOf(world.plugins, world.calls, world.agent, ['codex']),
        );
        const chat = yield* chats.chat('old');
        const refused = yield* Effect.flip(
          chat.operations.prompt({ text: 'hello again' }),
        );
        expect(refused).toMatchObject({
          _tag: 'ChatRefused',
          why: 'claude is off on this Computer',
        });
        expect(world.agent.prompts).toEqual([]);
      }),
    ));
});

describe('after ke-connect stopped while a turn ran', () => {
  it('runs the waiting message again', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        yield* world.read(
          Effect.flatMap(Chats, (each) => each.create(cutShort('c1', 'hello'))),
        );
        const chats = yield* open(world.layer);
        const done = yield* chats.settled('c1');
        expect(done._tag).toBe('Idle');
        expect(world.agent.prompts).toEqual(['hello']);
      }),
    ));

  it('ends a Chat with nothing left to run as failed', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        yield* world.read(
          Effect.flatMap(Chats, (each) => each.create(cutShort('c2', null))),
        );
        const chats = yield* open(world.layer);
        const failed = yield* chats.settled('c2');
        expect(failed._tag).toBe('Failed');
        const kept = yield* world.read(
          Effect.flatMap(Chats, (each) => each.chat(PLUGIN, 'c2')),
        );
        expect(kept?.status).toBe('failed');
        const chat = yield* chats.chat('c2');
        const events = yield* collect(
          chat.operations.follow({ from: 0, ends: 1 }),
        );
        expect(events).toEqual([
          { _tag: 'Failed', why: INTERRUPTED, at: expect.any(Number) },
        ]);
      }),
    ));
});

describe('a credential', () => {
  it('is kept in the Chat while it waits, and forgotten when it ends', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const chats = yield* open(world.layer);
        const { id, chat } = yield* chats.start(
          'call make_item {"name":"milk"}',
        );
        const waiting = yield* chats.settled(id);
        expect(waiting.model.credential?.value).toBe('signed-by-cloud');
        yield* chat.operations.cancel();
        expect((yield* chats.settled(id)).model.credential).toBeNull();
      }),
    ));
});

const owedAfterRestart = (world: Effect.Success<ReturnType<typeof worldOf>>) =>
  Effect.gen(function* () {
    const first = yield* Scope.make();
    const before = yield* open(world.layer).pipe(Scope.provide(first));
    const { id } = yield* before.start('call make_item {"name":"milk"}');
    const waiting = yield* before.settled(id);
    yield* Scope.close(first, Exit.void);
    const chats = yield* open(world.layer);
    const chat = yield* chats.chat(id);
    yield* chat.operations.answer({
      approval: waiting.model.approvals[0]!.id,
      approve: true,
    });
    const owed = yield* chats.settled(id);
    expect(owed._tag).toBe('Waiting');
    expect(owed.model.approvals[0]).toMatchObject({
      state: 'approved',
      calledAt: null,
    });
    return { id, chat, chats };
  });

describe('an approved call that cannot reach its Target yet', () => {
  it('is never made once the Chat is stopped, even when a later message brings a credential', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const { id, chat, chats } = yield* owedAfterRestart(world);
        yield* chat.operations.cancel();
        const stopped = yield* chats.settled(id);
        expect(stopped._tag).toBe('Idle');
        expect(stopped.model.approvals[0]).toMatchObject({ state: 'declined' });
        yield* chat.operations.prompt({ text: 'hi', credential: CREDENTIAL });
        expect((yield* chats.settled(id))._tag).toBe('Idle');
        expect((yield* SubscriptionRef.get(world.calls)).calls).toEqual([]);
      }),
    ));

  it('lets a message sent meanwhile run at once, and its follow stream ends', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const { chat } = yield* owedAfterRestart(world);
        const { from, before } = yield* chat.operations.prompt({ text: 'hi' });
        const events = yield* collect(
          chat.operations.follow({ from, ends: before + 1 }),
        ).pipe(Effect.timeout('5 seconds'));
        expect(textsOf(events)).toContain('You said: hi');
        expect(events.at(-1)).toMatchObject({ _tag: 'Ended' });
      }),
    ));
});

describe('stopping a turn while a message waits for the next one', () => {
  it('drops the waiting message, ends Idle, and ends the message\u2019s follow stream', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const chats = yield* open(world.layer);
        world.agent.held.gate = yield* Deferred.make<void>();
        const { id, chat } = yield* chats.start('first');
        yield* chat.until((now) => now._tag === 'Running');
        const { from, before } = yield* chat.operations.prompt({
          text: 'second',
        });
        const following = yield* Effect.forkChild(
          collect(chat.operations.follow({ from, ends: before + 1 })),
        );
        yield* chat.operations.cancel().pipe(Effect.timeout('5 seconds'));
        const stopped = yield* chats.settled(id);
        expect(stopped._tag).toBe('Idle');
        expect(stopped.model.next).toBeNull();
        expect(
          world.agent.prompts.some((prompt) => prompt.includes('second')),
        ).toBe(false);
        const events = yield* Fiber.join(following).pipe(
          Effect.timeout('5 seconds'),
        );
        expect(events.at(-1)).toMatchObject({
          _tag: 'Ended',
          outcome: 'cancelled',
        });
        const kept = yield* world.read(
          Effect.flatMap(Chats, (each) => each.chat(PLUGIN, id)),
        );
        expect(kept).toMatchObject({ status: 'done', next: null });
      }),
    ));
});

describe('two prompts sent back to back', () => {
  it('keeps the ack of each until its prompt reads it', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        const chats = yield* open(world.layer);
        const { id, chat } = yield* chats.start('one');
        yield* chats.settled(id);
        for (const nonce of ['a', 'b'])
          chat.send({
            _tag: 'Prompted',
            text: nonce,
            model: null,
            credential: null,
            nonce,
            at: 1,
          });
        const settled = yield* chat.until(
          (now) =>
            now._tag === 'Idle' &&
            now.model.turns === 3 &&
            now.model.unkept.length === 0,
        );
        expect(Object.keys(settled.model.acks).sort()).toEqual(['a', 'b']);
      }),
    ));
});

describe('a Chat whose row cannot be read for a moment', () => {
  it('reads it again instead of calling it missing', () =>
    run(
      Effect.gen(function* () {
        const world = yield* worldOf();
        yield* world.read(
          Effect.flatMap(Chats, (each) =>
            each.create({ ...cutShort('c3', null), status: 'done' }),
          ),
        );
        let fails = 1;
        const flaky = Layer.effect(
          Chats,
          Effect.map(Effect.service(Chats), (inner) =>
            Chats.of({
              ...inner,
              chat: (plugin, chat) =>
                fails-- > 0
                  ? Effect.fail(
                      new ChatsFailed({ message: 'database is locked' }),
                    )
                  : inner.chat(plugin, chat),
            }),
          ),
        ).pipe(Layer.provide(chatsLayer({ plugins: world.plugins })));
        const chats = yield* open(
          layerOf(
            world.plugins,
            world.calls,
            world.agent,
            ['claude', 'codex'],
            flaky,
          ),
        );
        const idle = yield* chats
          .settled('c3')
          .pipe(Effect.timeout('5 seconds'));
        expect(idle._tag).toBe('Idle');
      }),
    ));
});
