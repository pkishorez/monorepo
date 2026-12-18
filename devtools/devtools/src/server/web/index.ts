import { stat } from 'node:fs/promises';
import path from 'node:path';
import { Effect, Layer } from 'effect';

import { fakesLive } from './fakes.js';
import { guardLive } from './guard.js';
import { shotsLive } from './shots.js';
import { uiLive } from './ui.js';

export { isServerPath, pagePaths } from './ui.js';

export function webLive(options: {
  readonly port: number;
  readonly ownOrigins: ReadonlyArray<string>;
  readonly uiRoot: string;
  readonly skipUiCheck: boolean;
  readonly version: string;
  readonly endpoints: Readonly<Record<string, string>>;
}) {
  return Layer.unwrap(
    Effect.gen(function* () {
      if (!options.skipUiCheck) yield* assertUi(options.uiRoot);
      return Layer.mergeAll(
        uiLive(options),
        fakesLive,
        shotsLive,
        guardLive(options),
      );
    }),
  );
}

const assertUi = Effect.fn('assertUi')(function* (uiRoot: string) {
  const indexPath = path.join(uiRoot, 'index.html');
  const info = yield* Effect.tryPromise({
    try: () => stat(indexPath),
    catch: () =>
      new Error(
        `DevTools UI is missing at ${indexPath}. Reinstall the package or run its full build.`,
      ),
  });
  if (!info.isFile()) {
    return yield* Effect.fail(
      new Error(`DevTools UI entry is not a file: ${indexPath}`),
    );
  }
});
