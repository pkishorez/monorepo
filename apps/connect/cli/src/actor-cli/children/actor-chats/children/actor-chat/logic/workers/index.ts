import { Effect } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import type { ChatShape } from '../shared/index.js';
import { runTurns } from './turn.js';

type ChatSelf = SelfOf<typeof ChatShape, 'Running'>;

const turns = (self: ChatSelf) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    yield* runTurns({
      plugin: model.plugin,
      chat: model.chat,
      computerId: model.computerId,
      local: Effect.map(self.get, ({ props }) => props.local),
    });
    yield* self.send({ _tag: 'TurnsDone' });
  });

export const runningWorkers: WorkersOf<typeof ChatShape, 'Running'> = {
  turns: { run: turns },
};
