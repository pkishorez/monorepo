import { Cause, Effect, Stream } from 'effect';
import { KeyValueStore } from 'effect/persistence';
import type { SelfOf } from '@kestack/kabuki/types';
import { serveAppUi } from '../../../../../rpc/for-app-ui/index.ts';
import { AppFrames } from '../../../../../services/app-frames/contract/index.ts';
import type { OpenAppShape } from './shape.ts';
import { frameElement, serverShown, versionShown } from './shared/index.ts';

type Self = SelfOf<typeof OpenAppShape>;

const lastComputer = (app: string) => `connect:last-computer:${app}`;

export const recall = (self: Self, app: string) =>
  Effect.gen(function* () {
    const kept = yield* KeyValueStore.KeyValueStore;
    return (yield* kept.get(lastComputer(app))) ?? null;
  }).pipe(
    Effect.catchCause(() => Effect.succeed(null)),
    Effect.flatMap((computerId) => self.send({ _tag: 'Recalled', computerId })),
  );

export const remember = (self: Self, computerId: string) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    const kept = yield* KeyValueStore.KeyValueStore;
    yield* kept.set(lastComputer(props.app.id), computerId);
  }).pipe(Effect.ignoreCause);

export const meetFirst = (self: Self, computerId: string) =>
  self.send({ _tag: 'ComputerMet', computerId });

const elementNamed = (name: string) =>
  Effect.callback<HTMLElement>((resume) => {
    const now = document.getElementById(name);
    if (now !== null) return resume(Effect.succeed(now));
    const watch = new MutationObserver(() => {
      const found = document.getElementById(name);
      if (found === null) return;
      watch.disconnect();
      resume(Effect.succeed(found));
    });
    watch.observe(document.body, { childList: true, subtree: true });
    return Effect.sync(() => watch.disconnect());
  });

const channel = Effect.acquireRelease(
  Effect.sync(() => new MessageChannel()),
  ({ port1, port2 }) =>
    Effect.sync(() => {
      port1.close();
      port2.close();
    }),
);

const servers = (self: Self) =>
  Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
    Stream.map(serverShown),
    Stream.filter((server) => server !== null),
    Stream.changesWith(
      (was, now) => was.url === now.url && was.key === now.key,
    ),
  );

export const showFrame = (self: Self) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const { id, name } = now.props.app;
    const version = versionShown(now);
    if (version === null) return;
    const { port1, port2 } = yield* channel;
    yield* serveAppUi(servers(self), port1);
    const into = yield* elementNamed(frameElement(id));
    yield* (yield* AppFrames).show({ id, name, version }, into, port2);
    return yield* Effect.never;
  }).pipe(
    Effect.catchCause((cause) =>
      self.send({ _tag: 'FrameFailed', why: Cause.pretty(cause) }),
    ),
  );
