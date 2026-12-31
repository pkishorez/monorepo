import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { Effect } from 'effect';
import type { VideoFailed } from '../contract/index.js';
import { attempt } from './attempt.js';
import { FRAMES_A_SECOND } from './camera.js';

const MISSING =
  'Making a video needs ffmpeg, which is not on this computer. Install it with: brew install ffmpeg';

const EXACT_COLORS =
  'format=gbrp,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p';

const PICTURES = [
  '-f',
  'image2pipe',
  '-framerate',
  `${FRAMES_A_SECOND}`,
  '-c:v',
  'mjpeg',
  '-i',
  '-',
  '-vf',
  EXACT_COLORS,
  '-c:v',
  'libx264',
  '-crf',
  '16',
  '-preset',
  'medium',
  '-color_primaries',
  'bt709',
  '-color_trc',
  'bt709',
  '-colorspace',
  'bt709',
  '-color_range',
  'tv',
  '-movflags',
  '+faststart',
];

const ffmpeg = (args: ReadonlyArray<string>) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const child = spawn('ffmpeg', ['-v', 'error', '-y', ...args], {
        stdio: ['pipe', 'ignore', 'pipe'],
      });
      let said = '';
      child.stderr.on('data', (more) => (said += more));
      child.stdin.on('error', () => undefined);
      const ended = new Promise<void>((resolve, reject) => {
        child.once('error', (error) =>
          reject(
            'code' in error && error.code === 'ENOENT'
              ? new Error(MISSING)
              : error,
          ),
        );
        child.once('close', (code) =>
          code === 0
            ? resolve()
            : reject(new Error(`ffmpeg failed. ${said.trim()}`)),
        );
      });
      ended.catch(() => undefined);
      return { child, ended };
    }),
    ({ child }) => Effect.sync(() => child.kill('SIGKILL')),
  );

export const ffmpegIsThere: Effect.Effect<void, VideoFailed> = Effect.scoped(
  Effect.flatMap(ffmpeg(['-version']), ({ ended }) => attempt(() => ended)),
);

export const startPicture = (file: string) =>
  Effect.map(ffmpeg([...PICTURES, file]), ({ child, ended }) => ({
    add: (picture: Uint8Array) =>
      attempt(async () => {
        if (!child.stdin.write(picture))
          await Promise.race([once(child.stdin, 'drain'), ended]);
      }),
    end: attempt(() => {
      child.stdin.end();
      return ended;
    }),
  }));

export const withSound = (asked: {
  readonly picture: string;
  readonly wave: Uint8Array;
  readonly file: string;
}) =>
  Effect.scoped(
    Effect.gen(function* () {
      const { child, ended } = yield* ffmpeg([
        '-i',
        asked.picture,
        '-f',
        'wav',
        '-i',
        '-',
        '-c:v',
        'copy',
        '-c:a',
        'aac_at',
        '-b:a',
        '192k',
        '-movflags',
        '+faststart',
        asked.file,
      ]);
      child.stdin.end(asked.wave);
      yield* attempt(() => ended);
    }),
  );
