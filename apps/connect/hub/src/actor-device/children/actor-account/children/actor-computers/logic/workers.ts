import { Effect, Option, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Cloud } from '../../../../../../services/cloud/contract/index.ts';
import { Phone } from '../../../../../../services/phone/contract/index.ts';
import type { ComputersShape, Release } from './shared/index.ts';

const REFRESH_WITHIN = '15 seconds';

const TOO_SLOW = 'Cloud did not answer in time.';

const STOPPED = 'The refresh stopped unexpectedly.';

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
};

export const refreshingWorkers: WorkersOf<typeof ComputersShape, 'Refreshing'> =
  {
    refresh: {
      run: (self) =>
        Effect.gen(function* () {
          const cloud = yield* Cloud;
          const phone = yield* Phone;
          const { model } = yield* self.get;
          yield* phone.feel('tap');
          const missed = yield* cloud.refresh(model.account).pipe(
            Effect.as(null),
            Effect.timeoutOption(REFRESH_WITHIN),
            Effect.map(Option.getOrElse((): string | null => TOO_SLOW)),
            Effect.catchTag('Refused', ({ reason }) => Effect.succeed(reason)),
            Effect.catchDefect(() => Effect.succeed(STOPPED)),
          );
          yield* phone.feel(missed === null ? 'success' : 'failure');
          yield* self.send({ _tag: 'RefreshEnded', missed });
        }),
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
