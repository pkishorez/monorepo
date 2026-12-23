import { Effect, Layer, Semaphore } from 'effect';
import { Processes } from '@kestack/cli-platform';
import { ConnectProcess } from '../contract/index.ts';

export const connectProcessLayer = Layer.effect(ConnectProcess)(
  Effect.gen(function* () {
    const processes = yield* Processes;
    const oneAtATime = yield* Semaphore.make(1);
    return {
      start: ({ file, env }) =>
        Effect.andThen(
          oneAtATime.takeScoped(1),
          processes.start({
            name: 'Connect',
            file,
            env,
            passOn: 'everything',
            stopWithin: '1 minute',
          }),
        ),
    };
  }),
);
