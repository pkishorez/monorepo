import { Effect } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { Chats } from '../../../../services/chats/contract/index.js';
import { attentionOf, type ChatsShape } from './shared/index.js';

const recover = (self: SelfOf<typeof ChatsShape, 'Recovering'>) =>
  Effect.gen(function* () {
    const chats = yield* Chats;
    const { model } = yield* self.get;
    const kept = yield* chats.kept.pipe(
      Effect.tapError((failed) =>
        Effect.logWarning(`Chats could not be recovered: ${failed.message}`),
      ),
      Effect.orElseSucceed(() => []),
    );
    yield* self.send({
      _tag: 'Recovered',
      cutShort: kept
        .filter((chat) => chat.status === 'running')
        .map((chat) => ({ plugin: chat.plugin, chat: chat.id })),
      attention: kept.flatMap((chat) => {
        const seen = attentionOf(
          model.computerId,
          chat.plugin,
          chat.id,
          chat.status,
          chat.unseen,
          chat.updatedAt,
        );
        return seen === null ? [] : [seen];
      }),
    });
  });

export const recoveringWorkers: WorkersOf<typeof ChatsShape, 'Recovering'> = {
  recover: { run: recover },
};
