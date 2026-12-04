import { Effect, Stream } from 'effect';
import type { InstanceOf, WorkersOf } from '@kestack/kabuki/types';
import { ConnectUiHost } from '@kestack/connect-plugin/ui';
import { Store } from '@kestack/std-toolkit/replica';
import {
  droppedKeys,
  listedOf,
  liveKeysOf,
  TodosReplica,
  type TodosShape,
} from './shared/index.ts';

const firstOf = (data: InstanceOf<typeof TodosShape>) =>
  listedOf(data)?.[0] ?? null;

export const workers: WorkersOf<typeof TodosShape> = {
  openFirst: {
    while: (self) =>
      self.props.route.page === undefined && firstOf(self) !== null,
    run: (self) =>
      Effect.flatMap(self.get, (now) => {
        const first = firstOf(now);
        return first === null
          ? Effect.void
          : self.send({
              _tag: 'FirstFound',
              computer: first.computer,
              name: first.name,
            });
      }),
  },
  prune: {
    run: (self) =>
      Effect.gen(function* () {
        const ui = yield* ConnectUiHost;
        const store = yield* Store;
        yield* Stream.runForEach(
          ui.instances.pipe(Stream.filter(({ live }) => live)),
          (now) =>
            Effect.gen(function* () {
              const saved = (yield* store.list)
                .filter(({ replica }) => replica === TodosReplica.name)
                .map(({ key }) => key);
              const keys = droppedKeys(saved, liveKeysOf(now));
              if (keys.length === 0) return;
              yield* Effect.forEach(
                keys,
                (key) => store.remove(TodosReplica, key),
                { discard: true },
              );
              yield* self.send({ _tag: 'Dropped', keys });
            }).pipe(Effect.ignore),
        );
      }),
  },
};
