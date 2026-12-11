import { describe, expect, it } from 'vitest';
import {
  checkAndroidManifest,
  checkIosPlist,
  NativeProjectError,
  stampAndroid,
  stampIos,
} from '../index.ts';

const shell = {
  id: 'app.example.notes',
  name: 'Notes',
  url: 'https://notes.example.app',
  build: 7,
  minBuild: 5,
};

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

  it("wants the sign-in sheet's scheme in the manifest", () => {
    expect(() =>
      checkAndroidManifest(
        '<data android:scheme="app.example.notes" />',
        shell,
      ),
    ).not.toThrow();
    expect(() => checkAndroidManifest('<manifest />', shell)).toThrow(
      /intent filter for the scheme "app.example.notes"/,
    );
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

  it('refuses a project made for another id', () => {
    expect(() => stampIos(project, { ...shell, id: 'app.other' })).toThrow(
      /bundle id/,
    );
  });

  it("wants the site's domain, or a parent, among the App-Bound Domains", () => {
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
  });
});
