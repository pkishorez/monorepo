import type { ShellConfig } from '@kestack/web-platform/shell/config';

export class NativeProjectError extends Error {
  override readonly name = 'NativeProjectError';
}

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
