import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname } from 'node:path';
import { Effect, Layer } from 'effect';
import type { Browser } from '../../../../contract/index.ts';
import { Disk } from '../../disk/contract/index.ts';
import { EdgeFailed, Programs } from '../../programs/contract/index.ts';
import { YouTube } from '../contract/index.ts';
import {
  browserFolders,
  configFiles,
  usesCookies,
  withBrowserCookies,
} from './cookies.ts';
import {
  downloadArgs,
  downloadProgress,
  infoArgs,
  ORIGINAL,
  readInfo,
  youtubeFailure,
} from './parse.ts';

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

export const youtubeAt = (home: string) =>
  Layer.effect(
    YouTube,
    Effect.gen(function* () {
      const disk = yield* Disk;
      const { capture, has, lines } = yield* Programs;
      const files = configFiles(home, process.env);
      const folders = browserFolders(home, process.platform, process.env);
      const config = Effect.gen(function* () {
        for (const file of files) {
          const text = yield* textOf(file);
          if (text !== null) return { file, text };
        }
        return null;
      });
      const browsers = Effect.promise(async () => {
        const found: Array<Browser> = [];
        for (const [browser, paths] of Object.entries(folders))
          if ((await Promise.all(paths.map(present))).some(Boolean))
            found.push(browser as Browser);
        return found;
      });
      return YouTube.of({
        ready: Effect.flatMap(has('yt-dlp', ['--version']), (found) =>
          found ? Effect.void : Effect.fail(YouTube.missing),
        ),
        cookies: Effect.gen(function* () {
          const found = yield* config;
          return {
            configured: found !== null && usesCookies(found.text),
            file: found?.file ?? null,
            browsers: yield* browsers,
          };
        }),
        useCookies: (browser) =>
          Effect.gen(function* () {
            const found = yield* config;
            const file =
              found === null || found.file.startsWith('/etc/')
                ? files[0]!
                : found.file;
            const before = found?.file === file ? found.text : '';
            yield* Effect.tryPromise({
              try: async () => {
                await mkdir(dirname(file), { recursive: true });
                await writeFile(file, withBrowserCookies(before, browser));
              },
              catch: EdgeFailed.failedWith(`Could not write ${file}`),
            });
            return file;
          }),
        info: (url) =>
          Effect.gen(function* () {
            const ran = yield* capture('yt-dlp', infoArgs(url));
            if (ran.code !== 0)
              return yield* new EdgeFailed({
                message: youtubeFailure("read the video's details", ran.tail),
              });
            const json = yield* Effect.try({
              try: () => JSON.parse(ran.out) as unknown,
              catch: () =>
                new EdgeFailed({
                  message: youtubeFailure("read the video's details", [
                    'ERROR: it printed no JSON',
                  ]),
                }),
            });
            return readInfo(json);
          }),
        download: ({ url, format, parts, folder, progress }) =>
          Effect.gen(function* () {
            yield* disk.folder(folder);
            const follow = downloadProgress(parts);
            const ran = yield* lines(
              'yt-dlp',
              downloadArgs(url, disk.at(folder), format),
              (text) => {
                const step = follow(text);
                return step.progress === null
                  ? Effect.void
                  : progress(step.progress, step.started);
              },
            );
            if (ran.code !== 0)
              return yield* new EdgeFailed({
                message: youtubeFailure('download the video', ran.tail),
              });
            const file = `${folder}/${ORIGINAL}.mp4`;
            if (!(yield* disk.exists(file)))
              return yield* new EdgeFailed({
                message: `yt-dlp finished, but ${file} is not there. ${ran.tail.slice(-2).join(' ')}`,
              });
            return file;
          }),
        thumbnail: (url, out) =>
          Effect.gen(function* () {
            const response = yield* Effect.tryPromise({
              try: (signal) => fetch(url, { signal }),
              catch: EdgeFailed.failedWith(`Could not reach ${url}`),
            });
            if (!response.ok)
              return yield* new EdgeFailed({
                message: `${url} answered ${response.status}`,
              });
            const bytes = yield* Effect.tryPromise({
              try: () => response.arrayBuffer(),
              catch: EdgeFailed.failedWith(`Could not read ${url}`),
            });
            yield* disk.write(out, new Uint8Array(bytes));
          }),
      });
    }),
  );

export const realYouTube = Layer.suspend(() => youtubeAt(homedir()));
