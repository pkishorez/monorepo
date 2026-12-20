import { describe, expect, it } from 'vitest';
import { capacitorConfig, offlinePage, shellJson } from '../index.ts';

const shell = {
  id: 'app.example.notes',
  name: 'Notes <beta>',
  url: 'https://notes.example.app',
  mobile: { build: 3, minBuild: 2 },
};

describe('capacitorConfig', () => {
  it('loads the live site, with the offline page for a first launch without network', () => {
    expect(capacitorConfig(shell, 'https://pr1-notes.example.app')).toEqual({
      appId: 'app.example.notes',
      appName: 'Notes <beta>',
      webDir: '.shell/mobile',
      server: {
        url: 'https://pr1-notes.example.app',
        errorPath: 'offline.html',
      },
      ios: { limitsNavigationsToAppBoundDomains: true },
      plugins: {
        Keyboard: { resize: 'none', resizeOnFullScreen: true },
      },
    });
  });

  it('starts from the app’s own pages, with no live site and no App-Bound Domains', () => {
    const own = {
      ...shell,
      mobile: {
        ...shell.mobile,
        pages: 'web',
        allowNavigation: ['auth.example.app'],
      },
    };
    expect(capacitorConfig(own, 'https://pr1-notes.example.app')).toEqual({
      appId: 'app.example.notes',
      appName: 'Notes <beta>',
      webDir: '.shell/mobile',
      server: {
        hostname: 'kestack-page.invalid',
        allowNavigation: ['pr1-notes.example.app', 'auth.example.app'],
      },
      plugins: {
        Keyboard: { resize: 'none', resizeOnFullScreen: true },
      },
    });
  });

  it('lets a live shell go to the hosts it lists', () => {
    const config = capacitorConfig(
      {
        ...shell,
        mobile: { ...shell.mobile, allowNavigation: ['auth.example.app'] },
      },
      shell.url,
    );
    expect(config.server).toEqual({
      url: shell.url,
      errorPath: 'offline.html',
      allowNavigation: ['auth.example.app'],
    });
  });
});

describe('shellJson', () => {
  it('tells the app’s own pages which site the shells are built for', () => {
    expect(
      JSON.parse(shellJson(shell, 'https://pr1-notes.example.app')),
    ).toEqual({
      id: 'app.example.notes',
      name: 'Notes <beta>',
      url: 'https://pr1-notes.example.app',
      build: 3,
    });
  });
});

describe('offlinePage', () => {
  it('names the app safely and opens the site once online', () => {
    const page = offlinePage(shell, 'https://notes.example.app');
    expect(page).toContain('<title>Notes &lt;beta&gt;</title>');
    expect(page).toContain(
      'window.location.replace("https://notes.example.app")',
    );
  });
});
