import { Effect, Stream } from 'effect';
import type { FileNotFound, HostRefused } from '@kestack/connect-host-contract';
import type { HostService } from '../../../services/host/contract/index.js';
import { KeepFailed, type Keeper } from './shared/index.js';

export const CANNOT_KEEP = 'This device can’t keep files for offline use';

const whyOf = (cause: FileNotFound | HostRefused) =>
  cause._tag === 'FileNotFound' ? `${cause.path} is not there` : cause.why;

export const unkeptKeeper = (computer: string, host: HostService): Keeper => ({
  keep: () => Effect.fail(new KeepFailed({ why: CANNOT_KEEP })),
  kept: Stream.make([]),
  get: () => Effect.fail(new KeepFailed({ why: CANNOT_KEEP })),
  drop: () => Effect.void,
  link: (path) =>
    host.fileLink({ computer, path }).pipe(
      Effect.map(({ url }) => url),
      Effect.mapError(
        (cause) =>
          new KeepFailed({
            why: `Connect would not link this file: ${whyOf(cause)}`,
          }),
      ),
    ),
});
