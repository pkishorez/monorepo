import { Effect, Layer } from 'effect';
import { Disk } from './contract.ts';

export const FAKE_SCRATCH = '/fake/code/scratch';

export const fakeDisk = (commands: ReadonlyArray<string>) =>
  Layer.succeed(
    Disk,
    Disk.of({
      find: (command) =>
        Effect.succeed(
          commands.includes(command) ? `/fake/bin/${command}` : null,
        ),
      scratch: Effect.succeed(FAKE_SCRATCH),
    }),
  );
