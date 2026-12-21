import { createHash } from 'node:crypto';
import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { APP_SERVER_VERSION, APP_UI_VERSION } from '../../connect/index.ts';
import { AppPackage, appManifest } from '../index.ts';

const found = {
  version: '0.0.3',
  connect: {
    id: 'todos',
    name: 'Todos',
    icon: 'check',
    description: 'What to do, on your own Computer',
  },
};

const built = {
  server: new TextEncoder().encode('the server'),
  ui: new TextEncoder().encode('the ui'),
};

describe('appManifest', () => {
  it('says what the App needs from the contracts the SDK was built with', () => {
    expect(appManifest(found, built).needs).toEqual({
      'connect-server/for-app-server': APP_SERVER_VERSION,
      'connect-ui/for-app-ui': APP_UI_VERSION,
    });
  });

  it('names the App from its package, with the SHA-256 of both files', () => {
    expect(appManifest(found, built)).toMatchObject({
      ...found.connect,
      version: '0.0.3',
      sha256: {
        'server.mjs': createHash('sha256').update(built.server).digest('hex'),
        'ui.mjs': createHash('sha256').update(built.ui).digest('hex'),
      },
    });
  });
});

describe('AppPackage', () => {
  it('refuses an id that cannot be a folder or a path', () => {
    expect(() =>
      Schema.decodeUnknownSync(AppPackage)({
        ...found,
        connect: { ...found.connect, id: 'My Todos' },
      }),
    ).toThrow();
  });

  it('refuses a version that is not numbers between dots', () => {
    for (const version of ['data', '..', '1.0.0-beta'])
      expect(() =>
        Schema.decodeUnknownSync(AppPackage)({ ...found, version }),
      ).toThrow();
  });
});
