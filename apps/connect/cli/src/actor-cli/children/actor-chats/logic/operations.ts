import { randomBytes } from 'node:crypto';
import { Clock, Effect } from 'effect';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { type ChatsShape, isAwake, keyOf } from './shared/index.js';

const newChatId = (at: number) =>
  `${at.toString(36).padStart(9, '0')}${randomBytes(6).toString('base64url')}`;

const ready = (self: SelfOf<typeof ChatsShape>) =>
  self.until(({ state }) => state._tag === 'Ready');

export const operations = {
  start: (self, { plugin, target, model, skill }) =>
    Effect.gen(function* () {
      const { model: held } = yield* ready(self);
      const at = yield* Clock.currentTimeMillis;
      const chat = newChatId(at);
      yield* self.send({
        _tag: 'ChatAsked',
        plugin,
        chat,
        fresh: { computer: held.computerId, target, model, skill, at },
      });
      yield* self.until(isAwake(keyOf(plugin, chat)));
      return { chat };
    }),
  wake: (self, { plugin, chat }) =>
    Effect.gen(function* () {
      yield* ready(self);
      yield* self.send({ _tag: 'Woken', plugin, chat });
      yield* self.until(isAwake(keyOf(plugin, chat)));
    }),
} satisfies OperationsOf<typeof ChatsShape>;
