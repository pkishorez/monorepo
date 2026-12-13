import { randomUUID } from 'node:crypto';
import {
  existsSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { Effect } from 'effect';
import type { KeyState } from '../actions.ts';

const file = (root: string) => join(root, 'openrouter.key');
export const keyFor = (root: string) =>
  existsSync(file(root))
    ? readFileSync(file(root), 'utf8').trim()
    : process.env['OPENROUTER_API_KEY']?.trim();
export const configure = (
  root: string,
  key?: string | null,
): Effect.Effect<typeof KeyState.Type> =>
  Effect.tryPromise(async (): Promise<typeof KeyState.Type> => {
    const path = file(root);
    if (key === null) rmSync(path, { force: true });
    else if (key !== undefined) {
      const value = key.trim();
      if (!/^sk-or-[a-zA-Z0-9_-]{10,200}$/.test(value)) return 'invalid';
      const result = await fetch('https://openrouter.ai/api/v1/key', {
        headers: { Authorization: 'Bearer ' + value },
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      if (result.status === 401 || result.status === 403) return 'invalid';
      if (!result.ok) return 'unavailable';
      const temp = path + '.' + randomUUID();
      try {
        writeFileSync(temp, value, { mode: 0o600, flag: 'wx' });
        renameSync(temp, path);
      } finally {
        rmSync(temp, { force: true });
      }
    }
    return existsSync(path)
      ? 'saved'
      : keyFor(root)
        ? 'environment'
        : 'missing';
  }).pipe(Effect.orElseSucceed(() => 'unavailable' as const));
