import type { ShellConfig } from '@kestack/web-platform/shell/config';

/*
 * The app's iOS and Android projects, kept in step with its shell config.
 * They are made once (`cap add ios`, `cap add android`) and kept in the
 * app's repository, as they hold signing and the app's icons. A sync
 * stamps the config's `build` on both, and refuses a project that would
 * not work with the config, saying what to change:
 *
 * - its id is the config's `id`;
 * - iOS lists the site's domain among its App-Bound Domains, without
 *   which its web view runs no service worker;
 * - Android opens the app for the sign-in sheet's scheme, the config's
 *   `id`, as iOS's ASWebAuthenticationSession needs nothing for.
 */

/** A problem with a native project, with what to change. */
export class NativeProjectError extends Error {
  override readonly name = 'NativeProjectError';
}

/** Android's `app/build.gradle` with `versionCode` set to `build`. */
export const stampAndroid = (gradle: string, shell: ShellConfig): string => {
  const id = /applicationId\s+"([^"]+)"/.exec(gradle)?.[1];
  if (id !== shell.id)
    throw new NativeProjectError(
      `android/app/build.gradle: applicationId is "${id ?? '(none)'}", but the shell's id is "${shell.id}". Set applicationId "${shell.id}".`,
    );
  if (!/versionCode\s+\d+/.test(gradle))
    throw new NativeProjectError(
      'android/app/build.gradle: no versionCode to set.',
    );
  return gradle.replace(/versionCode\s+\d+/, `versionCode ${shell.build}`);
};

/** Android's manifest must open the app for the sign-in sheet's scheme. */
export const checkAndroidManifest = (
  manifest: string,
  shell: ShellConfig,
): void => {
  if (!manifest.includes(`android:scheme="${shell.id}"`))
    throw new NativeProjectError(
      `android/app/src/main/AndroidManifest.xml: no intent filter for the scheme "${shell.id}", where sign-in through the system's sheet ends. Add to the main activity:
  <intent-filter>
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="${shell.id}" android:host="signed-in" />
  </intent-filter>`,
    );
};

/**
 * iOS's `project.pbxproj` with every `CURRENT_PROJECT_VERSION` set to
 * `build`. The app's bundle id is the shell's id, and an extension's, such
 * as a widget's, starts with it, as iOS requires.
 */
export const stampIos = (project: string, shell: ShellConfig): string => {
  const ids = [
    ...project.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = "?([^";]+)"?;/g),
  ].map((match) => match[1] ?? '');
  const stray = ids.find(
    (id) => id !== shell.id && !id.startsWith(`${shell.id}.`),
  );
  if (!ids.includes(shell.id) || stray !== undefined)
    throw new NativeProjectError(
      `ios/App/App.xcodeproj: the bundle id is "${stray ?? ids[0] ?? '(none)'}", but the shell's id is "${shell.id}". Set it in Xcode under Signing & Capabilities.`,
    );
  if (!/CURRENT_PROJECT_VERSION = \d+;/.test(project))
    throw new NativeProjectError(
      'ios/App/App.xcodeproj: no CURRENT_PROJECT_VERSION to set.',
    );
  return project.replace(
    /CURRENT_PROJECT_VERSION = \d+;/g,
    `CURRENT_PROJECT_VERSION = ${shell.build};`,
  );
};

/** The domains iOS lets the web view run a service worker on, from its Info.plist. */
const boundDomains = (plist: string): ReadonlyArray<string> => {
  const list =
    /<key>WKAppBoundDomains<\/key>\s*<array>([\s\S]*?)<\/array>/.exec(
      plist,
    )?.[1];
  if (list === undefined) return [];
  return [...list.matchAll(/<string>([^<]+)<\/string>/g)].map(
    (match) => match[1]!,
  );
};

/** iOS's Info.plist must list `url`'s domain, or a parent of it, among its App-Bound Domains. */
export const checkIosPlist = (plist: string, url: string): void => {
  const host = new URL(url).hostname;
  const bound = boundDomains(plist).some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );
  if (!bound)
    throw new NativeProjectError(
      `ios/App/App/Info.plist: WKAppBoundDomains does not cover ${host}, so the iOS shell would run no service worker there. Add it, or a parent domain:
  <key>WKAppBoundDomains</key>
  <array>
    <string>${host.split('.').slice(-2).join('.')}</string>
  </array>`,
    );
};
