import { randomBytes } from 'node:crypto';
import { Clock, Effect, Stream } from 'effect';
import { ChatNotFound, ChatRefused } from '@kestack/connect-protocol/agent';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { Chats } from '../../../../../../services/chats/contract/index.js';
import { type ChatShape, isOff } from './shared/index.js';

type ChatSelf = SelfOf<typeof ChatShape>;

const STOPPABLE = new Set(['Running', 'Cancelling', 'Waiting']);

const nonceOf = () => randomBytes(9).toString('base64url');

const ready = (self: ChatSelf) =>
  Effect.gen(function* () {
    const held = yield* self.until(({ state }) => state._tag !== 'Recovering');
    if (held.state._tag === 'Gone')
      return yield* new ChatNotFound({ chat: held.model.chat });
    return held;
  });

const delivered = (sent: string) =>
  sent === 'refused' || sent === 'ignored'
    ? Effect.fail(new ChatRefused({ why: 'This Chat cannot take that now' }))
    : Effect.void;

export const operations = {
  prompt: (self, { text, model, credential }) =>
    Effect.gen(function* () {
      const held = yield* ready(self);
      const provider = held.model.kept!.model.provider;
      if (isOff(held))
        return yield* new ChatRefused({
          why: `${provider} is off on this Computer`,
        });
      if (model !== undefined && model.provider !== provider)
        return yield* new ChatRefused({
          why: `This Chat runs on ${provider}; start a new Chat for ${model.provider}`,
        });
      const nonce = nonceOf();
      yield* delivered(
        yield* self.send({
          _tag: 'Prompted',
          text,
          model: model ?? null,
          credential: credential ?? null,
          nonce,
          at: yield* Clock.currentTimeMillis,
        }),
      );
      const acked = yield* self.until(
        ({ model: now }) => now.acked?.nonce === nonce,
      );
      return {
        from: acked.model.acked!.from,
        before: acked.model.acked!.before,
      };
    }),
  answer: (self, { approval, approve, credential }) =>
    Effect.gen(function* () {
      const held = yield* ready(self);
      if (!held.model.approvals.some((each) => each.id === approval))
        return yield* new ChatRefused({
          why: `This Chat holds no call ${approval}`,
        });
      const nonce = nonceOf();
      yield* delivered(
        yield* self.send({
          _tag: 'Answered',
          approval,
          approve,
          credential: credential ?? null,
          nonce,
          at: yield* Clock.currentTimeMillis,
        }),
      );
      const answered = yield* self.until(({ model }) =>
        model.approvals.some(
          (each) => each.id === approval && each.state !== 'waiting',
        ),
      );
      const done = answered.model.approvals.find(
        (each) => each.id === approval,
      )!;
      if (done.by !== nonce)
        return yield* new ChatRefused({
          why: `That call was already ${done.state}`,
        });
    }),
  cancel: (self) =>
    Effect.gen(function* () {
      const held = yield* ready(self);
      if (!STOPPABLE.has(held.state._tag)) return;
      yield* self.send({
        _tag: 'CancelAsked',
        at: yield* Clock.currentTimeMillis,
      });
      yield* self.until(({ state }) => !STOPPABLE.has(state._tag));
    }),
  follow: (self, { from, ends }) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const held = yield* ready(self);
        const chats = yield* Chats;
        yield* Effect.acquireRelease(self.send({ _tag: 'Watched' }), () =>
          self.send({ _tag: 'Unwatched' }),
        );
        return chats
          .events(held.model.plugin, held.model.chat, { from, ends })
          .pipe(
            Stream.mapError(({ message }) => new ChatRefused({ why: message })),
          );
      }),
    ),
} satisfies OperationsOf<typeof ChatShape>;
