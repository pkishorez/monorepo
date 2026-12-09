import { Effect, Option } from 'effect';
import { desktopBridge } from '../capabilities/desktop.ts';
import { platform } from '../capabilities/platform.ts';
import { plugin } from '../capabilities/plugin.ts';

/*
 * The build of the shell around the page. On iOS and Android it is read
 * from Capacitor's App plugin (`@capacitor/app`, which the app lists so
 * `cap sync` adds its native half); on desktop the shell says it on its
 * bridge. A browser has no shell.
 */

interface AppPlugin {
  getInfo(): Promise<{ readonly build: string }>;
}

const app = () =>
  plugin<AppPlugin>('App', {
    web: () =>
      Promise.resolve({
        getInfo: () => Promise.reject(new Error('A browser has no shell.')),
      }),
  });

/**
 * The installed shell's build, or none in a browser. A mobile shell that
 * cannot say (one made before it carried the App plugin) is build 0, so
 * it is older than any the site needs.
 */
export const installedBuild: Effect.Effect<Option.Option<number>> =
  Effect.suspend(() => {
    const { shell } = platform();
    if (shell === 'web') return Effect.succeedNone;
    if (shell === 'desktop')
      return Effect.succeed(Option.fromNullishOr(desktopBridge()?.build));
    return Effect.tryPromise(() => app().getInfo()).pipe(
      Effect.map(({ build }) => Number(build)),
      Effect.map((build) => (Number.isInteger(build) ? build : 0)),
      Effect.orElseSucceed(() => 0),
      Effect.map(Option.some),
    );
  });

/** Whether the shell around the page is older than `minBuild`: never in a browser. */
export const shellBehind = (minBuild: number): Effect.Effect<boolean> =>
  Effect.map(
    installedBuild,
    Option.match({
      onNone: () => false,
      onSome: (build) => build < minBuild,
    }),
  );
