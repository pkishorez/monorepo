import { describe, expect, it } from 'vitest';
import { capacitorConfig, offlinePage } from '../index.ts';

const shell = {
  id: 'app.example.notes',
  name: 'Notes <beta>',
  url: 'https://notes.example.app',
  build: 3,
  minBuild: 2,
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
