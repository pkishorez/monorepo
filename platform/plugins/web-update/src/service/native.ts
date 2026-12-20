import { Effect, Queue, Stream } from 'effect';
import type {
  NativeChecked,
  NativeStatus,
  NativeVersion,
  WebUpdatePlugin,
} from '../contract/index.ts';
import {
  Checked,
  UpdateError,
  UpdateStatus,
  type Version,
  type WebUpdateAvailable,
} from './updates.ts';

const asked = <A>(why: string, run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (error) =>
      new UpdateError({
        why:
          error instanceof Error && error.message !== '' ? error.message : why,
      }),
  });

const versionOf = (version: NativeVersion): Version => ({
  ...version,
  bytes: version.files.reduce((sum, file) => sum + file.bytes, 0),
});

const checkedOf = (answer: NativeChecked): Checked => {
  switch (answer.state) {
    case 'Latest':
      return Checked.Latest();
    case 'Downloading':
      return Checked.Downloading({ version: answer.version });
    case 'Downloaded':
      return Checked.Downloaded({ version: answer.version });
    case 'NeedsNewerApp':
      return Checked.NeedsNewerApp({ version: answer.version });
  }
};

export const statusOf = (status: NativeStatus): UpdateStatus => {
  switch (status.state) {
    case 'Idle':
      return UpdateStatus.Idle();
    case 'Checking':
      return UpdateStatus.Checking();
    case 'Downloading':
      return UpdateStatus.Downloading({
        version: status.version,
        done: status.done,
        total: status.total,
      });
    case 'Downloaded':
      return UpdateStatus.Downloaded({ version: status.version });
    case 'NeedsNewerApp':
      return UpdateStatus.NeedsNewerApp({ version: status.version });
    case 'Failed':
      return UpdateStatus.Failed({ why: status.why });
  }
};

export const webUpdateOverNative = (
  plugin: WebUpdatePlugin,
): WebUpdateAvailable => ({
  _tag: 'Available',
  current: Effect.map(
    Effect.promise(() => plugin.current()),
    versionOf,
  ),
  check: Effect.map(
    asked('The app did not check for a new version.', () => plugin.check()),
    checkedOf,
  ),
  switchToNew: asked('The app did not switch to the new version.', () =>
    plugin.switchToNew(),
  ),
  status: Stream.callback<UpdateStatus>((queue) =>
    Effect.gen(function* () {
      yield* Effect.acquireRelease(
        Effect.promise(() =>
          plugin.addListener('status', (status) => {
            Queue.offerUnsafe(queue, statusOf(status));
          }),
        ),
        (handle) => Effect.promise(() => handle.remove()),
      );
      const now = yield* Effect.promise(() => plugin.status());
      Queue.offerUnsafe(queue, statusOf(now));
    }),
  ).pipe(Stream.changes),
});
