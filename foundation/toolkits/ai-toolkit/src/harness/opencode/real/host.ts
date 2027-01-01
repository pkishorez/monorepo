import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import type { Defaults, HostOptions } from '../contract/index.js';

export interface HostInput {
  readonly host?: HostOptions | undefined;
  readonly home?: string | undefined;
  readonly defaults?: Defaults | undefined;
  readonly files?: string | undefined;
}

const sdkVersion = (): string | undefined => {
  const require = createRequire(import.meta.url);
  const found = (require.resolve.paths('@opencode/sdk') ?? [])
    .map((folder) => join(folder, '@opencode', 'sdk', 'package.json'))
    .find(existsSync);
  if (found === undefined) return undefined;
  const parsed: unknown = JSON.parse(readFileSync(found, 'utf8'));
  return typeof parsed === 'object' &&
    parsed !== null &&
    'version' in parsed &&
    typeof parsed.version === 'string'
    ? parsed.version
    : undefined;
};

const empty = Effect.acquireRelease(
  Effect.sync(() => mkdtempSync(join(tmpdir(), 'opencode-none-'))),
  (folder) =>
    Effect.sync(() => rmSync(folder, { recursive: true, force: true })),
);

export const hostOptions = (input: HostInput) =>
  Effect.gen(function* () {
    const host = input.host ?? {};
    const none = input.defaults === 'none';
    if (input.home !== undefined) mkdirSync(input.home, { recursive: true });
    const directory =
      host.config?.directory ?? (none ? yield* empty : input.home) ?? undefined;
    const path =
      host.database?.path ??
      (input.home === undefined ? undefined : join(input.home, 'opencode.db'));
    const version = host.app?.version ?? sdkVersion();
    const options: HostOptions = {
      ...host,
      ...(version === undefined ? {} : { app: { ...host.app, version } }),
      ...(path === undefined ? {} : { database: { ...host.database, path } }),
      config: {
        ...host.config,
        ...(directory === undefined ? {} : { directory }),
        ...(none ? { project: false, claude: false } : {}),
      },
      ...(none
        ? { instructions: { ...host.instructions, claude: false } }
        : {}),
    };
    return options;
  });
