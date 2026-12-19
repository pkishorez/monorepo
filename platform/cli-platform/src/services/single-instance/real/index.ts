import { randomUUID } from 'node:crypto';
import { renameSync, rmSync } from 'node:fs';
import { Duration, Effect, Layer } from 'effect';
import { messageOf } from '../../../shared/index.ts';
import { Folder } from '../../folder/contract/index.ts';
import {
  AlreadyRunning,
  SingleInstance,
  SingleInstanceFailed,
} from '../contract/index.ts';
import { answerAt, listenAt, stop } from './socket.ts';
import { socketPathOf } from './place.ts';

const FOR_ANOTHER_TO_SHOW = Duration.millis(100);

const failed = (cause: unknown) =>
  new SingleInstanceFailed({
    message: `Could not tell whether it is already running: ${messageOf(cause)}`,
  });

const claim = (path: string) =>
  Effect.gen(function* () {
    if ((yield* answerAt(path)) !== null) return yield* new AlreadyRunning();
    const me = randomUUID();
    const mine = `${path}.${me.slice(0, 8)}`;
    yield* Effect.acquireRelease(
      Effect.mapError(listenAt(mine, me), failed),
      stop,
    );
    yield* Effect.try({ try: () => renameSync(mine, path), catch: failed });
    yield* Effect.sleep(FOR_ANOTHER_TO_SHOW);
    if ((yield* answerAt(path)) !== me) return yield* new AlreadyRunning();
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => rmSync(path, { force: true })),
    );
  });

export const singleInstanceLayer = Layer.effect(SingleInstance)(
  Effect.map(Folder, (folder) => ({
    claim: folder
      .path('running.sock')
      .pipe(
        Effect.mapError(failed),
        Effect.map(socketPathOf),
        Effect.flatMap(claim),
      ),
  })),
);
