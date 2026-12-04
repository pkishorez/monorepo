import { Cause, Effect, Exit, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import {
  Agent,
  AgentFailed,
} from '../../../../services/agent/contract/index.ts';
import { Chats } from '../../../capabilities/chats/contract/index.ts';
import { Mcps } from '../../../capabilities/mcps/contract/index.ts';
import type { ChatShape } from './shared/index.ts';

const problemOf = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  if (error instanceof AgentFailed) return error.problem;
  return error instanceof Error ? error.message : String(error);
};

export const workers: WorkersOf<typeof ChatShape> = {
  reply: {
    while: ({ props }) => !props.stopping,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const chats = yield* Chats;
        const reach = yield* (yield* Mcps).reach(model.mcps);
        const exit = yield* (yield* Agent)
          .run({
            chat: model.chat,
            prompt: model.prompt,
            web: model.web,
            ...reach,
          })
          .pipe(
            Stream.runForEach((parts) => chats.write(model, parts)),
            Effect.exit,
          );
        yield* chats.finish(
          model,
          Exit.isSuccess(exit)
            ? { state: 'done', problem: null }
            : Cause.hasInterruptsOnly(exit.cause)
              ? { state: 'cancelled', problem: null }
              : { state: 'failed', problem: problemOf(exit.cause) },
        );
        yield* self.send({ _tag: 'Ended' });
      }),
  },
  stop: {
    while: ({ props }) => props.stopping,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        yield* (yield* Agent).cancel(model.chat);
        yield* (yield* Chats).finish(model, {
          state: 'cancelled',
          problem: null,
        });
        yield* self.send({ _tag: 'Ended' });
      }),
  },
};
