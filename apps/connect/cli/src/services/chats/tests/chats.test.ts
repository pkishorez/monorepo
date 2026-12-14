import { Effect, Fiber, Stream } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import type { ChatEvent } from '@kestack/connect-plugin-contract/shared';
import { cleanUp, folder } from '../../../tests/fixtures/folders.js';
import {
  Chats,
  type KeptApproval,
  type KeptChat,
  type Write,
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
  status: 'done',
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

const event = (value: ChatEvent): Write => ({
  _tag: 'Event',
  event: { kind: 'chat', at: value.at, data: JSON.stringify(value) },
});

const noted = (text: string) => event({ _tag: 'Noted', text, at: 1 });

const ended = event({ _tag: 'Ended', outcome: 'completed', at: 2 });

const run = <A, E>(effect: Effect.Effect<A, E, Chats>) =>
  Effect.runPromise(
    effect.pipe(Effect.provide(chatsLayer({ plugins: folder() }))),
  );

describe('writing a Chat', () => {
  it('keeps writes in order, events and edits alike, and never loses a count of events', () =>
    run(
      Effect.gen(function* () {
        const chats = yield* Chats;
        yield* chats.create(chatOf('c1'));
        yield* Effect.all(
          [
            chats.write(PLUGIN, 'c1', [
              noted('one'),
              { _tag: 'Row', edit: { status: 'running' } },
            ]),
            chats.write(PLUGIN, 'c1', [
              noted('two'),
              { _tag: 'Row', edit: { status: 'waiting' } },
            ]),
          ],
          { concurrency: 'unbounded' },
        );
        expect(yield* chats.chat(PLUGIN, 'c1')).toMatchObject({
          status: 'waiting',
          events: 2,
        });
      }),
    ));

  it('puts an approval in or over the one it had', () =>
    run(
      Effect.gen(function* () {
        const chats = yield* Chats;
        yield* chats.create(chatOf('c2'));
        yield* chats.write(PLUGIN, 'c2', [
          { _tag: 'Approval', approval: approvalOf('c2') },
        ]);
        yield* chats.write(PLUGIN, 'c2', [
          {
            _tag: 'Approval',
            approval: { ...approvalOf('c2'), state: 'approved', answeredAt: 5 },
          },
        ]);
        expect(yield* chats.approvals(PLUGIN, 'c2')).toEqual([
          { ...approvalOf('c2'), state: 'approved', answeredAt: 5 },
        ]);
      }),
    ));

  it('writes a batch whole or not at all, so the same batch can be written again', () =>
    run(
      Effect.gen(function* () {
        const chats = yield* Chats;
        yield* chats.create(chatOf('c4'));
        const broken: Write = {
          _tag: 'Row',
          edit: { tokens: { input: Number.NaN, output: 0 } },
        };
        yield* Effect.flip(chats.write(PLUGIN, 'c4', [noted('one'), broken]));
        expect(yield* chats.chat(PLUGIN, 'c4')).toMatchObject({ events: 0 });
        yield* chats.write(PLUGIN, 'c4', [noted('one')]);
        expect(yield* chats.chat(PLUGIN, 'c4')).toMatchObject({ events: 1 });
        const seen = yield* Stream.runCollect(
          chats
            .events(PLUGIN, 'c4', { from: 0, ends: null })
            .pipe(Stream.take(1)),
        );
        expect(Array.from(seen)).toEqual([
          { _tag: 'Noted', text: 'one', at: 1 },
        ]);
      }),
    ));

  it('refuses to write a Chat it does not hold', () =>
    run(
      Effect.gen(function* () {
        const chats = yield* Chats;
        const failed = yield* Effect.flip(
          chats.write(PLUGIN, 'nope', [noted('lost')]),
        );
        expect(failed.message).toBe('No Chat nope');
      }),
    ));
});

describe('following a Chat', () => {
  it('replays from an event, follows what is written later, and stops after the turn ends it was asked to', () =>
    run(
      Effect.gen(function* () {
        const chats = yield* Chats;
        yield* chats.create(chatOf('c3'));
        yield* chats.write(PLUGIN, 'c3', [noted('before'), ended]);
        const following = yield* Effect.forkChild(
          Stream.runCollect(chats.events(PLUGIN, 'c3', { from: 1, ends: 2 })),
        );
        yield* Effect.sleep('20 millis');
        yield* chats.write(PLUGIN, 'c3', [
          noted('after'),
          ended,
          noted('late'),
        ]);
        const seen = Array.from(yield* Fiber.join(following));
        expect(seen.map((each) => each._tag)).toEqual([
          'Ended',
          'Noted',
          'Ended',
        ]);
      }),
    ));
});
