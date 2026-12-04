import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { computerFolders, computerNames } from '../index.js';

const linux = {
  env: { XDG_RUNTIME_DIR: '/run/user/1000' },
  platform: 'linux' as const,
  home: '/home/ada',
  tmp: '/tmp',
  uid: 1000,
};

describe('computerFolders', () => {
  it('keeps everything of a Computer in one folder', () => {
    const own = computerFolders('main', linux);
    expect(own.home).toBe('/home/ada/.local/share/kestack/connect/main');
    expect(own.db).toBe(`${own.home}/ke-connect.db`);
    expect(own.backups).toBe(`${own.home}/backups`);
    expect(own.log).toBe(`${own.home}/connect.log`);
    expect(own.plugins).toBe(`${own.home}/plugins`);
  });

  it('shares one cache between the Computers of a machine', () => {
    expect(computerFolders('main', linux).cache).toBe(
      '/home/ada/.cache/kestack/connect',
    );
    expect(computerFolders('work', linux).cache).toBe(
      computerFolders('main', linux).cache,
    );
  });

  it('follows XDG_DATA_HOME and XDG_CACHE_HOME', () => {
    const own = computerFolders('main', {
      ...linux,
      env: { XDG_DATA_HOME: '/dev/share', XDG_CACHE_HOME: '/dev/cache' },
    });
    expect(own.home).toBe('/dev/share/kestack/connect/main');
    expect(own.cache).toBe('/dev/cache/kestack/connect');
  });

  it('names both sockets of a Computer in one short folder', () => {
    const { sockets } = computerFolders('work', linux);
    expect(sockets.folder).toMatch(/^\/run\/user\/1000\/kestack\/[a-f0-9]{8}$/);
    expect(sockets.control).toBe(`${sockets.folder}/connect.sock`);
    expect(sockets.computer).toBe(`${sockets.folder}/computer.sock`);
  });

  it('gives named pipes on Windows', () => {
    const own = computerFolders('main', {
      env: { LOCALAPPDATA: 'C:\\Users\\ada\\AppData\\Local' },
      platform: 'win32',
      home: 'C:\\Users\\ada',
    });
    expect(own.home).toBe(
      'C:\\Users\\ada\\AppData\\Local\\kestack\\connect\\main',
    );
    expect(own.sockets.control).toMatch(
      /^\\\\\.\\pipe\\kestack-[a-f0-9]{8}-connect$/,
    );
    expect(own.sockets.folder).toBeNull();
  });

  it('refuses a name that cannot be a folder', () => {
    expect(() => computerFolders('Main', linux)).toThrow(/not a Computer name/);
  });

  it('refuses a runtime folder too long for a socket', () => {
    expect(() =>
      computerFolders('main', {
        ...linux,
        env: { XDG_RUNTIME_DIR: `/${'r'.repeat(90)}` },
      }),
    ).toThrow(/longer than 103 bytes/);
  });
});

describe('computerNames', () => {
  it('lists each Computer folder, and nothing else', () => {
    const home = mkdtempSync(join(tmpdir(), 'kc2-names-'));
    try {
      const where = { ...linux, home, env: {} };
      expect(computerNames(where)).toEqual([]);
      for (const name of ['work', 'main', 'Not-A-Name'])
        mkdirSync(join(home, '.local/share/kestack/connect', name), {
          recursive: true,
        });
      expect(computerNames(where)).toEqual(['main', 'work']);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
});
