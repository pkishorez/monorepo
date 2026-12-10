import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Doors } from '../../../../services/doors/contract/index.ts';
import { Network } from '../../../../services/network/contract/index.ts';
import { type AccountShape, doorPlansOf, planOf } from './shared/index.ts';

export const workers: WorkersOf<typeof AccountShape> = {
  tidying: {
    each: doorPlansOf,
    run: (self, key) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const { plugin, keep } = planOf(key);
        const doors = yield* Doors;
        yield* doors.keepComputers(plugin, model.id, keep);
      }),
  },
};

type Setter<A> = { readonly set: (value: A) => Effect.Effect<void> };

export const data = {
  doors: {
    args: ({ model }: { readonly model: { readonly id: string } }) => ({
      account: model.id,
    }),
    read: ({
      args,
      set,
    }: Setter<ReadonlyArray<string>> & {
      readonly args: { readonly account: string };
    }) =>
      Effect.flatMap(Doors, (doors) =>
        Stream.runForEach(doors.known(args.account), set),
      ),
  },
  online: {
    read: ({ set }: Setter<boolean>) =>
      Effect.flatMap(Network, ({ online }) => Stream.runForEach(online, set)),
  },
};
