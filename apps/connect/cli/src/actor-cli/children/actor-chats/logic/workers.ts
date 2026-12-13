import { Effect, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { Chats } from '../../../../services/chats/contract/index.js';
import type { ChatsShape } from './shared/index.js';

type ChatsSelf = SelfOf<typeof ChatsShape>;

const asked = (self: ChatsSelf) =>
  Effect.gen(function* () {
    const chats = yield* Chats;
    const again = yield* chats.recover.pipe(
      Effect.tapError((failed) =>
        Effect.logWarning(`Chats could not be recovered: ${failed.message}`),
      ),
      Effect.orElseSucceed(() => []),
    );
    for (const { plugin, chat } of again)
      yield* self.send({ _tag: 'TurnAsked', plugin, chat });
    yield* chats.asked.pipe(
      Stream.runForEach(({ plugin, chat }) =>
        self.send({ _tag: 'TurnAsked', plugin, chat }),
      ),
    );
  });

export const workers: WorkersOf<typeof ChatsShape> = {
  asked: { run: asked },
};
