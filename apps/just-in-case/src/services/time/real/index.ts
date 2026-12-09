import { Clock, Layer, Stream } from 'effect';
import { Time } from '../contract/index.ts';

/** The device's clock, told again every 15 seconds so open pages count on. */
export const timeLayer = Layer.succeed(
  Time,
  Time.of({
    now: Clock.currentTimeMillis,
    changes: Stream.mapEffect(
      Stream.tick('15 seconds'),
      () => Clock.currentTimeMillis,
    ),
  }),
);
