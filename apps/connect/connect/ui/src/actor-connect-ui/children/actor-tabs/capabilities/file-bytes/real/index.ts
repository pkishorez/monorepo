import { Effect, Layer } from 'effect';
import { BytesToSend, bytesToSend } from '../../../../../../replica/index.ts';
import { FileBytes } from '../contract/index.ts';
import type { Which } from '../contract/index.ts';

const KEPT_AT_MOST = 256 * 1024 ** 2;

interface Held {
  readonly letGo: () => void;
  bytes: Blob | null;
  hasArrived: boolean;
}

const claim = (fileId: string) =>
  Effect.callback<() => void>((resume) => {
    if (!('locks' in navigator)) return resume(Effect.succeed(() => {}));
    const stop = new AbortController();
    void navigator.locks
      .request(
        `connect/file-to-send/${fileId}`,
        { signal: stop.signal },
        () => new Promise<void>((done) => resume(Effect.succeed(done))),
      )
      .catch(() => {});
    return Effect.sync(() => stop.abort());
  });

export const fileBytesLayer = () =>
  Layer.effect(FileBytes)(
    Effect.gen(function* () {
      const kept =
        yield* Effect.context<Layer.Success<typeof BytesToSend.layer>>();
      const held = new Map<string, Held>();
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          for (const { letGo } of held.values()) letGo();
        }),
      );

      const hold = (fileId: string) =>
        Effect.suspend(() => {
          const before = held.get(fileId);
          return before !== undefined
            ? Effect.succeed(before)
            : Effect.map(claim(fileId), (letGo) => {
                const now = { letGo, bytes: null, hasArrived: false };
                held.set(fileId, now);
                return now as Held;
              });
        });

      const removeKept = ({ fileId, ...computer }: Which) =>
        BytesToSend.effect
          .remove(computer, [fileId])
          .pipe(Effect.provide(kept), Effect.ignore);

      const save = (which: Which, bytes: Blob) => {
        const { fileId, ...computer } = which;
        const isNeeded = () => held.get(fileId)?.hasArrived === false;
        return BytesToSend.effect
          .upsert(computer, [{ fileId, bytes }])
          .pipe(
            Effect.provide(kept),
            Effect.ignoreCause({ log: true }),
            Effect.andThen(
              Effect.suspend(() =>
                isNeeded() ? Effect.void : removeKept(which),
              ),
            ),
          );
      };

      return {
        keep: (which, bytes) =>
          Effect.gen(function* () {
            const now = yield* hold(which.fileId);
            now.bytes = bytes;
            now.hasArrived = false;
            if (bytes.size <= KEPT_AT_MOST)
              yield* Effect.forkDetach(save(which, bytes));
          }),
        read: ({ fileId, ...computer }) =>
          Effect.gen(function* () {
            const now = yield* hold(fileId);
            if (now.bytes !== null) return now.bytes;
            const all = yield* bytesToSend(computer);
            now.bytes = all.find((one) => one.fileId === fileId)?.bytes ?? null;
            return now.bytes;
          }).pipe(Effect.provide(kept)),
        arrived: (which) =>
          Effect.suspend(() => {
            const now = held.get(which.fileId);
            if (now !== undefined) now.hasArrived = true;
            return removeKept(which);
          }),
        keepOnly: (computer, fileIds) =>
          Effect.flatMap(bytesToSend(computer), (all) =>
            BytesToSend.effect.remove(
              computer,
              all
                .map(({ fileId }) => fileId)
                .filter((fileId) => !fileIds.has(fileId) && !held.has(fileId)),
            ),
          ).pipe(Effect.provide(kept), Effect.ignoreCause({ log: true })),
        forget: (which) =>
          Effect.suspend(() => {
            held.get(which.fileId)?.letGo();
            held.delete(which.fileId);
            return removeKept(which);
          }),
      };
    }),
  );
