import { Clock, Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Disk, DISK_IS_FULL, DiskFailed } from '../contract/index.ts';
import type { FoundFile, Range } from '../contract/index.ts';
import { MADE_UP_FILES } from './made-up-files.ts';

interface Kept extends FoundFile {
  readonly pieces: ReadonlyArray<Uint8Array<ArrayBuffer>>;
}

const State = Schema.Struct({ isFull: Schema.Boolean });

const filling = (isFull: boolean, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.set(state, { isFull }),
  );

const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text), (one) => one.charCodeAt(0));

const keptAs = (data: Uint8Array<ArrayBuffer>, changedAt: number): Kept => ({
  pieces: [data],
  bytes: data.length,
  changedAt,
});

const cut = ({ pieces }: Kept, { at, bytes }: Range) => {
  let start = 0;
  return pieces.flatMap((piece) => {
    const from = Math.max(at - start, 0);
    const to = Math.min(at + bytes - start, piece.length);
    start += piece.length;
    return from < to ? [piece.slice(from, to)] : [];
  });
};

const withoutDots = (path: string) => {
  const names: Array<string> = [];
  for (const name of path.split('/')) {
    if (name === '..') names.pop();
    else if (name !== '' && name !== '.') names.push(name);
  }
  return `/${names.join('/')}`;
};

export const disk = Fake.make({
  name: 'disk',
  state: State,
  initial: { isFull: false },
  controls: {
    Fill: filling(true, 'Fills the disk, so no more bytes are kept.'),
    Free: filling(false, 'Frees the disk, so bytes are kept again.'),
  },
  layer: (state) =>
    Layer.sync(Disk)(() => {
      const files = new Map(
        Object.entries(MADE_UP_FILES).map(([path, text]) => [
          path,
          keptAs(fromBase64(text), 0),
        ]),
      );
      const inside = (folder: string) =>
        [...files].filter(
          ([path]) => path === folder || path.startsWith(`${folder}/`),
        );
      const unlessFull = (work: (now: number) => void) =>
        Effect.gen(function* () {
          const { isFull } = yield* SubscriptionRef.get(state);
          if (isFull) return yield* new DiskFailed({ message: DISK_IS_FULL });
          work(yield* Clock.currentTimeMillis);
        });
      return {
        realPath: (path) =>
          Effect.sync(() => {
            const real = withoutDots(path);
            return inside(real).length > 0 ? real : null;
          }),
        look: (path) =>
          Effect.sync(() => {
            const found = files.get(path);
            return found === undefined
              ? null
              : { bytes: found.bytes, changedAt: found.changedAt };
          }),
        list: (folder) =>
          Effect.sync(() => [
            ...new Set(
              inside(folder).map(
                ([path]) => path.slice(folder.length + 1).split('/')[0] ?? '',
              ),
            ),
          ]),
        read: (path, range) =>
          Stream.suspend(() => {
            const file = files.get(path);
            return file === undefined
              ? Stream.fail(new DiskFailed({ message: `${path} is not there` }))
              : Stream.fromIterable(cut(file, range));
          }),
        write: (path, data) =>
          unlessFull((now) => files.set(path, keptAs(data.slice(), now))),
        append: (path, data) =>
          unlessFull((now) => {
            const before = files.get(path);
            files.set(path, {
              pieces: [...(before?.pieces ?? []), data.slice()],
              bytes: (before?.bytes ?? 0) + data.length,
              changedAt: now,
            });
          }),
        move: (from, to) =>
          Effect.sync(() => {
            for (const [path, file] of inside(from)) {
              files.delete(path);
              files.set(`${to}${path.slice(from.length)}`, file);
            }
          }),
        remove: (path) =>
          Effect.sync(() => {
            for (const [one] of inside(path)) files.delete(one);
          }),
      };
    }),
});
