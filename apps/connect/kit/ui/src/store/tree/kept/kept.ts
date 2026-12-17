import { type Duration, Effect, Layer, Stream } from 'effect';
import { Runtime } from '@kestack/kabuki';
import {
  askedOf,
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

const COPY_TAKES_KEEP_WITHIN: Duration.Input = '30 seconds';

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
    const dropped = () =>
      new KeepFailed({ why: 'This file was let go before it was kept' });
    const late = () =>
      new KeepFailed({ why: 'This device took too long to start keeping it' });
    const keeper: Keeper = {
      keep: ({ key, title, path }) =>
        Effect.gen(function* () {
          yield* root.until((keeper) => keeper._tag === 'Ready');
          const sent = root.send({ _tag: 'KeepAsked', key });
          if (sent === 'refused') return yield* stopped();
          let askLanded = sent !== 'queued';
          const now = yield* root.until((keeper) => {
            const asked = askedOf(keeper, key);
            askLanded = askLanded || asked;
            return (
              keeper.child('copies', key) !== undefined || (askLanded && !asked)
            );
          });
          const copy = now.child('copies', key);
          if (copy === undefined) return yield* dropped();
          yield* copy.operations.keep({ title, path });
        }).pipe(
          Effect.timeoutOrElse({
            duration: COPY_TAKES_KEEP_WITHIN,
            orElse: () => Effect.fail(late()),
          }),
          Effect.catchTag('Stopped', () => Effect.fail(stopped())),
        ),
      kept: Stream.unwrap(
        Effect.as(
          Effect.ignore(scanned),
          Stream.unwrap(Effect.map(runtime.changes, Stream.fromQueue)).pipe(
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
