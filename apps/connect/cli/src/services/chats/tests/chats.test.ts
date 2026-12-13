import { Effect, Fiber } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { CHAT_CREDENTIAL_MAX_AGE } from '@kestack/connect-protocol/forward';
import { cleanUp, folder } from '../../../tests/fixtures/folders.js';
import {
  Chats,
  type KeptApproval,
  type KeptChat,
  type Stored,
} from '../contract/index.js';
import { layer as chatsLayer } from '../real/index.js';

afterEach(cleanUp);

const PLUGIN = 'todos';

const chatOf = (id: string): KeptChat => ({
  id,
  plugin: PLUGIN,
  computer: 'computer-1',
  target: 'computer-1',
  model: { provider: 'claude', model: 'claude-small' },
  session: null,
  title: null,
  status: 'running',
  startedAt: 1,
  updatedAt: 1,
  tokens: { input: 0, output: 0 },
  next: null,
  unseen: false,
  events: 0,
  skill: null,
});

const approvalOf = (chat: string): KeptApproval => ({
  id: 'a1',
  chat,
  call: 'call-a1',
  tool: 'delete_items',
  input: '{"ids":[1]}',
  risk: 'danger',
  state: 'waiting',
  result: null,
  failed: false,
  calledAt: null,
  told: false,
  askedAt: 1,
  answeredAt: null,
});

const noted = (text: string): Stored => ({
  kind: 'chat',
  event: { _tag: 'Noted', text, at: 1 },
});

const run = <A, E>(effect: Effect.Effect<A, E, Chats>, now?: () => number) =>
  Effect.runPromise(
    effect.pipe(
      Effect.provide(
        chatsLayer({
          plugins: folder(),
          ...(now === undefined ? {} : { now }),
        }),
      ),
    ),
  );

describe('editing a Chat', () => {
  it('waits for an append under way and never writes back an old count of events', () => {
    let during: (() => void) | null = null;
    const now = () => {
      const hook = during;
      during = null;
      hook?.();
      return 5;
    };
    return run(
      Effect.gen(function* () {
        const chats = yield* Chats;
        yield* chats.create(chatOf('c1'));
        let raced: Fiber.Fiber<void, unknown> | null = null;
        during = () => {
          raced = Effect.runFork(chats.append(PLUGIN, 'c1', noted('one')));
        };
        yield* chats.edit(PLUGIN, 'c1', { status: 'waiting' });
        yield* Fiber.join(raced!);
        yield* chats.append(PLUGIN, 'c1', noted('two'));
        const held = yield* chats.chat(PLUGIN, 'c1');
        expect(held).toMatchObject({ status: 'waiting', events: 2 });
      }),
      now,
    );
  });

  it('works out its change from the Chat as it is when it writes', () =>
    run(
      Effect.gen(function* () {
        const chats = yield* Chats;
        yield* chats.create({ ...chatOf('c2'), next: 'milk' });
        yield* chats.edit(PLUGIN, 'c2', (held) => ({
          next: `${held.next}\n\neggs`,
        }));
        expect((yield* chats.chat(PLUGIN, 'c2'))?.next).toBe('milk\n\neggs');
      }),
    ));
});

describe('answering a held call', () => {
  it('answers it once, and refuses a second answer without changing it', () =>
    run(
      Effect.gen(function* () {
        const chats = yield* Chats;
        yield* chats.create(chatOf('c3'));
        yield* chats.putApproval(PLUGIN, approvalOf('c3'));
        const answers = yield* Effect.all(
          [true, false].map((approve) =>
            Effect.result(
              chats.answer(PLUGIN, {
                chat: 'c3',
                approval: 'a1',
                approve,
                at: approve ? 10 : 20,
              }),
            ),
          ),
          { concurrency: 'unbounded' },
        );
        expect(answers.filter((each) => each._tag === 'Success')).toHaveLength(
          1,
        );
        const [held] = yield* chats.approvals(PLUGIN, 'c3');
        yield* chats.putApproval(PLUGIN, { ...held!, calledAt: 15 });
        const again = yield* Effect.flip(
          chats.answer(PLUGIN, {
            chat: 'c3',
            approval: 'a1',
            approve: true,
            at: 30,
          }),
        );
        expect(again.message).toBe(`That call was already ${held!.state}`);
        const [after] = yield* chats.approvals(PLUGIN, 'c3');
        expect(after).toMatchObject({
          state: held!.state,
          answeredAt: held!.answeredAt,
          calledAt: 15,
        });
        const none = yield* Effect.flip(
          chats.answer(PLUGIN, {
            chat: 'c3',
            approval: 'nope',
            approve: true,
            at: 30,
          }),
        );
        expect(none.message).toBe('This Chat holds no call nope');
      }),
    ));
});

describe('a Chat credential', () => {
  it('is forgotten when the Chat ends', () =>
    run(
      Effect.gen(function* () {
        const chats = yield* Chats;
        yield* chats.create(chatOf('c4'));
        yield* chats.keepCredential(PLUGIN, 'c4', 'signed');
        expect(yield* chats.credential(PLUGIN, 'c4')).toBe('signed');
        yield* chats.edit(PLUGIN, 'c4', { status: 'waiting' });
        expect(yield* chats.credential(PLUGIN, 'c4')).toBe('signed');
        yield* chats.edit(PLUGIN, 'c4', { status: 'done' });
        expect(yield* chats.credential(PLUGIN, 'c4')).toBeNull();
      }),
    ));

  it('is forgotten once it is too old to use', () => {
    let clock = 0;
    return run(
      Effect.gen(function* () {
        const chats = yield* Chats;
        yield* chats.keepCredential(PLUGIN, 'c5', 'old');
        yield* chats.keepCredential(PLUGIN, 'c6', 'kept');
        clock = CHAT_CREDENTIAL_MAX_AGE;
        expect(yield* chats.credential(PLUGIN, 'c5')).toBe('old');
        clock = CHAT_CREDENTIAL_MAX_AGE + 1;
        expect(yield* chats.credential(PLUGIN, 'c5')).toBeNull();
        yield* chats.keepCredential(PLUGIN, 'c7', 'new');
        clock = 0;
        expect(yield* chats.credential(PLUGIN, 'c6')).toBeNull();
        expect(yield* chats.credential(PLUGIN, 'c7')).toBe('new');
      }),
      () => clock,
    );
  });
});
