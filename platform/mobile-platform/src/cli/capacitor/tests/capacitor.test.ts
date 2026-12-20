import { describe, expect, it } from 'vitest';
import { capacitorConfig, carried } from '../index.ts';

const shell = {
  id: 'app.example.notes',
  name: 'Notes <beta>',
  url: 'https://notes.example.app',
  mobile: { build: 3 },
};

describe('capacitorConfig', () => {
  it('tells the app the version of each Capacitor plugin it is built with', () => {
    const plugins = carried([
      {
        name: '@x/haptics',
        version: '1.2.0',
        direct: true,
        hasCapacitorNative: true,
        halves: {},
        native: {},
      },
      {
        name: '@x/desktop-only',
        version: '1.0.0',
        direct: true,
        hasCapacitorNative: false,
        halves: { desktop: './desktop' },
        native: {},
      },
    ]);
    expect(capacitorConfig(shell, shell.url, plugins).plugins).toEqual({
      Keyboard: { resize: 'none', resizeOnFullScreen: true },
      Kestack: {
        url: 'https://notes.example.app',
        plugins: { '@x/haptics': '1.2.0' },
      },
    });
  });

  it('opens the website the app carries, and names the site its updates come from', () => {
    expect(capacitorConfig(shell, 'https://pr1-notes.example.app')).toEqual({
      appId: 'app.example.notes',
      appName: 'Notes <beta>',
      webDir: '.shell/mobile',
      server: { hostname: 'kestack-page.invalid' },
      plugins: {
        Keyboard: { resize: 'none', resizeOnFullScreen: true },
        Kestack: { url: 'https://pr1-notes.example.app', plugins: {} },
      },
    });
  });

  it('lets the app go to the hosts it lists', () => {
    const config = capacitorConfig(
      {
        ...shell,
        mobile: { ...shell.mobile, allowNavigation: ['auth.example.app'] },
      },
      shell.url,
    );
    expect(config.server).toEqual({
      hostname: 'kestack-page.invalid',
      allowNavigation: ['auth.example.app'],
    });
  });
});
