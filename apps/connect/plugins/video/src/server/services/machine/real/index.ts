import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname } from 'node:path';
import { Effect, Layer } from 'effect';
import { EdgeFailed, Programs } from '../../programs/contract/index.ts';
import { Machine, type Tool } from '../contract/index.ts';
import type { Browser } from '../../../../plugin.ts';
import {
  browserFolders,
  configFiles,
  usesCookies,
  withBrowserCookies,
} from './cookies.ts';

const VERSION: Record<Tool, string> = {
  ffmpeg: '-version',
  ffprobe: '-version',
  'yt-dlp': '--version',
  claude: '--version',
};

const textOf = (file: string) =>
  Effect.promise(() =>
    readFile(file, 'utf8').then(
      (text) => text,
      () => null,
    ),
  );

const present = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  );

export const machineAt = (home: string) => {
  const files = configFiles(home, process.env);
  const folders = browserFolders(home, process.platform, process.env);
  const found = Effect.gen(function* () {
    for (const file of files) {
      const text = yield* textOf(file);
      if (text !== null) return { file, text };
    }
    return null;
  });
  return Layer.effect(
    Machine,
    Effect.map(Programs, ({ capture }) =>
      Machine.of({
        has: (tool) =>
          capture(tool, [VERSION[tool]]).pipe(
            Effect.map((ended) => ended.code === 0),
            Effect.orElseSucceed(() => false),
          ),
        browsers: Effect.promise(async () => {
          const found: Array<Browser> = [];
          for (const [browser, paths] of Object.entries(folders))
            if ((await Promise.all(paths.map(present))).some(Boolean))
              found.push(browser as Browser);
          return found;
        }),
        cookies: Effect.map(found, (config) => ({
          configured: config !== null && usesCookies(config.text),
          file: config?.file ?? null,
        })),
        useBrowserCookies: (browser) =>
          Effect.gen(function* () {
            const config = yield* found;
            const file =
              config === null || config.file.startsWith('/etc/')
                ? files[0]!
                : config.file;
            const before = config?.file === file ? config.text : '';
            yield* Effect.tryPromise({
              try: async () => {
                await mkdir(dirname(file), { recursive: true });
                await writeFile(file, withBrowserCookies(before, browser));
              },
              catch: EdgeFailed.failedWith(`Could not write ${file}`),
            });
            return file;
          }),
      }),
    ),
  );
};

export const realMachine = Layer.suspend(() => machineAt(homedir()));
