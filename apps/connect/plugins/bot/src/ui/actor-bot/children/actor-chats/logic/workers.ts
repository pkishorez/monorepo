import { Effect } from 'effect';
import type { InstanceOf, WorkersOf } from '@kestack/kabuki/types';
import { type ChatsShape, sectionsOf } from './shared/index.ts';

const firstOf = (data: InstanceOf<typeof ChatsShape>) =>
  sectionsOf(data).flatMap(({ key, chats }) =>
    chats.map(({ id }) => ({ key, chat: id })),
  )[0] ?? null;

export const workers: WorkersOf<typeof ChatsShape> = {
  openFirst: {
    while: (self) => self.props.current === null && firstOf(self) !== null,
    run: (self) =>
      Effect.flatMap(self.get, (now) => {
        const first = firstOf(now);
        return first === null
          ? Effect.void
          : self.send({ _tag: 'FirstFound', ...first });
      }),
  },
};
