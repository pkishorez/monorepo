import { Effect, Stream } from 'effect';
import type { InstanceOf, WorkersOf } from '@kestack/kabuki/types';
import { PluginLinks } from '@kestack/connect-plugin/ui';
import { Store } from '@kestack/std-toolkit/replica';
import { TodosPlugin } from '@kestack/connect-plugin-todos/api';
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
        const links = yield* PluginLinks;
        const store = yield* Store;
        yield* Stream.runForEach(
          links
            .instances(TodosPlugin.name)
            .pipe(Stream.filter(({ live }) => live)),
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
