import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer, Stream } from 'effect';
import { expect, it, vi } from 'vitest';
import { KabukiSessions } from '@kestack/devtools-kabuki/devtools';
import type { FlowReport } from '@kestack/devtools-kabuki/devtools';
import { Playwright } from '../../playwright/contract/index.js';
import { recordVideo } from '../real/record.js';

vi.mock('../real/camera.js', () => ({
  FRAMES_A_SECOND: 2,
  openCamera: () =>
    Effect.succeed({
      holdStill: Effect.succeed(Effect.as(Effect.yieldNow, new Uint8Array())),
    }),
}));

vi.mock('../real/ffmpeg.js', () => ({
  ffmpegIsThere: Effect.void,
  startPicture: () =>
    Effect.succeed({
      add: () => Effect.void,
      end: Effect.die('ffmpeg was given no picture'),
    }),
}));

const report: FlowReport = {
  ok: false,
  steps: [{ name: 'Opens the shop', from: 0, to: null }],
  failure: { step: 0, act: null, reason: 'the door is stuck' },
};

it('says why a flow failed when it failed before there was anything to see', async () => {
  const client = {
    playFlow: () => Stream.succeed({ _tag: 'Ended', report }),
  };
  const failed = await Effect.runPromise(
    Effect.flip(
      recordVideo({ token: null })({
        address: 'http://127.0.0.1:1/',
        file: join(mkdtempSync(join(tmpdir(), 'video-')), 'shop.mp4'),
        story: ['opens'],
        size: 'phone',
        hasSound: false,
        builtAt: 0,
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          Layer.mock(Playwright)({ download: () => Effect.succeed('chrome') }),
          Layer.mock(KabukiSessions)({
            waitFor: () => Effect.void as never,
            ask: (_, call) => call(client as never),
          }),
        ),
      ),
    ),
  );
  expect(failed.message).toBe(
    'The flow failed at “Opens the shop”: the door is stuck',
  );
});
