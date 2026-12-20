/** The native builds a mobile or desktop part names, whichever platform makes it. */
export interface NativeBuilds {
  /** The build the next native apps are made with. */
  readonly build: number;
  /** The oldest native build the web code runs on: a version's `needsBuild`. */
  readonly minBuild: number;
}

/**
 * What an app is, on every platform: `app.config.ts` at the app's root
 * default-exports `defineApp({ … })`.
 *
 * The `mobile` and `desktop` parts belong to their own platforms, made with
 * `defineMobile` from `@kestack/mobile-platform/config` and `defineDesktop`
 * from `@kestack/desktop-platform/config`. This package reads only their
 * builds, for the manifest.
 */
export interface AppConfig {
  /**
   * The app's id on every device, such as `app.example.notes`.
   *
   * The iOS bundle id, the Android application id and the desktop app's
   * id. It is also the scheme a native app is opened with when the system's
   * sign-in ends, which the Auth Worker lists in `nativeSchemes`.
   */
  readonly id: string;
  /** The app's name, under its icon and in its window. */
  readonly name: string;
  /** Where the web app lives, such as `https://notes.example.app`. */
  readonly url: string;
  /** How the mobile app is built: `defineMobile({ … })`, once the app has one. */
  readonly mobile?: NativeBuilds;
  /** How the desktop app is built: `defineDesktop({ … })`, once the app has one. */
  readonly desktop?: NativeBuilds;
}

const ID = /^[a-z][a-z0-9]*(\.[a-z][a-z0-9-]*)+$/;

/** Checks what an app is and hands it back: `export default defineApp({ … })`. */
export const defineApp = <const C extends AppConfig>(config: C): C => {
  if (!ID.test(config.id))
    throw new Error(
      `defineApp: id "${config.id}" must be a reverse domain in lower case, such as app.example.notes.`,
    );
  if (!config.url.startsWith('https://'))
    throw new Error(`defineApp: url "${config.url}" must be https.`);
  return config;
};
