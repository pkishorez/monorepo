import { isAbsolute, join, posix } from 'node:path';

import { Effect } from 'effect';

import { Snapshots } from '../../../services/snapshots/contract/index.js';
import type { ShotAt } from '../contract/index.js';

export const shotsFolder = ({ root, branch, path }: ShotAt) =>
  Effect.gen(function* () {
    const inside = posix.normalize(path);
    if (isAbsolute(path) || inside === '..' || inside.startsWith('../'))
      return null;
    const snapshots = yield* Snapshots;
    const { source } = yield* snapshots.open(root, branch);
    return source.kind === 'disk'
      ? join(source.folder, inside, '.shots')
      : null;
  });
