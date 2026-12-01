import { Cause, Effect, Exit, Queue, Schema, Stream } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  clientOf,
  instancesOf,
  PluginLinks,
  PluginStatus,
  type InstanceAt,
} from '@kestack/connect/plugin';
import { nextUlid } from '@kestack/std-toolkit/core';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import {
  oldToNew,
  Replica,
  Store,
  type Strategy,
  type Wire,
} from '@kestack/std-toolkit/replica';
import {
  Browser,
  Detail,
  LogLine,
  type SetupStep,
  Strength,
  Video,
  VideoPlugin,
} from '@kestack/connect-plugin-video/api';

export const keyOf = (at: InstanceAt) => `${at.computer}/${at.name}`;

export const instanceAt = (key: string): InstanceAt => {
  const at = key.lastIndexOf('/');
  return { computer: key.slice(0, at), name: key.slice(at + 1) };
};

export const failedOf = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return null;
  const error = Cause.squash(exit.cause);
  return error instanceof Error ? error.message : String(error);
};

export const videoAt = (key: string) => clientOf(VideoPlugin, instanceAt(key));

const decodeVideo = Schema.decodeUnknownEffect(Video.entity);
export const encodeVideo = Schema.encodeEffect(Video.entity);
const decodeDetail = Schema.decodeUnknownEffect(Detail.entity);
const encodeDetail = Schema.encodeEffect(Detail.entity);
const decodeLine = Schema.decodeUnknownEffect(LogLine.entity);
const encodeLine = Schema.encodeEffect(LogLine.entity);

type From = { readonly key: string; readonly after: Wire | null };

const videosOn = ({ key, after }: From) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const video = yield* videoAt(key);
      const cursor = after === null ? null : yield* decodeVideo(after);
      return video
        .Videos({ '>': cursor })
        .pipe(
          Stream.mapEffect((batch) =>
            Effect.forEach(batch, (each) => encodeVideo(each)),
          ),
        );
    }),
  );

const detailOn =
  (id: string) =>
  ({ key, after }: From) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const video = yield* videoAt(key);
        const cursor = after === null ? null : yield* decodeDetail(after);
        return video
          .Detail({ id, '>': cursor })
          .pipe(
            Stream.mapEffect((batch) =>
              Effect.forEach(batch, (each) => encodeDetail(each)),
            ),
          );
      }),
    );

const logOn =
  (id: string) =>
  ({ key, after }: From) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const video = yield* videoAt(key);
        const cursor = after === null ? null : yield* decodeLine(after);
        return video
          .Log({ id, '>': cursor })
          .pipe(
            Stream.mapEffect((batch) =>
              Effect.forEach(batch, (each) => encodeLine(each)),
            ),
          );
      }),
    );

const SavedStatus = Schema.Union([
  Schema.Struct({ _tag: Schema.Literal('Pending') }),
  Schema.Struct({
    _tag: Schema.Literal('Running'),
    percent: Schema.NullOr(Schema.Finite),
    detail: Schema.String,
  }),
  Schema.Struct({
    _tag: Schema.Literal('Done'),
    detail: Schema.NullOr(Schema.String),
  }),
  Schema.Struct({
    _tag: Schema.Literal('Warning'),
    message: Schema.String,
    browsers: Schema.Array(Browser),
  }),
  Schema.Struct({
    _tag: Schema.Literal('Blocked'),
    message: Schema.String,
    instruction: Schema.String,
    command: Schema.NullOr(Schema.String),
  }),
]);

export const SetupRow = EntityESchema.make('SetupRow', 'id', {
  title: Schema.String,
  status: SavedStatus,
  at: Schema.Finite,
}).build();
export type SetupRow = typeof SetupRow.Type;

const encodeSetupRow = Schema.encodeEffect(SetupRow.entity);

const setupWireOf = (row: SetupRow, removed = false) =>
  Effect.flatMap(nextUlid, (_u) =>
    encodeSetupRow({
      value: row,
      meta: { _e: 'SetupRow', _v: SetupRow.latestVersion, _d: removed, _u },
    }),
  ) as Effect.Effect<Wire, Schema.SchemaError>;

export const setupChangesOf = (
  seen: Readonly<Record<string, string>>,
  steps: ReadonlyArray<SetupStep>,
) => {
  const rows = steps.map((step, at): SetupRow => ({
    id: step.name,
    title: step.title,
    status: step.status,
    at,
  }));
  const next = Object.fromEntries(
    rows.map((row) => [
      row.id,
      JSON.stringify([row.at, row.title, row.status]),
    ]),
  );
  return {
    changed: rows.filter((row) => seen[row.id] !== next[row.id]),
    gone: Object.keys(seen).filter((id) => !(id in next)),
    seen: next,
  };
};

const Seen = Schema.Struct({
  seen: Schema.Record(Schema.String, Schema.String),
});

const watchingSetup: Strategy<string, typeof Seen.Type, PluginLinks> = {
  name: 'watch',
  state: Seen,
  initial: { seen: {} },
  run: ({ key, state }) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const video = yield* videoAt(key);
        let seen = state.seen;
        return video.Setup().pipe(
          Stream.mapEffect((now) =>
            Effect.gen(function* () {
              const change = setupChangesOf(seen, now.steps);
              seen = change.seen;
              const kept = yield* Effect.forEach(change.changed, (row) =>
                setupWireOf(row),
              );
              const removed = yield* Effect.forEach(change.gone, (id) =>
                setupWireOf(
                  { id, title: '', status: { _tag: 'Pending' }, at: 0 },
                  true,
                ),
              );
              return {
                entities: [...kept, ...removed],
                state: { seen: change.seen },
              };
            }),
          ),
        );
      }),
    ),
};

const onlineNow = () =>
  typeof navigator === 'undefined' || navigator.onLine !== false;

export const onlineChanges: Stream.Stream<boolean> =
  typeof window === 'undefined'
    ? Stream.concat(Stream.make(true), Stream.never)
    : Stream.callback<boolean>((queue) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            const told = () => void Queue.offerUnsafe(queue, onlineNow());
            told();
            window.addEventListener('online', told);
            window.addEventListener('offline', told);
            return told;
          }),
          (told) =>
            Effect.sync(() => {
              window.removeEventListener('online', told);
              window.removeEventListener('offline', told);
            }),
        ),
      ).pipe(Stream.changes);

const reachable = ({ key }: { readonly key: string }) =>
  Stream.unwrap(
    Effect.map(instancesOf(VideoPlugin), (lists) =>
      Stream.zipLatest(
        lists.pipe(
          Stream.map(({ instances }) =>
            instances.some((each) => keyOf(each) === key && each.reachable),
          ),
        ),
        onlineChanges,
      ).pipe(
        Stream.map(([open, online]) => open && online),
        Stream.changes,
      ),
    ),
  );

export const VideoReplica = Replica.make('video', {
  key: Schema.String,
  gate: reachable,
  gcTime: '30 seconds',
  collections: {
    videos: { schema: Video, sync: oldToNew({ subscribe: videosOn }) },
    log: {
      schema: LogLine,
      by: 'video',
      sync: (id: string) => oldToNew({ subscribe: logOn(id) }),
    },
    details: {
      schema: Detail,
      by: 'id',
      sync: (id: string) => oldToNew({ subscribe: detailOn(id) }),
    },
    setup: { schema: SetupRow, sync: watchingSetup },
  },
});

export const Layout = Schema.Literals(['split', 'theater']);
export type Layout = typeof Layout.Type;

export const Tab = Schema.Literals(['summary', 'transcript', 'cuts']);
export type Tab = typeof Tab.Type;

export const Prefs = EntityESchema.make('Prefs', 'id', {
  strength: Strength,
  instance: Schema.NullOr(Schema.String),
  layout: Layout,
  speed: Schema.Finite,
  volume: Schema.Finite,
  muted: Schema.Boolean,
}).build();
export type Prefs = typeof Prefs.Type;

export const PREFS = 'prefs';

export const PREFS_DEFAULT: Prefs = {
  id: PREFS,
  strength: 'normal',
  instance: null,
  layout: 'split',
  speed: 1,
  volume: 1,
  muted: false,
};

export const PrefsPatch = Schema.Struct({
  strength: Schema.optionalKey(Strength),
  instance: Schema.optionalKey(Schema.NullOr(Schema.String)),
  layout: Schema.optionalKey(Layout),
  speed: Schema.optionalKey(Schema.Finite),
  volume: Schema.optionalKey(Schema.Finite),
  muted: Schema.optionalKey(Schema.Boolean),
});
export type PrefsPatch = typeof PrefsPatch.Type;

export const Watched = EntityESchema.make('Watched', 'id', {
  time: Schema.Finite,
  tab: Tab,
  following: Schema.Boolean,
  transcriptRow: Schema.Finite,
  cutsRow: Schema.Finite,
}).build();
export type Watched = typeof Watched.Type;

export const watchedId = (key: string, id: string) => `${key}/${id}`;

export const VideoDevice = Replica.make('video-device', {
  collections: {
    prefs: { schema: Prefs },
    watched: { schema: Watched },
  },
});

export const DevicePrefs = Replica.read('DevicePrefs', {
  uses: [VideoDevice],
  args: Schema.Struct({}),
  query: () => (q) => q.from({ prefs: VideoDevice.at().prefs }),
});

const encodePrefs = Schema.encodeEffect(Prefs.entity);

const prefsNow = (patch: PrefsPatch): Prefs => {
  const saved = VideoDevice.at().prefs.get(PREFS);
  return {
    ...PREFS_DEFAULT,
    ...(saved === undefined
      ? {}
      : {
          strength: saved.strength,
          instance: saved.instance,
          layout: saved.layout,
          speed: saved.speed,
          volume: saved.volume,
          muted: saved.muted,
        }),
    ...patch,
    id: PREFS,
  };
};

export const SavePrefs = Replica.mutation('SavePrefs', {
  uses: [VideoDevice],
  into: () => [VideoDevice.at()],
  optimistic: (patch: PrefsPatch) => {
    const prefs = VideoDevice.at().prefs;
    const next = prefsNow(patch);
    if (prefs.has(PREFS))
      prefs.update(PREFS, (draft) => {
        Object.assign(draft, next);
      });
    else prefs.insert(next);
  },
  run: (patch) =>
    Effect.gen(function* () {
      const _u = yield* nextUlid;
      return [
        yield* encodePrefs({
          value: prefsNow(patch),
          meta: { _e: 'Prefs', _v: Prefs.latestVersion, _d: false, _u },
        }),
      ];
    }),
});

export const Instance = Schema.Struct({
  computer: Schema.String,
  computerName: Schema.String,
  name: Schema.String,
  status: Schema.NullOr(PluginStatus),
  reachable: Schema.Boolean,
});
export type Instance = typeof Instance.Type;

export const Origins = Schema.Record(
  Schema.String,
  Schema.NullOr(Schema.String),
);
export type Origins = typeof Origins.Type;

export const Block = Schema.Literals(['Offline', 'Away', 'NotRunning']);
export type Block = typeof Block.Type;

export const OneVideo = Schema.Struct({
  key: Schema.String,
  id: Schema.String,
});
export type OneVideo = typeof OneVideo.Type;

export const Move = Schema.Literals(['push', 'back', 'none']);

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const VideoShape = Actor.define('Video', {
  description:
    "The video Plugin's screens: every video on every Computer that runs it, saved on this device, with one video opened on top of the list while it is made or watched.",
  requires: [PluginLinks, Store],
  props: Schema.Struct({ pick: Schema.NullOr(Schema.String) }),
  model: {
    instances: Schema.Array(Instance),
    origins: Origins,
    savedAt: Schema.NullOr(Schema.Finite),
    heard: Schema.Boolean,
    online: Schema.Boolean,
    dropped: Schema.Array(Schema.String),
    move: Move,
  },
  state: Schema.TaggedUnion({
    Listing: {},
    Watching: OneVideo.fields,
  }),
  message: {
    InstancesHeard: {
      instances: Schema.Array(Instance),
      origins: Origins,
      savedAt: Schema.Finite,
      live: Schema.Boolean,
    },
    ConnectionChanged: { online: Schema.Boolean },
    Dropped: { keys: Schema.Array(Schema.String) },
    VideoOpened: OneVideo,
    ScreenClosed: {},
    BackAsked: asked(
      {},
      'Close the open video and go back to the list, as its back button or a swipe right does',
    ),
    UpAsked: {},
    StatusAsked: { computer: Schema.String, instance: Schema.String },
  },
  emits: {
    Upped: {},
    StatusOpened: { computer: Schema.String, instance: Schema.String },
  },
});
