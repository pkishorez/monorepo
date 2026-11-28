import { Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { inTab } from '@kestack/connect/plugin/tab';
import { BotApi } from '../rpc/bot/contract/index.js';
import { fakeAgent } from '../services/agent/fake/index.js';
import { botServer } from '../index.js';
import { DIRECTORY, SELF } from './world.js';

const inATab = Effect.gen(function* () {
  const protocol = yield* inTab(botServer(fakeAgent), {
    database: 'bot-test',
    host: {
      self: SELF,
      directory: Stream.concat(Stream.make(DIRECTORY), Stream.never),
    },
  });
  const context = yield* Layer.build(protocol);
  return yield* RpcClient.make(BotApi).pipe(Effect.provideContext(context));
});

describe('the bot Plugin Server in a tab, on the fake agent', () => {
  it('lists the MCPs, makes a Session, and streams a reply over its Plugin API', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const bot = yield* inATab;
        const [mcps] = yield* Stream.runCollect(Stream.take(bot.Mcps(), 1));
        expect(mcps!.filter(({ available }) => available)).toHaveLength(2);
        const made = yield* bot.Create({
          id: 'one',
          mcps: [{ computer: 'bob', plugin: 'todos' }],
        });
        expect(made.value.title).toBe('New chat');
        const sent = yield* bot.Send({ session: 'one', id: 'm1', text: 'Hi' });
        expect(sent.value.parts).toEqual([{ _tag: 'Text', text: 'Hi' }]);
        const replies = yield* Stream.runCollect(
          bot.Messages({ session: 'one', '>': null }).pipe(
            Stream.flattenIterable,
            Stream.filter(({ value }) => value.role === 'assistant'),
            Stream.takeUntil(({ value }) => value.state === 'done'),
          ),
        );
        const reply = replies.at(-1)!.value;
        expect(reply.parts.map(({ _tag }) => _tag)).toEqual(['Tool', 'Text']);
        const missing = yield* Effect.flip(
          bot.SetMcps({ session: 'nope', mcps: [] }),
        );
        expect(missing._tag).toBe('SessionNotFound');
      }).pipe(Effect.scoped),
    ));
});
