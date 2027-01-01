import { Suspense, lazy } from 'react';
import type { ComponentType } from 'react';
import { Effect, Layer } from 'effect';
import type { FakeWorld } from '@kestack/kabuki/fake';
import { View } from '@kestack/kabuki/react';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import type { KabukiSession } from './services/kabuki-session/contract/index.ts';
import { inPage } from './services/kabuki-session/real/index.ts';
import { flowNotesAt } from './services/flow-notes/real/index.ts';
import { keptUnder, pageWith } from './services/page/real/index.ts';

export const OWN = '@kestack/devtools-kabuki:';

export type WorldGiven = FakeWorld | (() => Promise<FakeWorld>);

export const loadWorld = (
  world: WorldGiven | undefined,
): Effect.Effect<FakeWorld | undefined> =>
  typeof world === 'function'
    ? Effect.tryPromise(() => world()).pipe(
        Effect.tapError((error) =>
          Effect.sync(() =>
            console.error(
              '[@kestack/devtools-kabuki] could not load the FakeWorld; going on without one',
              error.cause,
            ),
          ),
        ),
        Effect.orElseSucceed(() => undefined),
      )
    : Effect.succeed(world);

export const inPageLayer = (
  runtime: AppRuntime,
  world?: WorldGiven,
): Promise<Layer.Layer<KabukiSession>> =>
  Effect.runPromise(
    Effect.map(loadWorld(world), (given) => inPage(runtime, given)),
  );

export const keptFor = () => {
  const made = new WeakMap<AppRuntime, ComponentType>();
  return (runtime: AppRuntime, make: () => ComponentType) => {
    const component = made.get(runtime) ?? make();
    made.set(runtime, component);
    return component;
  };
};

const overlayFor = keptFor();

export function Over({
  runtime,
  world,
  storageKey,
  shortcut,
}: {
  readonly runtime: AppRuntime;
  readonly world: WorldGiven;
  readonly storageKey: string;
  readonly shortcut: string;
}) {
  const Overlay = overlayFor(runtime, () =>
    lazy(async () => {
      const [{ OverlayView, PLACE }, session] = await Promise.all([
        import('./actor-overlay/index.ts'),
        inPageLayer(runtime, world),
      ]);
      const kept = keptUnder(storageKey);
      const layer = Layer.mergeAll(
        session,
        pageWith(storageKey),
        flowNotesAt(import.meta.env?.BASE_URL ?? '/'),
      );
      return {
        default: View.app(OverlayView, {
          layer,
          name: `${OWN}${runtime.name}`,
          input: () => ({
            shown: kept?.shown ?? 'Closed',
            button: kept?.button ?? PLACE,
            shortcut,
            isOutsideApp: true,
          }),
        }),
      };
    }),
  );
  return (
    <Suspense fallback={null}>
      <Overlay />
    </Suspense>
  );
}
