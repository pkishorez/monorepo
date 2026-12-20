/** Optional settings for the desktop shell (`@kestack/desktop-platform`). */
export interface DesktopShellConfig {
  /** Initial window width in pixels (default 1200). */
  readonly width?: number;
  /** Initial window height in pixels (default 820). */
  readonly height?: number;
  /** Minimum window width in pixels (default 360). */
  readonly minWidth?: number;
  /** Minimum window height in pixels (default 480). */
  readonly minHeight?: number;
  /**
   * Browser permissions granted to the app's own origin in the desktop window.
   *
   * Omit to use the shell's safe default allowlist.
   */
  readonly permissions?: ReadonlyArray<string>;
  /** macOS `LSApplicationCategoryType` for packaged apps (e.g. `public.app-category.productivity`). */
  readonly category?: string;
}

/** Optional settings for the mobile shells (`@kestack/mobile-platform`). */
export interface MobileShellConfig {
  /**
   * A folder of the app's own pages that the mobile shells start from, in place of `url`.
   *
   * Its `index.html` comes first, with `shell.json` beside it naming the
   * site. No `server.url` and no App-Bound Domains, so it can frame custom
   * schemes, and iOS runs no service worker. See docs/shell.md.
   */
  readonly pages?: string;
  /**
   * Other hosts the page may navigate to inside the shell, such as `*.example.app`.
   *
   * Anywhere else opens outside the app.
   */
  readonly allowNavigation?: ReadonlyArray<string>;
}

/** An app's shells: what every one of them, mobile and desktop, is made from. */
export interface ShellConfig {
  /**
   * The app's id on every device, such as `app.example.notes`.
   *
   * The iOS bundle id, the Android application id and the desktop app's
   * id. It is also the scheme a shell is opened with when the system's
   * sign-in ends, which the Auth Worker lists in `nativeSchemes`.
   */
  readonly id: string;
  /** The app's name, under its icon and in its window. */
  readonly name: string;
  /** The live site every shell loads, such as `https://notes.example.app`. */
  readonly url: string;
  /**
   * The build the next shells are made with.
   *
   * iOS's `CFBundleVersion`, Android's `versionCode` and the desktop
   * app's build. Raise it with every native change.
   */
  readonly build: number;
  /**
   * The oldest shell build the live site works with.
   *
   * A shell older than this says to update the app. Raise it once a shell
   * with the native code the site relies on is out, not before: a store
   * review can take days, and until then nobody could update.
   */
  readonly minBuild: number;
  /** Optional path to the app's icon file relative to the app root, used when packaging the desktop shell. */
  readonly icon?: string;
  /** Optional HTTPS URL where a person can download a newer build of the shell (linked by `ShellUpdate`). */
  readonly updateUrl?: string;
  /** Optional desktop-specific window, permission, and packaging settings. */
  readonly desktop?: DesktopShellConfig;
  /** Optional mobile-specific settings: the shells' own pages and where they may go. */
  readonly mobile?: MobileShellConfig;
}

const ID = /^[a-z][a-z0-9]*(\.[a-z][a-z0-9-]*)+$/;

const checkDimension = (name: string, value: number | undefined) => {
  if (value !== undefined && (!Number.isInteger(value) || value < 1))
    throw new Error(
      `defineShell: desktop.${name} must be a whole number from 1.`,
    );
};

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
  if (
    config.updateUrl !== undefined &&
    !config.updateUrl.startsWith('https://')
  )
    throw new Error(
      `defineShell: updateUrl "${config.updateUrl}" must be https.`,
    );
  const pages = config.mobile?.pages;
  if (
    pages !== undefined &&
    (pages === '' ||
      pages.startsWith('/') ||
      pages.split(/[\\/]/).includes('..'))
  )
    throw new Error(
      `defineShell: mobile.pages "${pages}" must be a folder inside the app, such as "web".`,
    );
  for (const host of config.mobile?.allowNavigation ?? [])
    if (!/^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(host))
      throw new Error(
        `defineShell: mobile.allowNavigation "${host}" must be a host, such as auth.example.app or *.example.app.`,
      );
  if (config.desktop !== undefined) {
    checkDimension('width', config.desktop.width);
    checkDimension('height', config.desktop.height);
    checkDimension('minWidth', config.desktop.minWidth);
    checkDimension('minHeight', config.desktop.minHeight);
  }
  return config;
};
