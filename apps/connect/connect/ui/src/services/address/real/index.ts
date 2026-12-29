import { Effect, Layer, PubSub, Stream } from 'effect';
import { Address } from '../contract/index.ts';
import { depthOf, entryAt, isSameTrail, sharedDepth } from './entry.ts';
import type { Entry } from './entry.ts';

const ENTRY = 'connect';

const entryNow = () => {
  const { [ENTRY]: entry }: { readonly [ENTRY]?: Entry } = history.state ?? {};
  return entry ?? null;
};

const write = (how: 'pushState' | 'replaceState', entry: Entry) =>
  history[how](
    { ...history.state, [ENTRY]: entry },
    '',
    `${entry.trail.at(-1)}${location.search}`,
  );

export const browserAddressLayer = Layer.effect(Address)(
  Effect.gen(function* () {
    const moves = yield* PubSub.unbounded<string>();
    const holds: Array<() => void> = [];
    let trail: ReadonlyArray<string> | null = null;
    let isMoving = false;

    const followTrail = () => {
      if (isMoving || trail === null) return;
      const wanted = { trail, holds: holds.length };
      const here = entryNow();
      const shared = here === null ? 0 : sharedDepth(here, wanted);
      const kept = Math.max(shared, 1);
      const tooDeep = here === null ? 0 : depthOf(here) - kept;
      if (tooDeep > 0) {
        isMoving = true;
        history.go(-tooDeep);
        return;
      }
      if (shared === 0) write('replaceState', entryAt(wanted, 1));
      for (let depth = kept + 1; depth <= depthOf(wanted); depth++)
        write('pushState', entryAt(wanted, depth));
    };

    const letGo = (left: number) => {
      while (holds.length > left) holds.pop()?.();
    };

    const popped = () => {
      const here = entryNow();
      if (isMoving) isMoving = false;
      else if (here !== null && trail !== null) {
        if (isSameTrail(here, { trail })) letGo(here.holds);
        else {
          letGo(0);
          trail = here.trail;
          PubSub.publishUnsafe(moves, location.pathname);
        }
      }
      followTrail();
    };

    yield* Effect.acquireRelease(
      Effect.sync(() => addEventListener('popstate', popped)),
      () => Effect.sync(() => removeEventListener('popstate', popped)),
    );

    return {
      now: Effect.sync(() => location.pathname),
      moves: Stream.fromPubSub(moves),
      show: (shown) =>
        Effect.sync(() => {
          trail = shown;
          followTrail();
        }),
      untilBack: Effect.callback<void>((resume) => {
        const release = () => resume(Effect.void);
        holds.push(release);
        followTrail();
        return Effect.sync(() => {
          if (!holds.includes(release)) return;
          holds.splice(holds.indexOf(release), 1);
          followTrail();
        });
      }),
    };
  }),
);
