import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { RpcTest } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { ChatsApi } from '@kestack/connect-cloud-contract/agent';
import { agents } from '../../services/agents/fake/index.js';
import { chats } from '../../services/chats/fake/index.js';
import { Live } from '../../services/live/contract/index.js';
import { make as makeLive } from '../../services/live/real/index.js';
import { chatsHandlers } from '../rpc/chats/real/index.js';
import { UpdateApi } from '../rpc/update/contract/index.js';
import { updateHandlers } from '../rpc/update/real/index.js';

const RPC = join(dirname(fileURLToPath(import.meta.url)), '..', 'rpc');

const fakeLayer = <S, Out>(fake: {
  readonly initial: S;
  readonly layer: (
    state: SubscriptionRef.SubscriptionRef<S>,
  ) => Layer.Layer<Out>;
}) => Layer.unwrap(Effect.map(SubscriptionRef.make(fake.initial), fake.layer));

const recording = () => {
  const called: Array<string> = [];
  const chat = {
    operations: {
      prompt: () =>
        Effect.sync(() => {
          called.push('chat.prompt');
          return { from: 0, before: 0 };
        }),
      answer: () => Effect.sync(() => void called.push('chat.answer')),
      cancel: () => Effect.sync(() => void called.push('chat.cancel')),
      follow: () => Stream.toQueue(Stream.empty, { capacity: 1 }),
    },
  };
  const live = Layer.effect(
    Live,
    Effect.tap(makeLive, (made) =>
      made.reach({
        cli: () => undefined,
        chats: () => ({
          model: { attention: {} },
          operations: {
            start: () =>
              Effect.sync(() => {
                called.push('chats.start');
                return { chat: 'c1' };
              }),
            wake: () => Effect.sync(() => void called.push('chats.wake')),
          },
          child: () => chat,
        }),
        changes: Stream.empty,
      }),
    ),
  );
  return { called, live };
};

describe('the server rpc handlers', () => {
  it('change a Chat only through its Operations', async () => {
    const { called, live } = recording();
    const layer = chatsHandlers.pipe(
      Layer.provide(Layer.mergeAll(fakeLayer(agents), fakeLayer(chats), live)),
    );
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const client = yield* RpcTest.makeClient(ChatsApi);
          yield* Stream.runDrain(
            client.Start({
              plugin: 'todos',
              target: 'computer-1',
              model: { provider: 'claude', model: 'claude-small' },
              text: 'hi',
              skill: null,
            }),
          );
          yield* Stream.runDrain(
            client.Send({ plugin: 'todos', chat: 'c1', text: 'again' }),
          );
          yield* client.Respond({
            plugin: 'todos',
            chat: 'c1',
            approval: 'a1',
            approve: true,
          });
          yield* client.Cancel({ plugin: 'todos', chat: 'c1' });
        }).pipe(Effect.provide(layer)),
      ),
    );
    expect(called).toEqual([
      'chats.start',
      'chat.prompt',
      'chats.wake',
      'chat.prompt',
      'chats.wake',
      'chat.answer',
      'chats.wake',
      'chat.cancel',
    ]);
  });

  it('update the apps through their Operation, and ask Connect to restart only when Cloud says so', async () => {
    const called: Array<string> = [];
    const live = Layer.effect(
      Live,
      Effect.tap(makeLive, (made) =>
        made.reach({
          cli: () => ({
            plugins: {
              operations: {
                update: () =>
                  Effect.sync(() => {
                    called.push('plugins.update');
                    return { switched: ['echo'], held: [] };
                  }),
              },
            },
            send: (message) => void called.push(message._tag),
          }),
          chats: () => undefined,
          changes: Stream.empty,
        }),
      ),
    );
    const answers = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const client = yield* RpcTest.makeClient(UpdateApi);
          const quiet = yield* client.Update({ restart: false });
          const restarting = yield* client.Update({ restart: true });
          return [quiet, restarting];
        }).pipe(Effect.provide(updateHandlers.pipe(Layer.provide(live)))),
      ),
    );
    expect(answers).toEqual([
      { switched: ['echo'], held: [], restarts: false },
      { switched: ['echo'], held: [], restarts: true },
    ]);
    expect(called).toEqual(['plugins.update', 'plugins.update', 'UpdateAsked']);
  });

  it('reach the app only through service contracts', () => {
    const files = readdirSync(RPC, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('/real/index.ts'))
      .map((file) => join(RPC, file));
    expect(files).toHaveLength(3);
    const reached = files.flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/from '(\.[^']+)'/g)]
        .map((match) => match[1]!)
        .filter((path) => !path.endsWith('/contract/index.js'))
        .map((path) => `${file}: ${path}`),
    );
    expect(reached).toEqual([]);
  });
});
