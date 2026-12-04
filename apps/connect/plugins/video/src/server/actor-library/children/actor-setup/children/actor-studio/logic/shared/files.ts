import { Effect } from 'effect';
import { Disk } from '../../../../../../../services/disk/contract/index.ts';
import { EdgeFailed } from '../../../../../../../services/programs/contract/index.ts';
import { filesOf } from '../../../../../../logic/shared/index.ts';

export const readJson = <A>(path: string): Effect.Effect<A, EdgeFailed, Disk> =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const text = yield* disk.readText(path);
    return yield* Effect.try({
      try: () => JSON.parse(text) as A,
      catch: EdgeFailed.failedWith(`${path} is not whole JSON`),
    });
  });

export const writeJson = (path: string, value: unknown) =>
  Effect.flatMap(Disk, (disk) =>
    disk.write(path, `${JSON.stringify(value, null, 2)}\n`),
  );

export const bytesOf = (id: string) =>
  Effect.flatMap(Disk, (disk) => {
    const files = filesOf(id);
    return Effect.zipWith(
      disk.size(files.work),
      disk.size(files.assets),
      (work, assets) => work + assets,
    );
  });
