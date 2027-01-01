import { Effect, Layer, Schema, Stream } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { Navigation, Router } from '@kestack/kabuki/routing';
import { parseShellPath, shellOpens } from '@kestack/web-platform/shell';
import {
  AccountSwitcherLive,
  CurrentAccount,
} from '@kestack/web-platform/ui/blocks/account-switcher';
import { Recorder, RecorderLive } from './recorder.ts';
import { routes } from './routes.ts';
import { AuthLive } from './auth.ts';
import { ColorLive } from './color.ts';
import { FeedbackLive } from './feedback.ts';
import { GesturesLive } from './gestures.ts';
import { HapticsLive } from './haptics.ts';
import { OverviewLive } from './overview.ts';
import {
  DEFAULTS,
  Feel,
  Settings,
  keepSettings,
  playSound,
  readSettings,
  soundMoments,
  warmSound,
} from './shared/feel/index.ts';
import { UpdatesLive } from './updates.ts';

const AUTH_WORKER_MAX_ACCOUNTS = 5;

const placeFor = (path: string) => {
  const read = routes.read(path);
  return read._tag === 'Found'
    ? read.route
    : read._tag === 'Redirect'
      ? read.to
      : null;
};

const keep = Command.make('keep', { args: Settings, run: keepSettings });

const AppLive = Actor.define('App', {
  requires: [Navigation, Recorder],
  model: { feel: Settings, recording: Schema.Boolean },
  message: {
    RecordingChanged: { recording: Schema.Boolean },
    DeepLinked: { path: Schema.String },
    FeelRead: { feel: Settings },
    FeelChosen: { feel: Settings },
  },
}).build({
  init: () => ({ model: { feel: DEFAULTS, recording: false } }),
  provides: {
    capabilities: [...CurrentAccount.capabilities, Feel],
    layer: (self) =>
      Layer.merge(
        CurrentAccount.layer,
        Layer.succeed(Feel, {
          settings: Stream.unwrap(
            Effect.map(self.changes, Stream.fromQueue),
          ).pipe(
            Stream.map(({ model }) => model.feel),
            Stream.changes,
          ),
          choose: (feel) => self.send({ _tag: 'FeelChosen', feel }),
        }),
      ),
  },
  children: {
    account: Actor.child(AccountSwitcherLive, {
      input: () => ({ maxAccounts: AUTH_WORKER_MAX_ACCOUNTS }),
    }),
  },
  workers: {
    transcribe: { run: () => Effect.flatMap(Recorder, (r) => r.run) },
    recording: {
      run: (self) =>
        Effect.flatMap(Recorder, (r) =>
          Stream.runForEach(
            r.monitor.pipe(
              Stream.map(
                ({ selected }) =>
                  selected?.state === 'recording' ||
                  selected?.state === 'paused',
              ),
              Stream.changes,
            ),
            (recording) => self.send({ _tag: 'RecordingChanged', recording }),
          ),
        ),
    },

    feel: {
      run: (self) =>
        Effect.flatMap(readSettings, (feel) =>
          self.send({ _tag: 'FeelRead', feel }),
        ),
    },
    sounds: {
      run: (self) =>
        Stream.runForEach(soundMoments, (moment) =>
          Effect.flatMap(self.get, ({ model }) =>
            model.feel.sounds
              ? Effect.ignore(Effect.tryPromise(() => playSound(moment)))
              : Effect.void,
          ),
        ),
    },
    warmSound: {
      each: ({ model }) => (model.feel.sounds ? ['on'] : []),
      run: () => warmSound,
    },
    deepLinks: {
      run: (self) =>
        Stream.runForEach(shellOpens, (raw) => {
          const path = parseShellPath(raw);
          return path === null
            ? Effect.void
            : self.send({ _tag: 'DeepLinked', path });
        }),
    },
  },
  on: {
    RecordingChanged: ({ recording }, { model }) => ({
      model: { ...model, recording },
    }),
    FeelRead: ({ feel }, { model }) => ({ model: { ...model, feel } }),
    FeelChosen: ({ feel }, { model }) => ({
      model: { ...model, feel },
      command: keep(feel),
    }),
    DeepLinked: ({ path }) => {
      const place = placeFor(path);
      return place === null ? {} : { command: Router.push(place) };
    },
  },
});

export const Pages = {
  AppLive,
  RecorderLive,
  OverviewLive,
  ColorLive,
  FeedbackLive,
  GesturesLive,
  HapticsLive,
  AuthLive,
  UpdatesLive,
};
