import { Effect, Layer, Stream } from 'effect';
import { Runtime } from '@kestack/kabuki';
import {
  clearingOf,
  Keeper as KeeperActor,
  shownOf,
} from './actor-keeper/index.js';
import { Disk } from './services/disk/contract/index.js';
import { diskAt } from './services/disk/real/index.js';
import {
  KeepFailed,
  type Keeper,
  type KeptFile,
  type Place,
} from './shared/index.js';

const sameList = (
  one: ReadonlyArray<KeptFile>,
  other: ReadonlyArray<KeptFile>,
) => JSON.stringify(one) === JSON.stringify(other);

export const keeperAt = (place: Place) =>
  Effect.gen(function* () {
    const disk = diskAt(place);
    const runtime = yield* Runtime.scoped(KeeperActor, {
      layer: Layer.succeed(Disk, disk),
    });
    const root = runtime.root;
    const scanned = root.until((keeper) => keeper._tag !== 'Scanning');
    const listed = (): ReadonlyArray<KeptFile> =>
      root.children.copies.flatMap((copy) => {
        const shown = shownOf(copy);
        return shown === null ? [] : [shown];
      });
    const stopped = () =>
      new KeepFailed({ why: 'This device stopped keeping files here' });
    const keeper: Keeper = {
      keep: ({ key, title, path }) =>
        Effect.gen(function* () {
          yield* root.until(
            (keeper) => keeper._tag === 'Ready' && !clearingOf(keeper, key),
          );
          root.send({ _tag: 'KeepAsked', key });
          const copy = (yield* root.until(
            (keeper) => keeper.child('copies', key) !== undefined,
          )).child('copies', key);
          if (copy === undefined) return yield* stopped();
          yield* copy.operations.keep({ title, path });
        }).pipe(Effect.catchTag('Stopped', () => Effect.fail(stopped()))),
      kept: Stream.unwrap(
        Effect.as(
          Effect.ignore(scanned),
          runtime.changes.pipe(
            Stream.map(listed),
            Stream.changesWith(sameList),
          ),
        ),
      ),
      get: (key) => Effect.andThen(Effect.ignore(scanned), disk.get(key)),
      drop: (key) =>
        Effect.gen(function* () {
          root.send({ _tag: 'DropAsked', key });
          yield* root.until((keeper) => !clearingOf(keeper, key));
        }).pipe(Effect.ignore),
      link: disk.link,
    };
    return keeper;
  });
