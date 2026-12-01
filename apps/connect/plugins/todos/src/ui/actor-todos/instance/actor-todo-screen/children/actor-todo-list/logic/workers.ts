import { Effect, Schedule } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { atOf, PluginUi } from '@kestack/connect/plugin/ui';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
import type { TodoListShape } from './shared/index.ts';

const EVERY = '10 seconds';

const sameRefs = (a: ReadonlyArray<string>, b: ReadonlyArray<string>) =>
  a.length === b.length && a.every((ref, at) => ref === b[at]);

export const workers: WorkersOf<typeof TodoListShape> = {
  assets: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const rpc = yield* PluginUi.rpc(TodosPlugin);
        const refs = yield* Effect.scoped(
          Effect.flatMap(rpc.at(atOf(model.key)), (todos) =>
            todos === null ? Effect.succeed(model.assets) : todos.Assets(),
          ),
        ).pipe(Effect.timeout(EVERY));
        if (!sameRefs(refs, model.assets))
          yield* self.send({ _tag: 'AssetsHeard', refs });
      }).pipe(
        Effect.ignore,
        Effect.repeat(Schedule.spaced(EVERY)),
        Effect.asVoid,
      ),
  },
};
