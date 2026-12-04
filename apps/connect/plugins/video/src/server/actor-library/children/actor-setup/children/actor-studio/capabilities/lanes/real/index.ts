import { Effect, Layer, Semaphore } from 'effect';
import { type Lane, Lanes } from '../contract/index.ts';

const WIDTH: Record<Lane, number> = { network: 3, heavy: 1 };

export const lanesLayer = () =>
  Layer.effect(
    Lanes,
    Effect.gen(function* () {
      const lanes: Record<Lane, Semaphore.Semaphore> = {
        network: yield* Semaphore.make(WIDTH.network),
        heavy: yield* Semaphore.make(WIDTH.heavy),
      };
      return Lanes.of({ take: (lane) => lanes[lane].withPermits(1) });
    }),
  );
