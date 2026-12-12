import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import {
  BackgroundDownload,
  mirrorDownloadsToLiveStatus,
} from '@kestack/plugin-background-download';
import { LiveStatus } from '@kestack/plugin-live-status';
import { Api } from '../api/index.ts';
import { about } from './shared/metadata/index.ts';
import {
  DownloadRecord,
  bytesOf,
  digest,
  freshId,
  upsert,
  SupportShown,
  backgroundShown,
} from './shared/records/index.ts';

export const SIZES = [5, 50, 200] as const;
export const SPEEDS = [0, 2000, 8000] as const;

const MB = 1024 * 1024;

const Check = Schema.TaggedUnion({
  Checking: {},
  Matched: { sha256: Schema.String },
  Mismatched: { reason: Schema.String },
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

const refusal = (error: { readonly message: string }) => ({
  _tag: 'Refused' as const,
  reason: error.message,
});

const start = Command.make('start', {
  args: Schema.Struct({
    size: Schema.Literals(SIZES),
    kbps: Schema.Literals(SPEEDS),
  }),
  run: ({ size, kbps }) =>
    Effect.gen(function* () {
      const api = yield* Api;
      const download = yield* (yield* BackgroundDownload).start({
        id: yield* freshId(`${size}mb`),
        url: api.file(size * MB, kbps === 0 ? null : kbps),
        title: `${size} MB${kbps === 0 ? '' : ` at ${kbps / 1000} Mbit/s`}`,
        liveStatus: { group: 'downloads', deepLink: '/downloads' },
      });
      return { _tag: 'Changed' as const, download };
    }).pipe(Effect.catch((error) => Effect.succeed(refusal(error)))),
});

const pause = Command.make('pause', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    BackgroundDownload.use((service) => service.pause(id)).pipe(
      Effect.as({ _tag: 'Settled' as const }),
      Effect.catch((error) => Effect.succeed(refusal(error))),
    ),
});

const resume = Command.make('resume', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    BackgroundDownload.use((service) => service.resume(id)).pipe(
      Effect.map((download) => ({ _tag: 'Changed' as const, download })),
      Effect.catch((error) => Effect.succeed(refusal(error))),
    ),
});

const cancel = Command.make('cancel', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    BackgroundDownload.use((service) => service.cancel(id)).pipe(
      Effect.as({ _tag: 'Settled' as const }),
      Effect.catch((error) => Effect.succeed(refusal(error))),
    ),
});

const remove = Command.make('remove', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    BackgroundDownload.use((service) => service.remove(id)).pipe(
      Effect.as({ _tag: 'Forgot' as const, id }),
    ),
});

const locate = Command.make('locate', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    BackgroundDownload.use((service) => service.src(id)).pipe(
      Effect.map((src) => ({ _tag: 'Located' as const, id, src })),
      Effect.catch((error) => Effect.succeed(refusal(error))),
    ),
});

const check = Command.make('check', {
  args: Schema.Struct({
    id: Schema.String,
    src: Schema.String,
    bytes: Schema.Number,
  }),
  run: ({ id, src, bytes }) =>
    Effect.gen(function* () {
      const expected = yield* (yield* Api).sha256(bytes);
      const actual = yield* digest(src);
      if (actual.bytes !== bytes)
        return {
          _tag: 'Mismatched' as const,
          reason: `${actual.bytes} bytes, not ${bytes}`,
        };
      if (actual.sha256 !== expected)
        return {
          _tag: 'Mismatched' as const,
          reason: `SHA-256 ${actual.sha256.slice(0, 12)}…, not ${expected.slice(0, 12)}…`,
        };
      return { _tag: 'Matched' as const, sha256: expected };
    }).pipe(
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'Mismatched' as const,
          reason: typeof error === 'string' ? error : error.message,
        }),
      ),
      Effect.map((check) => ({ _tag: 'CheckFinished' as const, id, check })),
    ),
});

export const Downloads = Page.define({
  path: '/downloads',
  requires: [BackgroundDownload, LiveStatus, Api],
  metadata: about(
    '/downloads',
    'Downloads',
    'Large downloads that go on while the app sleeps: start one, watch it, cancel it, and check what arrived.',
  ),
  model: {
    support: Schema.NullOr(SupportShown),
    size: Schema.Literals(SIZES),
    kbps: Schema.Literals(SPEEDS),
    downloads: Schema.Array(DownloadRecord),
    srcs: Schema.Record(Schema.String, Schema.String),
    checks: Schema.Record(Schema.String, Check),
    refused: Schema.NullOr(Schema.String),
  },
  message: {
    SupportRead: { support: SupportShown },
    SizePicked: asked(
      { size: Schema.Literals(SIZES) },
      'Pick the size of the next download, in MB',
    ),
    SpeedPicked: asked(
      { kbps: Schema.Literals(SPEEDS) },
      'Pick how fast the API Worker sends the next download, in kilobits a second; 0 for as fast as it can',
    ),
    Started: asked({}, 'Start a download of the size and speed picked'),
    Paused: asked(
      { id: Schema.String },
      'Pause a running download while keeping partial bytes on disk',
    ),
    Resumed: asked(
      { id: Schema.String },
      'Resume a paused or failed download from where it stopped',
    ),
    Cancelled: asked(
      { id: Schema.String },
      'Cancel a download that has not finished',
    ),
    Removed: asked(
      { id: Schema.String },
      'Forget a download and delete its file',
    ),
    Checked: asked(
      { id: Schema.String },
      "Read a finished download's file and compare its length and SHA-256 with the API Worker's",
    ),
    Listed: { downloads: Schema.Array(DownloadRecord) },
    Changed: { download: DownloadRecord },
    Located: { id: Schema.String, src: Schema.String },
    Forgot: { id: Schema.String },
    CheckFinished: { id: Schema.String, check: Check },
    Settled: {},
    Refused: { reason: Schema.String },
  },
});

const without = <A>(record: Readonly<Record<string, A>>, key: string) =>
  Object.fromEntries(Object.entries(record).filter(([each]) => each !== key));

export const DownloadsLive = Downloads.build({
  init: () => ({
    model: {
      support: null,
      size: 5,
      kbps: 0,
      downloads: [],
      srcs: {},
      checks: {},
      refused: null,
    },
  }),
  workers: {
    support: {
      run: (self) =>
        BackgroundDownload.use((service) => service.support).pipe(
          Effect.flatMap((support) =>
            self.send({
              _tag: 'SupportRead',
              support: backgroundShown(support),
            }),
          ),
        ),
    },
    watch: {
      run: (self) =>
        Effect.gen(function* () {
          const service = yield* BackgroundDownload;
          yield* self.send({ _tag: 'Listed', downloads: yield* service.list });
          yield* Effect.forkChild(
            mirrorDownloadsToLiveStatus({
              group: 'downloads',
              deepLink: '/downloads',
            }),
          );
          yield* Stream.runForEach(service.changes, (download) =>
            self.send({ _tag: 'Changed', download }),
          );
        }),
    },
  },
  on: {
    SupportRead: ({ support }) => ({ model: { support } }),
    SizePicked: ({ size }) => ({ model: { size } }),
    SpeedPicked: ({ kbps }) => ({ model: { kbps } }),
    Started: (_, { model }) => ({
      model: { refused: null },
      command: start({ size: model.size, kbps: model.kbps }),
    }),
    Paused: ({ id }) => ({ command: pause({ id }) }),
    Resumed: ({ id }) => ({ command: resume({ id }) }),
    Cancelled: ({ id }) => ({ command: cancel({ id }) }),
    Removed: ({ id }) => ({ command: remove({ id }) }),
    Checked: ({ id }, { model }) => {
      const src = model.srcs[id];
      const download = model.downloads.find((each) => each.id === id);
      return src === undefined || download === undefined
        ? {}
        : {
            model: { checks: { ...model.checks, [id]: { _tag: 'Checking' } } },
            command: check({ id, src, bytes: bytesOf(download.url) }),
          };
    },
    Listed: ({ downloads }, { model }) => ({
      model: { downloads },
      command: downloads
        .filter(
          (each) => each.state === 'done' && model.srcs[each.id] === undefined,
        )
        .map(({ id }) => locate({ id })),
    }),
    Changed: ({ download }, { model }) => ({
      model: { downloads: upsert(model.downloads, download) },
      ...(download.state === 'done' && model.srcs[download.id] === undefined
        ? { command: locate({ id: download.id }) }
        : {}),
    }),
    Located: ({ id, src }, { model }) => ({
      model: { srcs: { ...model.srcs, [id]: src } },
    }),
    Forgot: ({ id }, { model }) => ({
      model: {
        downloads: model.downloads.filter((each) => each.id !== id),
        srcs: without(model.srcs, id),
        checks: without(model.checks, id),
      },
    }),
    CheckFinished: ({ id, check }, { model }) => ({
      model: { checks: { ...model.checks, [id]: check } },
    }),
    Settled: () => ({}),
    Refused: ({ reason }) => ({ model: { refused: reason } }),
  },
});
