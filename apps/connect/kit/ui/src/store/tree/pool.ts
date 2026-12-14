// oxlint-disable-next-line typescript/triple-slash-reference -- each Plugin compiles this source, and sees the wildcard module only through this reference
/// <reference path="./worker.d.ts" />

import SQLiteWorker from '@kestack/std-toolkit/db/sqlite/opfs/worker?worker&inline';
import {
  OpfsSQLite,
  type SQLitePool,
} from '@kestack/std-toolkit/db/sqlite/opfs';

const NAME = 'connect-plugin';

type Here = {
  readonly Worker?: unknown;
  readonly BroadcastChannel?: unknown;
  readonly navigator?: {
    readonly locks?: unknown;
    readonly storage?: { readonly getDirectory?: unknown };
  };
};

const canKeep = () => {
  const here = globalThis as Here;
  return (
    here.Worker !== undefined &&
    here.BroadcastChannel !== undefined &&
    here.navigator?.locks !== undefined &&
    here.navigator.storage?.getDirectory !== undefined
  );
};

let pool: SQLitePool | null | undefined;

export const poolHere = (): SQLitePool | null =>
  (pool ??= canKeep()
    ? OpfsSQLite.pool({
        name: NAME,
        worker: (options) => new SQLiteWorker(options),
      })
    : null);
