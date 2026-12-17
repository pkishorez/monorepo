import { Effect, type Layer, type Scope } from 'effect';
import { Runtime, Snapshot } from '@kestack/kabuki';
import type { AnyActor } from '@kestack/kabuki/types';
import type { AppRuntime } from '@kestack/kabuki/app/types';

export interface HeadlessOptions {
  readonly name: string;
  readonly input: unknown;
  readonly layer: Layer.Layer<any>;
}

export const headless = <A extends AnyActor>(
  actor: A,
  options: HeadlessOptions,
): Effect.Effect<
  AppRuntime<A> & { readonly runtime: Runtime<A> },
  never,
  Scope.Scope
> =>
  Effect.acquireRelease(
    Effect.promise(async () => {
      const fresh = () =>
        (Snapshot.init as (actor: A, input: unknown) => Snapshot<A>)(
          actor,
          options.input,
        );
      let seeking: Snapshot<A> | null = null;
      let failure: AppRuntime['failure'] = null;
      const listeners = new Set<() => void>();
      const changed = () => {
        for (const listener of listeners) listener();
      };
      const runtime: Runtime<A> = Runtime.make(actor, {
        snapshot: fresh(),
        layer: options.layer,
        running: false,
      } as never);
      runtime.subscribe(changed);
      const control = (what: string, run: () => Promise<void>) => {
        run().then(
          () => {
            if (failure === null) return;
            failure = null;
            changed();
          },
          (error: unknown) => {
            failure = { what, error };
            changed();
          },
        );
      };
      const toHead = () => {
        if (seeking === null) return;
        seeking = null;
        changed();
      };
      const app: AppRuntime<A> & { readonly runtime: Runtime<A> } = {
        name: options.name,
        runtime,
        get seeking() {
          return seeking;
        },
        get failure() {
          return failure;
        },
        seek: (snapshot) => {
          seeking = snapshot;
          failure = null;
          changed();
        },
        toHead,
        fork: (snapshot) =>
          control('fork', () => {
            toHead();
            return runtime.restore(snapshot);
          }),
        startOver: () =>
          control('start over', () => {
            toHead();
            return runtime.restore(fresh());
          }),
        reopen: () =>
          Promise.reject(
            new Error(`${options.name} runs headless, so it cannot reopen`),
          ),
        draw: () => {},
        start: () => control('start', () => runtime.start()),
        stop: () => control('stop', () => runtime.stop()),
        subscribe: (listener) => {
          listeners.add(listener);
          return () => void listeners.delete(listener);
        },
      };
      await runtime.start();
      return app;
    }),
    (app) => Effect.promise(() => app.runtime.dispose()),
  );
