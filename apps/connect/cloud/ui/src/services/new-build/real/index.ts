import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { pwaClient } from '@kestack/kabuki/pwa';
import { NewBuild } from '../contract/index.ts';

export const pwaNewBuildLayer = Layer.succeed(NewBuild)({
  isReady: Stream.unwrap(
    Effect.map(pwaClient, ({ status }) => SubscriptionRef.changes(status)),
  ).pipe(
    Stream.map(({ _tag }) => _tag === 'UpdateReady'),
    Stream.changes,
  ),
  take: Effect.flatMap(pwaClient, ({ applyUpdate }) => applyUpdate),
});
