import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer, type Scope, Stream } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { ConnectServerHost, Plugin } from '@kestack/connect-plugin';
import { clientAt, serving } from '@kestack/connect-plugin/testing/node';
import { Runtime } from '@kestack/kabuki';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import { StdTableService } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import {
  type SetupState,
  type SetupStepName,
  type Video,
  VideoApi,
  VideoPlugin,
} from '../../../contract/index.ts';
import { videoTable } from '../../db/index.ts';
import { type FakeOptions, fakeEdges, fakeWorld } from '../../fake.ts';
import { serveVideos } from '../../serve.ts';
import { diskAt } from '../../services/disk/real/index.ts';
import { Library } from '../index.ts';

const LINK = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const ID = 'dQw4w9WgXcQ';

const folders: Array<string> = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const unreadable = Layer.effect(
  StdTableService(videoTable.logicalName),
  Effect.map(StdTableService(videoTable.logicalName), (table) => {
    const gone = () => Effect.die(new Error('The disk is gone'));
    return {
      ...table,
      contract: {
        ...table.contract,
        getItem: gone,
        queryItems: gone,
        scanItems: gone,
      },
    };
  }),
).pipe(Layer.provide(Memory.bind(videoTable).layer));

const host = ConnectServerHost.of({
  table: () => Effect.die('the tree is handed its table'),
  status: () => Effect.void,
  directory: Stream.empty,
  assets: { ref: (file) => `assets/${file}`, list: Effect.succeed([]) },
});

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const SET_UP: FakeOptions = {
  beat: '1 millis',
  speechInstalled: true,
  cookies: true,
};

const library = (options: FakeOptions) =>
  Effect.gen(function* () {
    const data = mkdtempSync(join(tmpdir(), 'video-library-'));
    folders.push(data);
    const world = fakeWorld({ beat: '1 millis', ...options });
    const services = world.layer.pipe(Layer.provideMerge(diskAt(data)));
    const server = Plugin.server(VideoPlugin, serveVideos(services));
    const { at, told } = yield* serving(server, data);
    const control = (fake: string, name: string, payload: unknown) =>
      world.control(fake, name, payload).pipe(Effect.orDie);
    return { told, control, video: yield* clientAt(VideoApi, at) };
  });

type Client = Effect.Success<ReturnType<typeof library>>['video'];

const settled = (state: SetupState) =>
  !state.running && state.steps.some(({ status }) => status._tag !== 'Pending');

const setupUntil = (client: Client, done: (state: SetupState) => boolean) =>
  client.Setup().pipe(
    Stream.filter(done),
    Stream.runHead,
    Effect.map((found) => {
      if (found._tag === 'None') throw new Error('Setup never got there');
      return found.value;
    }),
    Effect.timeout('10 seconds'),
  );

const setupSeen = (client: Client) =>
  client.Setup().pipe(
    Stream.takeUntil(settled),
    Stream.runCollect,
    Effect.map((states) => Array.from(states)),
    Effect.timeout('10 seconds'),
  );

const statusOf = (state: SetupState, name: SetupStepName) =>
  state.steps.find((step) => step.name === name)!.status;

const videoUntil = (client: Client, done: (video: Video) => boolean) =>
  client.Videos({ '>': null }).pipe(
    Stream.flattenIterable,
    Stream.map(({ value }) => value),
    Stream.filter((video) => video.id === ID && done(video)),
    Stream.runHead,
    Effect.map((found) => {
      if (found._tag === 'None') throw new Error(`${ID} never got there`);
      return found.value;
    }),
    Effect.timeout('20 seconds'),
  );

type Told = Effect.Success<ReturnType<typeof library>>['told'];

const linesOf = (told: Told) =>
  told.flatMap((said) => (said._tag === 'Line' ? [said] : []));

const toldUntil = (told: Told, text: string) =>
  Effect.sleep('5 millis').pipe(
    Effect.repeat({
      until: () => linesOf(told).some((line) => line.text === text),
    }),
    Effect.timeout('10 seconds'),
  );

describe('Library, Setup and Studio on the fake services', () => {
  it('Setup is Ready when every tool is there and speech is fetched', () =>
    live(
      Effect.gen(function* () {
        const { video } = yield* library(SET_UP);
        const ready = yield* setupUntil(video, ({ ready }) => ready);
        expect(ready.steps.map(({ status }) => status._tag)).toEqual(
          Array(8).fill('Done'),
        );
      }),
    ));

  it('Setup is Blocked by a missing ffmpeg, with how to install it, until it is installed and retried', () =>
    live(
      Effect.gen(function* () {
        const { video, control, told } = yield* library({
          ...SET_UP,
          missing: ['ffmpeg'],
        });
        const blocked = yield* setupUntil(video, settled);
        expect(blocked.ready).toBe(false);
        expect(statusOf(blocked, 'ffmpeg')).toEqual({
          _tag: 'Blocked',
          message: 'ffmpeg is not installed on this computer.',
          instruction: 'Install it with `brew install ffmpeg`, then retry.',
          command: 'brew install ffmpeg',
        });
        expect(statusOf(blocked, 'speech-model')._tag).toBe('Done');
        expect(statusOf(blocked, 'ready')._tag).toBe('Pending');
        yield* toldUntil(
          told,
          'Videos wait for Setup: ffmpeg is not installed on this computer.',
        );
        expect(linesOf(told).at(-1)!.kind).toBe('warning');
        yield* control('video.media', 'SetInstalled', {
          program: 'ffmpeg',
          installed: true,
        });
        yield* video.RetrySetup();
        yield* setupUntil(video, ({ ready }) => ready);
        yield* toldUntil(told, 'Ready to make videos');
      }),
    ));

  it('Setup is Blocked by a missing yt-dlp and Claude Code, until both are installed', () =>
    live(
      Effect.gen(function* () {
        const { video, control } = yield* library({
          ...SET_UP,
          missing: ['yt-dlp', 'claude'],
        });
        const blocked = yield* setupUntil(video, settled);
        expect(statusOf(blocked, 'yt-dlp')).toMatchObject({
          _tag: 'Blocked',
          message: 'yt-dlp is not installed on this computer.',
        });
        expect(statusOf(blocked, 'claude')).toMatchObject({
          _tag: 'Blocked',
          message: 'Claude Code is not installed on this computer.',
        });
        yield* control('video.youtube', 'SetInstalled', { installed: true });
        yield* video.RetrySetup();
        const still = yield* setupUntil(
          video,
          (state) =>
            settled(state) && statusOf(state, 'yt-dlp')._tag === 'Done',
        );
        expect(statusOf(still, 'claude')._tag).toBe('Blocked');
        yield* control('video.claude', 'SetInstalled', { installed: true });
        yield* video.RetrySetup();
        yield* setupUntil(video, ({ ready }) => ready);
      }),
    ));

  it('Setup warns, without blocking, when yt-dlp has no cookies, until it is given a browser', () =>
    live(
      Effect.gen(function* () {
        const { video } = yield* library({ ...SET_UP, cookies: false });
        const ready = yield* setupUntil(video, ({ ready }) => ready);
        expect(statusOf(ready, 'cookies')).toMatchObject({
          _tag: 'Warning',
          browsers: ['chrome', 'firefox', 'safari'],
        });
        yield* video.SetCookies({ browser: 'firefox' });
        const now = yield* setupUntil(video, () => true);
        expect(statusOf(now, 'cookies')).toEqual({
          _tag: 'Done',
          detail: '~/.config/yt-dlp/config',
        });
        expect(now.ready).toBe(true);
      }),
    ));

  it('Setup downloads the speech runtime, then the model, with a percent, and says so on the Status Line', () =>
    live(
      Effect.gen(function* () {
        const { video, told } = yield* library({ cookies: true });
        const states = yield* setupSeen(video);
        const percents = (name: SetupStepName) =>
          states.flatMap((state) => {
            const status = statusOf(state, name);
            return status._tag === 'Running' && status.percent !== null
              ? [status.percent]
              : [];
          });
        expect(percents('speech-model').at(-1)).toBe(100);
        const firstModel = states.findIndex(
          (state) => statusOf(state, 'speech-model')._tag === 'Running',
        );
        expect(statusOf(states[firstModel]!, 'speech-runtime')._tag).toBe(
          'Done',
        );
        expect(states.at(-1)!.ready).toBe(true);
        yield* toldUntil(told, 'Ready to make videos');
        const lines = linesOf(told).map(({ text }) => text);
        expect(lines).toContain('Downloading speech runtime 0%');
        expect(lines).toContain('Downloading speech model 50%');
        expect(lines.at(-1)).toBe('Ready to make videos');
      }),
    ));

  it('Setup is Blocked while speech cannot be fetched offline, until the Computer is back online', () =>
    live(
      Effect.gen(function* () {
        const { video, control } = yield* library({
          cookies: true,
          beat: '20 millis',
        });
        yield* control('video.speech', 'SetOffline', { offline: true });
        const blocked = yield* setupUntil(video, settled);
        expect(blocked.ready).toBe(false);
        expect(statusOf(blocked, 'speech-runtime')).toMatchObject({
          _tag: 'Blocked',
          message:
            'Could not reach the speech downloads: this computer is offline',
        });
        yield* control('video.speech', 'SetOffline', { offline: false });
        yield* video.RetrySetup();
        yield* setupUntil(video, ({ ready }) => ready);
      }),
    ));

  it('says nothing on the Status Line past opening when the Computer is set up already', () =>
    live(
      Effect.gen(function* () {
        const { video, told } = yield* library(SET_UP);
        yield* setupUntil(video, ({ ready }) => ready);
        yield* Effect.sleep('20 millis');
        expect(linesOf(told).map(({ text }) => text)).toEqual([
          'Opening its videos',
        ]);
      }),
    ));

  it('holds a new video while Setup is Blocked, then makes it once Setup is Ready', () =>
    live(
      Effect.gen(function* () {
        const { video, control } = yield* library({
          ...SET_UP,
          missing: ['ffprobe'],
        });
        yield* setupUntil(video, settled);
        yield* video.Create({ url: LINK, strength: 'normal' });
        const held = yield* videoUntil(
          video,
          ({ latest }) => latest === 'Waiting for Setup to finish',
        );
        expect(held).toMatchObject({ state: 'queued', waiting: 'setup' });
        expect(held.steps.every(({ state }) => state === 'pending')).toBe(true);
        yield* control('video.media', 'SetInstalled', {
          program: 'ffprobe',
          installed: true,
        });
        yield* video.RetrySetup();
        const done = yield* videoUntil(video, ({ state }) => state === 'done');
        expect(done.steps.every(({ state }) => state === 'done')).toBe(true);
      }),
    ));

  it('a Video goes through its steps in order, each one done before the next starts', () =>
    live(
      Effect.gen(function* () {
        const { video } = yield* library(SET_UP);
        yield* video.Create({ url: LINK, strength: 'light' });
        yield* videoUntil(video, ({ state }) => state === 'done');
        const log = yield* video.Log({ id: ID, '>': null }).pipe(
          Stream.flattenIterable,
          Stream.map(({ value }) => value.step),
          Stream.takeUntil((step) => step === 'done'),
          Stream.runCollect,
          Effect.timeout('10 seconds'),
        );
        const order = Array.from(log).filter(
          (step, at, all) => at === 0 || all[at - 1] !== step,
        );
        expect(order).toEqual([
          'create',
          'info',
          'download',
          'audio',
          'transcribe',
          'clean-up',
          'render',
          'transcripts',
          'summary',
          'done',
        ]);
      }),
    ));

  it('a Video fails at its download when YouTube refuses it as a bot, and resumes once it no longer does', () =>
    live(
      Effect.gen(function* () {
        const { video, control } = yield* library(SET_UP);
        yield* setupUntil(video, ({ ready }) => ready);
        yield* control('video.youtube', 'SetRefuses', { refuses: true });
        yield* video.Create({ url: LINK, strength: 'normal' });
        const failed = yield* videoUntil(
          video,
          ({ state }) => state === 'failed',
        );
        expect(failed.error?.step).toBe('download');
        expect(failed.error?.message).toContain(
          "Sign in to confirm you're not a bot",
        );
        yield* control('video.youtube', 'SetRefuses', { refuses: false });
        yield* video.Resume({ id: ID });
        const done = yield* videoUntil(video, ({ state }) => state === 'done');
        expect(done.error).toBeNull();
      }),
    ));

  it('is Failed when its table cannot be read, and says why to whoever asks', () =>
    live(
      Effect.gen(function* () {
        const runtime = yield* Runtime.scoped(Library, {
          layer: Layer.mergeAll(
            unreadable,
            fakeEdges(SET_UP),
            defaultBroadcaster,
            Layer.succeed(ConnectServerHost, host),
          ),
        });
        const asked = yield* Effect.exit(runtime.root.operations.listVideos());
        expect(runtime.root._tag).toBe('Failed');
        expect(String(asked)).toContain('The videos could not be read');
      }),
    ));
});
