import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { mkdtemp, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Effect, Layer, Queue, Stream } from 'effect';
import {
  DownloadFailed,
  Downloader,
  type Info,
  Setup,
  type Tool,
  TOOLS,
} from './library/index.ts';

const YT_DLP = 'yt-dlp';

const FORMAT = [
  '--format',
  'bv*[height<=1080]+ba/b[height<=1080]/bv*+ba/b',
  '--format-sort',
  'vcodec:h264,ext:mp4:m4a',
  '--merge-output-format',
  'mp4',
];

const SOUND = ['--format', 'ba[ext=m4a]/ba/b'];

const COMMON = ['--no-playlist', '--no-warnings', '--no-color'];

const PROGRESS = 'progress';

const FILE = 'file';

export const infoArgs = (url: string) => [
  ...COMMON,
  ...FORMAT,
  '--dump-single-json',
  '--',
  url,
];

export const downloadArgs = (
  url: string,
  folder: string,
  soundOnly = false,
) => [
  ...COMMON,
  ...(soundOnly ? SOUND : FORMAT),
  '--newline',
  '--quiet',
  '--progress',
  '--progress-template',
  `download:${PROGRESS} %(progress.downloaded_bytes)s %(progress.total_bytes,progress.total_bytes_estimate)s`,
  '--print',
  `after_move:${FILE} %(filepath)s`,
  '--output',
  join(folder, 'video.%(ext)s'),
  '--',
  url,
];

const text = (value: unknown) =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;

const seconds = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.round(value)
    : null;

export const infoOf = (json: unknown): Info => {
  const found = (
    typeof json === 'object' && json !== null ? json : {}
  ) as Readonly<Record<string, unknown>>;
  const formats = found['requested_formats'];
  return {
    title: text(found['title']),
    channel: text(found['channel']) ?? text(found['uploader']),
    duration: seconds(found['duration']),
    thumbnail: text(found['thumbnail']),
    parts: Array.isArray(formats) && formats.length > 0 ? formats.length : 1,
    language: text(found['language']),
  };
};

export const progressTracker = (parts: number) => {
  let part = 0;
  let last = 0;
  return (line: string): number | null => {
    const found = new RegExp(`^${PROGRESS} (\\d+) (\\d+)`).exec(line);
    if (found === null) return null;
    const done = Number(found[1]);
    const total = Number(found[2]);
    if (total <= 0) return null;
    if (done < last) part += 1;
    last = done;
    const whole = Math.max(parts, part + 1);
    return Math.min(1, (part + Math.min(done / total, 1)) / whole);
  };
};

export const fileOf = (lines: ReadonlyArray<string>) =>
  lines
    .filter((line) => line.startsWith(`${FILE} `))
    .map((line) => line.slice(FILE.length + 1).trim())
    .at(-1) ?? null;

export const whyOf = (errors: ReadonlyArray<string>, code: number | null) => {
  const said = errors.map((line) => line.trim()).filter((line) => line !== '');
  const error = said.findLast((line) => line.startsWith('ERROR:'));
  return (
    error?.replace(/^ERROR:\s*/, '') ??
    said.at(-1) ??
    `yt-dlp stopped with code ${code ?? 'unknown'}`
  );
};

const ERRORS_KEPT = 20;

const notInstalled = (cause: unknown) =>
  (cause as { readonly code?: unknown } | null)?.code === 'ENOENT';

const lines = (args: ReadonlyArray<string>) =>
  Stream.callback<string, DownloadFailed>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const child = spawn(YT_DLP, args, {
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        const errors: Array<string> = [];
        const failed = (why: string) =>
          Effect.runSync(Queue.fail(queue, new DownloadFailed({ why })));
        createInterface({ input: child.stdout }).on('line', (line) =>
          Queue.offerUnsafe(queue, line),
        );
        createInterface({ input: child.stderr }).on('line', (line) => {
          errors.push(line);
          if (errors.length > ERRORS_KEPT) errors.shift();
        });
        child.on('error', (cause) =>
          failed(
            notInstalled(cause)
              ? 'yt-dlp is not installed on this Computer'
              : String(cause),
          ),
        );
        child.on('close', (code) =>
          code === 0 ? Queue.endUnsafe(queue) : failed(whyOf(errors, code)),
        );
        return child;
      }),
      (child) =>
        Effect.sync(() => {
          if (child.exitCode === null && child.signalCode === null)
            child.kill('SIGTERM');
        }),
    ),
  );

const failedWith = (cause: unknown) =>
  new DownloadFailed({
    why: cause instanceof Error ? cause.message : String(cause),
  });

const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({ try: run, catch: failedWith });

const temporary = Effect.acquireRelease(
  attempt(() => mkdtemp(join(tmpdir(), 'connect-video-'))),
  (folder) =>
    Effect.promise(() => rm(folder, { recursive: true, force: true })),
);

const downloadedIn = (folder: string, printed: string | null) =>
  attempt(async () => {
    if (printed !== null) return printed;
    const [first] = (await readdir(folder)).filter((name) =>
      name.startsWith('video.'),
    );
    if (first === undefined) throw new Error('yt-dlp wrote no video');
    return join(folder, first);
  });

export const ytDlp: Layer.Layer<Downloader> = Layer.succeed(Downloader, {
  info: (url) =>
    Stream.runCollect(lines(infoArgs(url))).pipe(
      Effect.flatMap((said) =>
        Effect.try({
          try: () => infoOf(JSON.parse(Array.from(said).join('\n'))),
          catch: () =>
            new DownloadFailed({ why: 'yt-dlp told nothing about it' }),
        }),
      ),
    ),
  download: (url, { parts, soundOnly }, progress) =>
    Effect.gen(function* () {
      const folder = yield* temporary;
      const tracked = progressTracker(soundOnly ? 1 : parts);
      const said: Array<string> = [];
      yield* Stream.runForEach(
        lines(downloadArgs(url, folder, soundOnly)),
        (line) => {
          said.push(line);
          const fraction = tracked(line);
          return fraction === null ? Effect.void : progress(fraction);
        },
      );
      const file = yield* downloadedIn(folder, fileOf(said));
      const size = (yield* attempt(() => stat(file))).size;
      return {
        size,
        bytes: Stream.fromAsyncIterable(
          createReadStream(file) as AsyncIterable<Uint8Array>,
          failedWith,
        ),
      };
    }),
});

const answers = (tool: Tool) =>
  Effect.callback<boolean>((resume) => {
    const child = spawn(tool, [tool === 'ffmpeg' ? '-version' : '--version'], {
      stdio: 'ignore',
    });
    child.on('error', () => resume(Effect.succeed(false)));
    child.on('close', (code) => resume(Effect.succeed(code === 0)));
  }).pipe(
    Effect.timeoutOption('10 seconds'),
    Effect.map((answered) => answered._tag === 'Some' && answered.value),
  );

const WINGET: Readonly<Record<Tool, string>> = {
  'yt-dlp': 'yt-dlp.yt-dlp',
  ffmpeg: 'Gyan.FFmpeg',
};

export const installLine = (
  platform: NodeJS.Platform,
  missing: ReadonlyArray<Tool>,
) => {
  if (platform === 'darwin') return `brew install ${missing.join(' ')}`;
  if (platform === 'win32')
    return `winget install ${missing.map((tool) => WINGET[tool]).join(' ')}`;
  if (platform === 'linux')
    return missing
      .map((tool) =>
        tool === 'yt-dlp' ? 'pipx install yt-dlp' : 'sudo apt install ffmpeg',
      )
      .join(' && ');
  return `install ${missing.join(' and ')}`;
};

export const onPath: Layer.Layer<Setup> = Layer.succeed(Setup, {
  missing: Effect.map(
    Effect.forEach(TOOLS, (tool) =>
      Effect.map(answers(tool), (found) => (found ? [] : [tool])),
    ),
    (found) => found.flat(),
  ),
  install: (missing) => installLine(process.platform, missing),
});
