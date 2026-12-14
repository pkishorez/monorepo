import { Context, Data, Effect, Layer, SubscriptionRef } from 'effect';
import { useMemo } from 'react';
import {
  isBrowser,
  lazyService,
  listen,
  useSubscriptionRef,
} from '../../status/index.ts';
import { readDisplayMode } from './display-mode.ts';
import { isIosSafari } from './ios.ts';

const KEY = 'web-platform:install-dismissed-at';
const REMEMBER_MS = 30 * 24 * 60 * 60 * 1000;

const whenStorageWorks = <A>(use: (storage: Storage) => A, otherwise: A): A => {
  try {
    return use(localStorage);
  } catch {
    return otherwise;
  }
};

const dismissedRecently = (now = Date.now()): boolean =>
  whenStorageWorks((storage) => {
    const at = Number(storage.getItem(KEY));
    return at > 0 && now - at < REMEMBER_MS;
  }, false);

const rememberDismissal = (now = Date.now()): void =>
  whenStorageWorks((storage) => storage.setItem(KEY, String(now)), undefined);

export type InstallState = Data.TaggedEnum<{
  Unsupported: {};
  Available: {};
  ManualIos: {};
  Installed: {};
  Dismissed: {};
}>;
export const InstallState = Data.taggedEnum<InstallState>();

interface BeforeInstallPromptEvent extends Event {
  readonly prompt: () => Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}

const initialState = (): InstallState => {
  if (!isBrowser()) return InstallState.Unsupported();
  if (readDisplayMode() !== 'browser') return InstallState.Installed();
  if (dismissedRecently()) return InstallState.Dismissed();
  if (isIosSafari(navigator)) return InstallState.ManualIos();
  return InstallState.Unsupported();
};

/**
 * Install Prompt state: adding the app to the home screen or dock.
 *
 * Captures `beforeinstallprompt` so the app decides when to ask. `prompt` still
 * works after a dismissal; dismissal (remembered for 30 days) only hides the
 * unsolicited Install Prompt.
 */
export class Install extends Context.Service<
  Install,
  {
    readonly state: SubscriptionRef.SubscriptionRef<InstallState>;
    readonly prompt: Effect.Effect<'accepted' | 'dismissed' | 'unavailable'>;
    readonly dismiss: Effect.Effect<void>;
  }
>()('@kestack/kabuki/pwa/Install') {
  static readonly layer: Layer.Layer<Install> = Layer.effect(
    this,
    Effect.gen(function* () {
      const state = yield* SubscriptionRef.make(initialState());
      let deferred: BeforeInstallPromptEvent | null = null;

      const dismiss = Effect.sync(rememberDismissal).pipe(
        Effect.andThen(
          SubscriptionRef.update(state, (current) =>
            current._tag === 'Installed' ? current : InstallState.Dismissed(),
          ),
        ),
      );

      if (isBrowser()) {
        yield* listen(window, 'beforeinstallprompt', (event) => {
          event.preventDefault();
          deferred = event as BeforeInstallPromptEvent;
          Effect.runSync(
            SubscriptionRef.update(state, (current) =>
              current._tag === 'Unsupported'
                ? InstallState.Available()
                : current,
            ),
          );
        });
        yield* listen(window, 'appinstalled', () => {
          deferred = null;
          Effect.runSync(SubscriptionRef.set(state, InstallState.Installed()));
        });
      }

      const prompt = Effect.suspend(() => {
        const event = deferred;
        if (event === null) return Effect.succeed('unavailable' as const);
        deferred = null;
        return Effect.tryPromise(async () => {
          await event.prompt();
          return (await event.userChoice).outcome;
        }).pipe(
          Effect.tap((outcome) =>
            outcome === 'accepted'
              ? SubscriptionRef.set(state, InstallState.Installed())
              : dismiss,
          ),
          Effect.orElseSucceed(() => 'unavailable' as const),
        );
      });

      return { state, prompt, dismiss };
    }),
  );
}

const useInstallService = lazyService(Install, Install.layer);
const UNSUPPORTED = InstallState.Unsupported();

/**
 * Install state with `prompt` and `dismiss`; `Unsupported` during SSR and until
 * known.
 *
 * The browser offers install once, early, so call this (or render
 * `InstallPrompt`) in the root component: that starts listening.
 */
export const useInstall = (): {
  readonly state: InstallState;
  readonly prompt: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  readonly dismiss: () => void;
} => {
  const install = useInstallService();
  const state = useSubscriptionRef(install?.state, UNSUPPORTED);
  return useMemo(
    () => ({
      state,
      prompt: () =>
        install === undefined
          ? Promise.resolve('unavailable' as const)
          : Effect.runPromise(install.prompt),
      dismiss: () => {
        if (install !== undefined) void Effect.runPromise(install.dismiss);
      },
    }),
    [state, install],
  );
};
