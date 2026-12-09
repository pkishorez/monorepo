import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import {
  Location,
  Position,
  type LocationSupport,
} from '@kestack/capability-location';
import { about } from './metadata/index.ts';
import { SupportShown } from './records/index.ts';

/*
 * Location: whether the person allowed it, a button to ask, then where the
 * device is, once or followed as it moves. The trail keeps the last few
 * positions a watch reported.
 */

const TRAIL = 12;

const shown = (support: LocationSupport): SupportShown => {
  switch (support._tag) {
    case 'Ready':
      return { level: 'ready', variant: support._tag, detail: 'Allowed' };
    case 'NeedsPermission':
      return {
        level: 'permission',
        variant: support._tag,
        detail: 'Not asked yet',
      };
    case 'Denied':
      return {
        level: 'unavailable',
        variant: support._tag,
        detail: 'Turned off in settings',
      };
    case 'Unavailable':
      return {
        level: 'unavailable',
        variant: support._tag,
        detail: support.reason,
      };
  }
};

const read = Effect.flatMap(Location, (location) => location.support);

const failed = (error: {
  readonly reason: string;
  readonly message: string;
}) => ({
  _tag: 'Failed' as const,
  reason: `${error.reason}: ${error.message}`,
});

const allow = Command.make('allow', {
  run: () =>
    Effect.gen(function* () {
      const support = yield* read;
      const after =
        support._tag === 'NeedsPermission' ? yield* support.request : support;
      return { _tag: 'Read' as const, support: shown(after) };
    }),
});

const locate = Command.make('locate', {
  args: Schema.Struct({ precise: Schema.Boolean }),
  run: ({ precise }) =>
    Effect.gen(function* () {
      const support = yield* read;
      if (support._tag !== 'Ready')
        return { _tag: 'Read' as const, support: shown(support) };
      const position = yield* support.current({ precise });
      return { _tag: 'Located' as const, position };
    }).pipe(Effect.catch((error) => Effect.succeed(failed(error)))),
});

export const LocationPage = Page.define({
  path: '/location',
  requires: [Location],
  metadata: about(
    '/location',
    'Location',
    'Where the device is, with the person’s permission: once, or followed as it moves.',
  ),
  model: {
    support: Schema.NullOr(SupportShown),
    precise: Schema.Boolean,
    locating: Schema.Boolean,
    watching: Schema.Boolean,
    position: Schema.NullOr(Position),
    trail: Schema.Array(Position),
    failure: Schema.NullOr(Schema.String),
  },
  message: {
    Read: { support: SupportShown },
    AllowPressed: Schema.Struct({}).annotate({
      description:
        'Ask the person for permission to read the device’s location',
    }),
    PrecisionPicked: Schema.Struct({ precise: Schema.Boolean }).annotate({
      description:
        'Use GPS for a closer position, or Wi-Fi and cell towers for a quicker one',
    }),
    LocatePressed: Schema.Struct({}).annotate({
      description: 'Read where the device is now, once',
    }),
    WatchToggled: Schema.Struct({}).annotate({
      description: 'Start or stop following the device as it moves',
    }),
    Located: { position: Position },
    Followed: { position: Position },
    Failed: { reason: Schema.String },
  },
});

export const LocationLive = LocationPage.build({
  init: () => ({
    model: {
      support: null,
      precise: false,
      locating: false,
      watching: false,
      position: null,
      trail: [],
      failure: null,
    },
  }),
  workers: {
    read: {
      run: (self) =>
        Effect.flatMap(read, (support) =>
          self.send({ _tag: 'Read', support: shown(support) }),
        ),
    },
    watch: {
      while: ({ model }) => model.watching,
      run: (self) =>
        Effect.gen(function* () {
          const support = yield* read;
          if (support._tag !== 'Ready')
            return yield* self.send({ _tag: 'Read', support: shown(support) });
          const { model } = yield* self.get;
          yield* Stream.runForEach(
            support.watch({ precise: model.precise }),
            (position) => self.send({ _tag: 'Followed', position }),
          );
        }).pipe(Effect.catch((error) => self.send(failed(error)))),
    },
  },
  on: {
    Read: ({ support }) => ({
      model: { support, locating: false, watching: false },
    }),
    AllowPressed: () => ({ command: allow() }),
    PrecisionPicked: ({ precise }) => ({ model: { precise } }),
    LocatePressed: (_, { model }) => ({
      model: { locating: true, failure: null },
      command: locate({ precise: model.precise }),
    }),
    WatchToggled: (_, { model }) => ({
      model: { watching: !model.watching, failure: null, trail: [] },
    }),
    Located: ({ position }) => ({
      model: { position, locating: false },
    }),
    Followed: ({ position }, { model }) => ({
      model: { position, trail: [position, ...model.trail].slice(0, TRAIL) },
    }),
    Failed: ({ reason }) => ({
      model: { failure: reason, locating: false, watching: false },
    }),
  },
});
