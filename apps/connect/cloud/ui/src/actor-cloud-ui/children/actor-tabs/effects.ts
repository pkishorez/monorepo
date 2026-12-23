import { Effect, Schedule } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { AppCode } from '../../../services/app-code/contract/index.ts';
import { Back } from '../../../services/back/contract/index.ts';
import type { TabsShape } from './shape.ts';
import { appAt } from './shared/index.ts';

type Self = SelfOf<typeof TabsShape>;

const TRY_AGAIN = Schedule.min([
  Schedule.exponential('5 seconds'),
  Schedule.spaced('10 minutes'),
]);

export const forget = (self: Self, app: string) =>
  self.send({ _tag: 'AppGone', app });

export const goBack = (self: Self) =>
  Effect.gen(function* () {
    yield* (yield* Back).pressed;
    yield* self.send({ _tag: 'Went', to: { _tag: 'Computers' } });
  });

export const keepCode = (self: Self, which: string) =>
  Effect.gen(function* () {
    const app = appAt(yield* self.get, which);
    if (app !== undefined) yield* (yield* AppCode).get(app);
  }).pipe(Effect.retry(TRY_AGAIN), Effect.ignoreCause({ log: true }));
