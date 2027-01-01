import { join } from 'node:path';
import { Effect } from 'effect';
import { OpenCodeError } from '../contract/index.js';

const FOLDERS = {
  XDG_DATA_HOME: 'data',
  XDG_CONFIG_HOME: 'config',
  XDG_STATE_HOME: 'state',
  XDG_CACHE_HOME: 'cache',
} as const;

const load = () => import('@opencode/sdk/effect');

let loading: ReturnType<typeof load> | undefined;

const loadInto = async (files: string) => {
  const before = Object.keys(FOLDERS).map(
    (name) => [name, process.env[name]] as const,
  );
  for (const [name, folder] of Object.entries(FOLDERS))
    process.env[name] = join(files, folder);
  try {
    return await load();
  } finally {
    for (const [name, value] of before)
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
  }
};

export const loadSdk = (files: string | undefined) =>
  Effect.tryPromise({
    try: () => (loading ??= files === undefined ? load() : loadInto(files)),
    catch: (cause) =>
      new OpenCodeError({ message: 'OpenCode could not be loaded.', cause }),
  });
