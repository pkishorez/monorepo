import { Effect, Schedule } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import {
  Chats,
  type Write,
} from '../../../../../../../services/chats/contract/index.js';
import type { Approval, ChatShape } from '../shared/index.js';
import { whyOf } from './reach.js';

type ChatSelf = SelfOf<typeof ChatShape>;

const AGAIN = Schedule.spaced('1 second');

const BATCH = 50;

const keptOf = (approval: Approval, chat: string) => {
  const { by: _, ...kept } = approval;
  return { ...kept, chat };
};

export const log = (self: ChatSelf) =>
  Effect.gen(function* () {
    const chats = yield* Chats;
    const { model } = yield* self.get;
    const writes: ReadonlyArray<Write> = model.unkept
      .slice(0, BATCH)
      .map((each) =>
        each._tag === 'Approval'
          ? {
              _tag: 'Approval',
              approval: keptOf(each.approval, model.chat),
            }
          : each,
      );
    yield* chats.write(model.plugin, model.chat, writes).pipe(
      Effect.tapCause((cause) =>
        Effect.logWarning(
          `Chat ${model.chat} in ${model.plugin} could not be kept: ${whyOf(cause)}`,
        ),
      ),
      Effect.retry(AGAIN),
      Effect.orDie,
    );
    yield* self.send({ _tag: 'Logged', count: writes.length });
  });
