import type { PluginPackageInfo } from '@kestack/web-platform/plugins/node';
import type { MobileAppConfig } from '../../config/index.ts';

export class NativeProjectError extends Error {
  override readonly name = 'NativeProjectError';
}

export interface RequiredPermission {
  readonly permission: string;
  readonly by: string;
}

export interface RequiredPlistKey {
  readonly key: string;
  readonly by: string;
}

export interface CollectedNativeRequirements {
  readonly iosPlistKeys: ReadonlyArray<RequiredPlistKey>;
  readonly androidPermissions: ReadonlyArray<RequiredPermission>;
}

export const collectNativeRequirements = (
  plugins: ReadonlyArray<PluginPackageInfo>,
): CollectedNativeRequirements => {
  const plistMap = new Map<string, string>();
  const permissionMap = new Map<string, string>();
  for (const plugin of plugins) {
    for (const key of plugin.native.ios?.plistKeys ?? []) {
      if (!plistMap.has(key)) plistMap.set(key, plugin.name);
    }
    for (const permission of plugin.native.android?.permissions ?? []) {
      if (!permissionMap.has(permission))
        permissionMap.set(permission, plugin.name);
    }
  }
  return {
    iosPlistKeys: [...plistMap.entries()].map(([key, by]) => ({ key, by })),
    androidPermissions: [...permissionMap.entries()].map(
      ([permission, by]) => ({ permission, by }),
    ),
  };
};

export const checkCapacitorDeps = (
  directDependencies: ReadonlySet<string>,
  plugins: ReadonlyArray<PluginPackageInfo>,
): void => {
  const missing = new Map<string, string[]>();
  const need = (pkg: string, reason: string) => {
    if (directDependencies.has(pkg)) return;
    const reasons = missing.get(pkg) ?? [];
    if (!reasons.includes(reason)) reasons.push(reason);
    missing.set(pkg, reasons);
  };

  need(
    '@capacitor/app',
    '@kestack/mobile-platform (to open the app from a link)',
  );
  need(
    '@capacitor/keyboard',
    '@kestack/mobile-platform (to keep the page above the keyboard)',
  );
  for (const plugin of plugins) {
    if (plugin.hasCapacitorNative && !plugin.direct) {
      need(
        plugin.name,
        'transitive Capacitor plugin (cap sync only links direct dependencies)',
      );
    }
    for (const capPkg of plugin.native.capacitor ?? []) {
      need(capPkg, plugin.name);
    }
  }

  if (missing.size === 0) return;
  const lines = [...missing.entries()].map(
    ([pkg, reasons]) => `  - ${pkg} (needed by ${reasons.join(', ')})`,
  );
  const packages = [...missing.keys()].join(' ');
  throw new NativeProjectError(
    `package.json: missing direct Capacitor dependencies that \`cap sync\` needs to link into iOS and Android:\n${lines.join('\n')}\nInstall them with:\n  pnpm add ${packages}`,
  );
};

export const stampAndroid = (
  gradle: string,
  shell: MobileAppConfig,
): string => {
  const id = /applicationId\s+"([^"]+)"/.exec(gradle)?.[1];
  if (id !== shell.id)
    throw new NativeProjectError(
      `android/app/build.gradle: applicationId is "${id ?? '(none)'}", but the shell's id is "${shell.id}". Set applicationId "${shell.id}".`,
    );
  if (!/versionCode\s+\d+/.test(gradle))
    throw new NativeProjectError(
      'android/app/build.gradle: no versionCode to set.',
    );
  return gradle.replace(
    /versionCode\s+\d+/,
    `versionCode ${shell.mobile.build}`,
  );
};

export const checkAndroidManifest = (
  manifest: string,
  shell: MobileAppConfig,
  permissions: ReadonlyArray<RequiredPermission> = [],
): void => {
  if (!manifest.includes(`android:scheme="${shell.id}"`))
    throw new NativeProjectError(
      `android/app/src/main/AndroidManifest.xml: no intent filter for the scheme "${shell.id}", where sign-in through the system's sheet ends. Run \`kestack-mobile patch\` or add to the main activity:
  <intent-filter>
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="${shell.id}" android:host="signed-in" />
  </intent-filter>`,
    );
  if (!manifest.includes(KEEPS_SIZE))
    throw new NativeProjectError(
      `android/app/src/main/AndroidManifest.xml: the main activity has no ${KEEPS_SIZE}, so Android would shrink the page under the keyboard as well as the page making room for it. Run \`kestack-mobile patch\` or add it to the <activity> element.`,
    );
  const missing = permissions.filter(
    ({ permission }) => !manifest.includes(`android:name="${permission}"`),
  );
  if (missing.length > 0) {
    const lines = missing.map(
      ({ permission, by }) => `  - ${permission} (required by ${by})`,
    );
    throw new NativeProjectError(
      `android/app/src/main/AndroidManifest.xml: missing Android permissions:\n${lines.join('\n')}\nRun \`kestack-mobile patch\` to add them.`,
    );
  }
};

const KEEPS_SIZE = 'android:windowSoftInputMode="adjustNothing"';

export const patchAndroidManifest = (
  manifest: string,
  shell: MobileAppConfig,
  permissions: ReadonlyArray<string> = [],
): string => {
  let result = manifest;
  if (!result.includes(KEEPS_SIZE)) {
    if (!result.includes('<activity'))
      throw new NativeProjectError(
        'android/app/src/main/AndroidManifest.xml: no <activity> element found to keep the page above the keyboard.',
      );
    result = result.replace(/\s+android:windowSoftInputMode="[^"]*"/, '');
    result = result.replace(
      '<activity',
      `<activity\n            ${KEEPS_SIZE}`,
    );
  }
  if (!result.includes(`android:scheme="${shell.id}"`)) {
    const closeActivity = result.indexOf('</activity>');
    if (closeActivity === -1)
      throw new NativeProjectError(
        'android/app/src/main/AndroidManifest.xml: no </activity> element found to add the sign-in intent filter.',
      );
    const filter = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="${shell.id}" android:host="signed-in" />
            </intent-filter>

        `;
    result =
      result.slice(0, closeActivity) + filter + result.slice(closeActivity);
  }

  const missingPermissions = [...new Set(permissions)].filter(
    (permission) => !result.includes(`android:name="${permission}"`),
  );
  if (missingPermissions.length > 0) {
    const closeManifest = result.lastIndexOf('</manifest>');
    if (closeManifest === -1)
      throw new NativeProjectError(
        'android/app/src/main/AndroidManifest.xml: no </manifest> element found to add permissions.',
      );
    const entries = missingPermissions
      .map(
        (permission) => `    <uses-permission android:name="${permission}" />`,
      )
      .join('\n');
    result =
      result.slice(0, closeManifest) +
      `${entries}\n` +
      result.slice(closeManifest);
  }
  return result;
};

export const stampIos = (project: string, shell: MobileAppConfig): string => {
  const ids = [
    ...project.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = "?([^";]+)"?;/g),
  ].map((match) => (match[1] ?? '').replace(/\$\(\w+\)/g, ''));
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
    `CURRENT_PROJECT_VERSION = ${shell.mobile.build};`,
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

const appBoundDomainFor = (url: string): string => {
  const host = new URL(url).hostname;
  const parts = host.split('.');
  return parts.length >= 2 ? parts.slice(-2).join('.') : host;
};

const escapeXml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&apos;',
      })[char]!,
  );

const BOUND_BLOCK =
  /\s*<key>WKAppBoundDomains<\/key>\s*<array>[\s\S]*?<\/array>/;

export type IosPages = 'live' | 'own';

export const checkIosPlist = (
  plist: string,
  url: string,
  plistKeys: ReadonlyArray<RequiredPlistKey> = [],
  pages: IosPages = 'live',
): void => {
  const host = new URL(url).hostname;
  const bound = boundDomains(plist).some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );
  if (pages === 'own' && BOUND_BLOCK.test(plist))
    throw new NativeProjectError(
      'ios/App/App/Info.plist: WKAppBoundDomains is set, but the shell starts from its own pages, and App-Bound Domains stop WebKit loading custom schemes. Run `kestack-mobile patch` or remove the WKAppBoundDomains key and its array.',
    );
  if (pages === 'live' && !bound)
    throw new NativeProjectError(
      `ios/App/App/Info.plist: WKAppBoundDomains does not cover ${host}, so the iOS shell would run no service worker there. Run \`kestack-mobile patch\` or add it (or a parent domain):
  <key>WKAppBoundDomains</key>
  <array>
    <string>${appBoundDomainFor(url)}</string>
  </array>`,
    );
  const missingKeys = plistKeys.filter(
    ({ key }) => !plist.includes(`<key>${key}</key>`),
  );
  if (missingKeys.length > 0) {
    const lines = missingKeys.map(
      ({ key, by }) => `  - ${key} (required by ${by})`,
    );
    throw new NativeProjectError(
      `ios/App/App/Info.plist: missing required keys:\n${lines.join('\n')}\nRun \`kestack-mobile patch\` to add default entries (then customize the wording for App Store review).`,
    );
  }
};

export const patchIosPlist = (
  plist: string,
  url: string,
  shell: MobileAppConfig,
  plistKeys: ReadonlyArray<string> = [],
  pages: IosPages = 'live',
): string => {
  let result = pages === 'own' ? plist.replace(BOUND_BLOCK, '') : plist;
  const host = new URL(url).hostname;
  const bound = boundDomains(result).some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );
  if (pages === 'live' && !bound) {
    const domain = appBoundDomainFor(url);
    const existing =
      /(<key>WKAppBoundDomains<\/key>\s*<array>[\s\S]*?)(<\/array>)/.exec(
        result,
      );
    if (existing !== null) {
      result = result.replace(
        /(<key>WKAppBoundDomains<\/key>\s*<array>[\s\S]*?)(<\/array>)/,
        `$1\t\t<string>${escapeXml(domain)}</string>\n\t$2`,
      );
    } else {
      const closeDict = result.lastIndexOf('</dict>');
      if (closeDict === -1)
        throw new NativeProjectError(
          'ios/App/App/Info.plist: no </dict> element found to add WKAppBoundDomains.',
        );
      const block = `\t<key>WKAppBoundDomains</key>\n\t<array>\n\t\t<string>${escapeXml(domain)}</string>\n\t</array>\n`;
      result = result.slice(0, closeDict) + block + result.slice(closeDict);
    }
  }

  const missingKeys = [...new Set(plistKeys)].filter(
    (key) => !result.includes(`<key>${key}</key>`),
  );
  if (missingKeys.length > 0) {
    const closeDict = result.lastIndexOf('</dict>');
    if (closeDict === -1)
      throw new NativeProjectError(
        'ios/App/App/Info.plist: no </dict> element found to add required keys.',
      );
    const entries = missingKeys
      .map(
        (key) =>
          `\t<key>${escapeXml(key)}</key>\n\t<string>${escapeXml(shell.name)} uses this capability when you ask.</string>\n`,
      )
      .join('');
    result = result.slice(0, closeDict) + entries + result.slice(closeDict);
  }
  return result;
};
