import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { KnownComputers, KnownReleases } from '../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { NewBuild } from '../../../../../services/new-build/contract/index.ts';
import type { ComputersShape } from './shape.ts';

export const tellToCheck = Command.make('tellToCheck', {
  args: Schema.Struct({
    computers: Schema.Array(
      Schema.Struct({ address: Schema.String, key: Schema.String }),
    ),
  }),
  run: ({ computers }) =>
    Effect.flatMap(ConnectServer, ({ checkWithCloud }) =>
      Effect.forEach(computers, (at) => Effect.ignore(checkWithCloud(at)), {
        concurrency: 'unbounded',
        discard: true,
      }),
    ),
});

export const reload = (self: SelfOf<typeof ComputersShape>) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    const which = { account: props.account.id };
    yield* Effect.all(
      [
        KnownComputers.effect.refresh(which),
        KnownReleases.effect.refresh(which),
      ],
      { discard: true },
    );
    yield* Effect.all(
      [
        KnownComputers.effect.snapshot(which),
        KnownReleases.effect.snapshot(which),
      ],
      { concurrency: 'unbounded', discard: true },
    );
  }).pipe(
    Effect.ignoreCause({ log: true }),
    Effect.andThen(self.send({ _tag: 'Reloaded' })),
  );

export const watchPage = (self: SelfOf<typeof ComputersShape>) =>
  Effect.flatMap(NewBuild, ({ isReady }) =>
    Stream.runForEach(isReady, (isOld) =>
      self.send({ _tag: 'PageSaid', isOld }),
    ),
  );

export const takeNewPage = Command.make('takeNewPage', {
  args: Schema.Struct({}),
  run: () => Effect.flatMap(NewBuild, ({ take }) => take),
});
