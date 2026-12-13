import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanUp, folder } from '../../tests/fixtures/folders.js';
import { deleteKeepingAgent } from '../plugins/remove.js';

afterEach(cleanUp);

const write = (root: string, path: string) => {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, 'x');
};

describe('deleting a removed Plugin’s folder', () => {
  it('keeps agent/ and deletes everything else', () => {
    const root = folder();
    write(root, 'data/todos.db');
    write(root, 'package/server.mjs');
    write(root, 'plugin.log');
    write(root, 'agent/chats.db');
    write(root, 'agent/learnings.md');
    expect(deleteKeepingAgent(root)).toBe(true);
    expect(readdirSync(root)).toEqual(['agent']);
    expect(readdirSync(join(root, 'agent')).sort()).toEqual([
      'chats.db',
      'learnings.md',
    ]);
  });

  it('deletes the whole folder when there is no agent/', () => {
    const root = folder();
    write(root, 'data/todos.db');
    expect(deleteKeepingAgent(root)).toBe(false);
    expect(existsSync(root)).toBe(false);
  });
});
