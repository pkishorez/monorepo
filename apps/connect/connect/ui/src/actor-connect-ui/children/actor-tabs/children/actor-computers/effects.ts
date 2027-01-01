import { Effect, Schedule } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import {
  KnownApps,
  KnownComputers,
  KnownNews,
} from '../../../../../replica/index.ts';
import { CloudUi } from '../../../../../services/cloud-ui/contract/index.ts';
import type { ComputersShape } from './shape.ts';

export const reload = (self: SelfOf<typeof ComputersShape>) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    const which = { account: props.account.id };
    yield* Effect.all(
      [
        KnownComputers.effect.latest(which),
        KnownApps.effect.latest(which),
        KnownNews.effect.latest(which),
      ],
      { concurrency: 'unbounded', discard: true },
    );
    yield* (yield* CloudUi).release.check;
  }).pipe(
    Effect.ignoreCause({ log: true }),
    Effect.andThen(self.send({ _tag: 'Reloaded' })),
  );

export const lookAgain = (self: SelfOf<typeof ComputersShape>) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    yield* KnownComputers.effect.latest({ account: props.account.id });
  }).pipe(Effect.ignore, Effect.repeat(Schedule.spaced('3 seconds')));
