import { Effect } from 'effect';
import { MessagesToSend } from '../../../../../../replica/index.ts';
import {
  messagesToSendSeen,
  onComputer,
  sentMessages,
} from '../../../shared/index.ts';
import type { Self } from './one-file.ts';

export const giveBack = (self: Self, promptId: string) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const message = messagesToSendSeen(now).find(
      (one) => one.promptId === promptId,
    );
    const sent = yield* sentMessages;
    if (
      message === undefined ||
      sent.some(({ chatId }) => chatId === message.chatId)
    )
      return;
    yield* MessagesToSend.effect.update(
      onComputer(now.props),
      promptId,
      (one) => ({ ...one, isTakenBack: true }),
    );
  }).pipe(Effect.ignoreCause({ log: true }));
