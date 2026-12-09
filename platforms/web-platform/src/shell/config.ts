/*
 * An app's shells, described once in its `shell.config.ts`. The same
 * object is read by the page (to sign in through the system and to say
 * when an installed app is out of date), by the mobile shell's
 * `capacitor.config.ts` and sync, and by the desktop shell's build. It is
 * plain data, so it is safe in a browser, in Node and in Electron.
 */

/** An app's shells: what every one of them, mobile and desktop, is made from. */
export interface ShellConfig {
  /**
   * The app's id on every device: the iOS bundle id, the Android
   * application id and the desktop app's id, such as `app.example.notes`.
   * It is also the scheme a shell is opened with when the system's
   * sign-in ends, which the Auth Worker lists in `nativeSchemes`.
   */
  readonly id: string;
  /** The app's name, under its icon and in its window. */
  readonly name: string;
  /** The live site every shell loads, such as `https://notes.example.app`. */
  readonly url: string;
  /**
   * The build the next shells are made with: iOS's `CFBundleVersion`,
   * Android's `versionCode` and the desktop app's build. Raise it with
   * every native change.
   */
  readonly build: number;
  /**
   * The oldest shell build the live site works with. A shell older than
   * this says to update the app. Raise it once a shell with the native
   * code the site relies on is out, not before: a store review can take
   * days, and until then nobody could update.
   */
  readonly minBuild: number;
}

const ID = /^[a-z][a-z0-9]*(\.[a-z][a-z0-9-]*)+$/;

/** Checks an app's shells and hands them back: `export default defineShell({ ... })`. */
export const defineShell = (config: ShellConfig): ShellConfig => {
  if (!ID.test(config.id))
    throw new Error(
      `defineShell: id "${config.id}" must be a reverse domain in lower case, such as app.example.notes.`,
    );
  if (!config.url.startsWith('https://'))
    throw new Error(
      `defineShell: url "${config.url}" must be https: a shell loads the live site, with its service worker and cookies.`,
    );
  if (!Number.isInteger(config.build) || config.build < 1)
    throw new Error('defineShell: build must be a whole number from 1.');
  if (
    !Number.isInteger(config.minBuild) ||
    config.minBuild < 1 ||
    config.minBuild > config.build
  )
    throw new Error(
      'defineShell: minBuild must be a whole number from 1 up to build.',
    );
  return config;
};
