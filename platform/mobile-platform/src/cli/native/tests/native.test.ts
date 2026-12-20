import type { PluginPackageInfo } from '@kestack/web-platform/plugins/node';
import { describe, expect, it } from 'vitest';
import {
  checkAndroidManifest,
  checkCapacitorDeps,
  checkIosPlist,
  collectNativeRequirements,
  NativeProjectError,
  patchAndroidManifest,
  patchIosPlist,
  stampAndroid,
  stampIos,
} from '../index.ts';

const shell = {
  id: 'app.example.notes',
  name: 'Notes',
  url: 'https://notes.example.app',
  mobile: { build: 7 },
};

describe('Capacitor dependencies', () => {
  const plugins: ReadonlyArray<PluginPackageInfo> = [
    {
      name: '@kestack/plugin-haptics',
      version: '1.0.0',
      direct: true,
      hasCapacitorNative: false,
      halves: {},
      native: { capacitor: ['@capacitor/haptics'] },
    },
    {
      name: '@kestack/plugin-background-sync',
      version: '1.0.0',
      direct: false,
      hasCapacitorNative: true,
      halves: { worker: './worker' },
      native: {
        android: { permissions: ['android.permission.ACCESS_NETWORK_STATE'] },
      },
    },
  ];

  it('refuses missing @capacitor/app, @capacitor/keyboard, wrapped official plugins, and transitive Capacitor plugins', () => {
    expect(() => checkCapacitorDeps(new Set(), plugins)).toThrow(
      /@capacitor\/app[\s\S]*@capacitor\/keyboard[\s\S]*@capacitor\/haptics[\s\S]*@kestack\/plugin-background-sync[\s\S]*pnpm add/,
    );
  });

  it('passes when all required Capacitor packages are direct dependencies', () => {
    expect(() =>
      checkCapacitorDeps(
        new Set([
          '@capacitor/app',
          '@capacitor/keyboard',
          '@capacitor/haptics',
          '@kestack/plugin-background-sync',
        ]),
        plugins,
      ),
    ).not.toThrow();
  });

  it('collects deduplicated iOS plist keys and Android permissions', () => {
    const collected = collectNativeRequirements([
      ...plugins,
      {
        name: '@kestack/plugin-location',
        version: '1.0.0',
        direct: true,
        hasCapacitorNative: false,
        halves: {},
        native: {
          ios: { plistKeys: ['NSLocationWhenInUseUsageDescription'] },
          android: {
            permissions: [
              'android.permission.ACCESS_NETWORK_STATE',
              'android.permission.ACCESS_FINE_LOCATION',
            ],
          },
        },
      },
    ]);
    expect(collected.iosPlistKeys).toEqual([
      {
        key: 'NSLocationWhenInUseUsageDescription',
        by: '@kestack/plugin-location',
      },
    ]);
    expect(collected.androidPermissions).toEqual([
      {
        permission: 'android.permission.ACCESS_NETWORK_STATE',
        by: '@kestack/plugin-background-sync',
      },
      {
        permission: 'android.permission.ACCESS_FINE_LOCATION',
        by: '@kestack/plugin-location',
      },
    ]);
  });
});

describe('Android', () => {
  const gradle = `android {\n    defaultConfig {\n        applicationId "app.example.notes"\n        versionCode 2\n        versionName "1.0"\n    }\n}`;

  it("stamps the shell's build as versionCode", () => {
    expect(stampAndroid(gradle, shell)).toContain('versionCode 7');
  });

  it('refuses a project made for another id', () => {
    expect(() => stampAndroid(gradle, { ...shell, id: 'app.other' })).toThrow(
      NativeProjectError,
    );
  });

  it("wants the sign-in sheet's scheme and required permissions in the manifest", () => {
    expect(() =>
      checkAndroidManifest(
        '<activity android:windowSoftInputMode="adjustNothing"><data android:scheme="app.example.notes" /><uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
        shell,
        [
          {
            permission: 'android.permission.POST_NOTIFICATIONS',
            by: '@kestack/plugin-notifications',
          },
        ],
      ),
    ).not.toThrow();
    expect(() => checkAndroidManifest('<manifest />', shell)).toThrow(
      /intent filter for the scheme "app.example.notes"/,
    );
    expect(() =>
      checkAndroidManifest(
        '<activity android:windowSoftInputMode="adjustNothing"><data android:scheme="app.example.notes" />',
        shell,
        [
          {
            permission: 'android.permission.POST_NOTIFICATIONS',
            by: '@kestack/plugin-notifications',
          },
        ],
      ),
    ).toThrow(/POST_NOTIFICATIONS/);
  });

  it('patches AndroidManifest.xml idempotently with sign-in scheme and permissions', () => {
    const raw = `<manifest>\n    <application>\n        <activity android:name=".MainActivity">\n        </activity>\n    </application>\n    <uses-permission android:name="android.permission.INTERNET" />\n</manifest>\n`;
    const perms = [
      'android.permission.POST_NOTIFICATIONS',
      'android.permission.ACCESS_NETWORK_STATE',
    ];
    const once = patchAndroidManifest(raw, shell, perms);
    expect(() =>
      checkAndroidManifest(
        once,
        shell,
        perms.map((permission) => ({ permission, by: '@kestack/test' })),
      ),
    ).not.toThrow();
    expect(patchAndroidManifest(once, shell, perms)).toBe(once);
  });

  it('resizes the page above the keyboard, in place of any other mode', () => {
    const raw = `<manifest>\n    <application>\n        <activity android:name=".MainActivity" android:windowSoftInputMode="adjustPan">\n        </activity>\n    </application>\n</manifest>\n`;
    const patched = patchAndroidManifest(raw, shell);
    expect(patched).toContain('android:windowSoftInputMode="adjustNothing"');
    expect(patched).not.toContain('adjustPan');
    expect(() =>
      checkAndroidManifest(
        '<data android:scheme="app.example.notes" />',
        shell,
      ),
    ).toThrow(/adjustNothing/);
  });
});

describe('iOS', () => {
  const project = [
    'PRODUCT_BUNDLE_IDENTIFIER = app.example.notes;',
    'CURRENT_PROJECT_VERSION = 2;',
    'PRODUCT_BUNDLE_IDENTIFIER = app.example.notes;',
    'CURRENT_PROJECT_VERSION = 2;',
  ].join('\n');

  it("stamps the shell's build on every configuration", () => {
    expect(
      stampIos(project, shell).match(/CURRENT_PROJECT_VERSION = 7;/g),
    ).toHaveLength(2);
  });

  it("takes an extension whose id starts with the app's, and no other", () => {
    const withWidget = `${project}\nPRODUCT_BUNDLE_IDENTIFIER = app.example.notes.Widgets;`;
    expect(() => stampIos(withWidget, shell)).not.toThrow();
    expect(() =>
      stampIos(
        `${project}\nPRODUCT_BUNDLE_IDENTIFIER = app.example.notesWidgets;`,
        shell,
      ),
    ).toThrow(/notesWidgets/);
  });

  it('takes an id that ends in a build setting, for an app beside the first', () => {
    const suffixed = project.replaceAll(
      'PRODUCT_BUNDLE_IDENTIFIER = app.example.notes;',
      'PRODUCT_BUNDLE_IDENTIFIER = "app.example.notes$(APP_SUFFIX)";',
    );
    expect(suffixed).toContain('$(APP_SUFFIX)');
    expect(() => stampIos(suffixed, shell)).not.toThrow();
  });

  it('refuses a project made for another id', () => {
    expect(() => stampIos(project, { ...shell, id: 'app.other' })).toThrow(
      /bundle id/,
    );
  });

  it("wants the site's domain, or a parent, among the App-Bound Domains and required plist keys", () => {
    const plist = (domain: string) =>
      `<key>WKAppBoundDomains</key>\n<array>\n<string>${domain}</string>\n</array>`;
    expect(() =>
      checkIosPlist(plist('example.app'), 'https://pr1-notes.example.app'),
    ).not.toThrow();
    expect(() =>
      checkIosPlist(plist('notes.example.app'), 'https://notes.example.app'),
    ).not.toThrow();
    expect(() =>
      checkIosPlist(plist('other.app'), 'https://notes.example.app'),
    ).toThrow(/does not cover notes.example.app/);
    expect(() =>
      checkIosPlist(plist('example.app'), 'https://notes.example.app', [
        {
          key: 'NSLocationWhenInUseUsageDescription',
          by: '@kestack/plugin-location',
        },
      ]),
    ).toThrow(/NSLocationWhenInUseUsageDescription/);
  });

  it('patches Info.plist idempotently with WKAppBoundDomains and required keys', () => {
    const raw = `<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0">\n<dict>\n\t<key>CFBundleName</key>\n\t<string>Notes</string>\n</dict>\n</plist>\n`;
    const keys = ['NSLocationWhenInUseUsageDescription'];
    const once = patchIosPlist(raw, shell.url, shell, keys);
    expect(() =>
      checkIosPlist(
        once,
        shell.url,
        keys.map((key) => ({ key, by: '@kestack/plugin-location' })),
      ),
    ).not.toThrow();
    expect(patchIosPlist(once, shell.url, shell, keys)).toBe(once);

    const withOtherDomain = raw.replace(
      '</dict>',
      '\t<key>WKAppBoundDomains</key>\n\t<array>\n\t\t<string>other.app</string>\n\t</array>\n</dict>',
    );
    const appended = patchIosPlist(withOtherDomain, shell.url, shell, []);
    expect(appended).toContain('<string>other.app</string>');
    expect(appended).toContain('<string>example.app</string>');
    expect(patchIosPlist(appended, shell.url, shell, [])).toBe(appended);
  });

  it('takes App-Bound Domains out of Info.plist when the shell starts from its own pages', () => {
    const raw = `<plist version="1.0">\n<dict>\n\t<key>CFBundleName</key>\n\t<string>Notes</string>\n\t<key>WKAppBoundDomains</key>\n\t<array>\n\t\t<string>example.app</string>\n\t</array>\n\t<key>UILaunchStoryboardName</key>\n\t<string>LaunchScreen</string>\n</dict>\n</plist>\n`;
    expect(() => checkIosPlist(raw, shell.url, [], 'own')).toThrow(
      /custom schemes/,
    );
    const patched = patchIosPlist(raw, shell.url, shell, [], 'own');
    expect(patched).not.toContain('WKAppBoundDomains');
    expect(patched).toContain(
      '<string>Notes</string>\n\t<key>UILaunchStoryboardName</key>',
    );
    expect(() => checkIosPlist(patched, shell.url, [], 'own')).not.toThrow();
    expect(patchIosPlist(patched, shell.url, shell, [], 'own')).toBe(patched);
  });
});
