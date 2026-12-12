import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Cloud } from '../../../../../../services/cloud/contract/index.ts';
import type { ComputersShape, Release } from './shared/index.ts';

export const workers: WorkersOf<typeof ComputersShape> = {
  newComputer: {
    while: ({ model, props }) =>
      model.connecting || props.computers.length === 0,
    run: (self) =>
      Effect.gen(function* () {
        const cloud = yield* Cloud;
        const { model } = yield* self.get;
        yield* cloud.awaitComputer(model.account);
      }),
  },
  waiting: {
    while: ({ model, props }) =>
      !model.awaiting && props.computers.length === 0,
    run: (self) => self.send({ _tag: 'Waited' }),
  },
  arriving: {
    each: ({ model, props }) =>
      model.awaiting ? props.computers.slice(0, 1).map(({ id }) => id) : [],
    run: (self, computer) => self.send({ _tag: 'Arrived', computer }),
  },
};

export const data = {
  releases: {
    args: ({ model }: { readonly model: { readonly account: string } }) => ({
      account: model.account,
    }),
    read: ({
      args,
      set,
    }: {
      readonly args: { readonly account: string };
      readonly set: (releases: ReadonlyArray<Release>) => Effect.Effect<void>;
    }) =>
      Effect.flatMap(Cloud, (cloud) =>
        Stream.runForEach(cloud.releases(args.account), set),
      ),
  },
};
