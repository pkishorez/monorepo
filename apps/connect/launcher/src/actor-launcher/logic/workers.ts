import { randomUUID } from 'node:crypto';
import { Duration, Effect, Schedule, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { DeviceSignIn } from '@kestack/auth-toolkit/client/device';
import { Downloads, Folder } from '@kestack/cli-platform';
import {
  checkCompatibility,
  compatibilityMessage,
} from '@kestack/connect-contracts/compatibility';
import { VERSION } from '@kestack/connect-contracts/launcher/for-connect-server';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { Cloud } from '../../services/cloud/contract/index.ts';
import type { CheckInAnswer } from '../../services/cloud/contract/index.ts';
import {
  ComputerFile,
  InstalledFile,
  problemOf,
  signInOf,
  StatusFile,
  statusOf,
  whyOf,
} from './shared/index.ts';
import type { Attempt, LauncherShape, Release } from './shared/index.ts';

type Self = SelfOf<typeof LauncherShape>;

const UPDATE = 'Run npx @kestack/connect@latest on this computer to update it.';
const UNUSED_FOR = '30 days';

const wait = ({ after }: Attempt) => Effect.sleep(Duration.millis(after));

const warnAnd = <B, R2>(instead: Effect.Effect<B, never, R2>) =>
  Effect.catchCause((cause) =>
    Effect.andThen(Effect.logWarning(whyOf(cause)), instead),
  );

const fileOf = ({ version, url, sha256 }: Release) =>
  Effect.flatMap(Downloads, (downloads) =>
    downloads.get({ name: `connect-server-${version}`, url, sha256 }),
  );

const look = (self: Self) =>
  Effect.gen(function* () {
    const launcher = yield* self.get;
    yield* wait(launcher.model.look);
    const known = signInOf(launcher)?.id;
    yield* (yield* DeviceSignIn).changes.pipe(
      Stream.filter((kept) => kept?.id !== known),
      Stream.take(1),
      Stream.runForEach(() => self.send({ _tag: 'SignInChanged' })),
    );
  }).pipe(warnAnd(self.send({ _tag: 'LookFailed' })));

const answerFor = (answer: CheckInAnswer, told: string | null) => {
  if (answer._tag === 'Stop')
    return { _tag: 'StopAsked', why: answer.why } as const;
  const { launcher, connect } = answer;
  const compatibility = checkCompatibility({
    builtWith: launcher,
    provider: VERSION,
  });
  if (compatibility === 'compatible')
    return { _tag: 'VersionExpected', release: connect, told } as const;
  const said = compatibilityMessage(`Connect ${connect.version}`, {
    name: 'Launcher',
    description: '',
    version: VERSION,
    builtWith: launcher,
    compatibility,
  });
  return {
    _tag: 'LauncherOutdated',
    version: connect.version,
    why: compatibility === 'provider-too-old' ? `${said}. ${UPDATE}` : said,
    told,
  } as const;
};

const checkIn = (self: Self) =>
  Effect.gen(function* () {
    const launcher = yield* self.get;
    const { model } = launcher;
    const problem = problemOf(launcher);
    yield* problem === model.told
      ? wait(model.checkIn)
      : Effect.sleep(
          Duration.millis(Math.min(model.checkIn.after, model.pace.again)),
        );
    const cloud = yield* Cloud;
    yield* cloud.check;
    const answer = yield* cloud.checkIn({
      computerId: model.computerId ?? '',
      launcherVersion: model.version,
      problem,
    });
    yield* self.send(answerFor(answer, problem));
  }).pipe(
    Effect.catchTag('LauncherTooOld', ({ message }) =>
      Effect.flatMap(self.get, ({ model, state }) => {
        if (state._tag !== 'SignedIn' && state._tag !== 'Outdated')
          return Effect.void;
        const why = `${message}. ${UPDATE}`;
        const cloudCannotHear = {
          _tag: 'Outdated',
          signIn: state.signIn,
          why,
          version: null,
        } as const;
        return self.send({
          _tag: 'LauncherOutdated',
          version: null,
          why,
          told: problemOf({ model, state: cloudCannotHear }),
        });
      }),
    ),
    warnAnd(self.send({ _tag: 'CloudNotReached' })),
  );

const save = (self: Self) =>
  Effect.gen(function* () {
    const connect = statusOf(yield* self.get);
    yield* (yield* Folder).json(StatusFile.name, StatusFile).set({ connect });
  }).pipe(warnAnd(Effect.void));

const cleanUp = Effect.flatMap(Downloads, (downloads) =>
  Effect.asVoid(downloads.cleanUp({ unusedFor: UNUSED_FOR })),
).pipe(warnAnd(Effect.void));

const download = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    if (model.wanted === null) return;
    yield* wait(model.download);
    const file = yield* fileOf(model.wanted);
    yield* cleanUp;
    yield* (yield* Folder)
      .json(InstalledFile.name, InstalledFile)
      .set({ release: model.wanted });
    yield* self.send({
      _tag: 'Downloaded',
      downloaded: { ...model.wanted, file },
    });
  }).pipe(
    Effect.catchCause((cause) =>
      self.send({ _tag: 'DownloadFailed', why: whyOf(cause) }),
    ),
  );

export const workers: WorkersOf<typeof LauncherShape> = {
  save: {
    each: (launcher) => [JSON.stringify(statusOf(launcher))],
    run: save,
  },
  look: {
    each: ({ model, state }) =>
      state._tag === 'Recovering' || state._tag === 'SigningOut'
        ? []
        : [`${model.look.number}`],
    run: look,
  },
  checkIn: {
    each: (launcher) =>
      signInOf(launcher) === null
        ? []
        : [`${launcher.model.checkIn.number}:${problemOf(launcher)}`],
    run: checkIn,
  },
  download: {
    each: ({ model }) =>
      model.wanted === null || model.wanted.sha256 === model.downloaded?.sha256
        ? []
        : [`${model.wanted.sha256}#${model.download.number}`],
    run: download,
  },
};

const installed = Effect.gen(function* () {
  const { release } = yield* (yield* Folder).json(
    InstalledFile.name,
    InstalledFile,
  ).get;
  return release && { ...release, file: yield* fileOf(release) };
}).pipe(warnAnd(Effect.succeed(null)));

const keptSignIn = Effect.flatMap(DeviceSignIn, ({ current }) => current).pipe(
  Effect.map((kept) => kept && { id: kept.id, email: kept.user.email }),
  warnAnd(Effect.succeed(null)),
);

const computerId = Effect.gen(function* () {
  const file = (yield* Folder).json(ComputerFile.name, ComputerFile);
  const kept = (yield* file.get).id;
  if (kept !== null) return kept;
  const id = randomUUID();
  yield* file.set({ id });
  return id;
});

const recover = (self: Self) =>
  Effect.gen(function* () {
    yield* self.send({
      _tag: 'Recovered',
      computerId: yield* computerId,
      downloaded: yield* installed,
      signIn: yield* keptSignIn,
    });
  });

export const recoveringWorkers: WorkersOf<typeof LauncherShape, 'Recovering'> =
  {
    recover: {
      run: (self) =>
        Effect.flatMap(self.get, ({ model }) =>
          recover(self).pipe(
            Effect.tapCause((cause) => Effect.logWarning(whyOf(cause))),
            Effect.retry({
              schedule: Schedule.spaced(Duration.millis(model.pace.again)),
            }),
            Effect.orDie,
          ),
        ),
    },
  };

export const signingOutWorkers: WorkersOf<typeof LauncherShape, 'SigningOut'> =
  {
    signOut: {
      each: ({ model }) => [`${model.signOut.number}`],
      run: (self) =>
        Effect.gen(function* () {
          yield* wait((yield* self.get).model.signOut);
          yield* (yield* Accounts).signOutAll;
          yield* self.send({ _tag: 'SignedOutHere' });
        }).pipe(warnAnd(self.send({ _tag: 'SignOutFailed' }))),
    },
  };
