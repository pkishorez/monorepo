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
import type { SelfOf } from '@kestack/kabuki/types';
import { Cloud } from '../services/cloud/contract/index.ts';
import { ComputerFile, InstalledFile, StatusFile } from './shape.ts';
import type { Attempt, LauncherShape, Release } from './shape.ts';
import {
  launcherProblem,
  activeSignIn,
  launcherStatus,
  causeMessage,
} from './shared/index.ts';

type Self = SelfOf<typeof LauncherShape>;

const UPDATE = 'Run npx @kestack/connect@latest on this computer to update it.';

const wait = ({ after }: Attempt) => Effect.sleep(Duration.millis(after));

const warnAnd = <B, R2>(instead: Effect.Effect<B, never, R2>) =>
  Effect.catchCause((cause) =>
    Effect.andThen(Effect.logWarning(causeMessage(cause)), instead),
  );

const fileOf = ({ version, url, sha256 }: Release) =>
  Effect.flatMap(Downloads, (downloads) =>
    downloads.get({ name: `connect-server-${version}`, url, sha256 }),
  );

export const recover = (self: Self) =>
  Effect.flatMap(self.get, ({ model }) =>
    Effect.gen(function* () {
      const folder = yield* Folder;
      const computer = folder.json(ComputerFile.name, ComputerFile);
      const kept = (yield* computer.get).id;
      const computerId = kept ?? randomUUID();
      if (kept === null) yield* computer.set({ id: computerId });
      const downloaded = yield* Effect.gen(function* () {
        const { release } = yield* folder.json(
          InstalledFile.name,
          InstalledFile,
        ).get;
        return release && { ...release, file: yield* fileOf(release) };
      }).pipe(warnAnd(Effect.succeed(null)));
      const signIn = yield* Effect.flatMap(
        DeviceSignIn,
        ({ current }) => current,
      ).pipe(
        Effect.map((kept) => kept && { id: kept.id, email: kept.user.email }),
        warnAnd(Effect.succeed(null)),
      );
      yield* self.send({ _tag: 'Recovered', computerId, downloaded, signIn });
    }).pipe(
      Effect.tapCause((cause) => Effect.logWarning(causeMessage(cause))),
      Effect.retry({
        schedule: Schedule.spaced(Duration.millis(model.pace.again)),
      }),
      Effect.orDie,
    ),
  );

export const save = (self: Self) =>
  Effect.gen(function* () {
    const connect = launcherStatus(yield* self.get);
    yield* (yield* Folder).json(StatusFile.name, StatusFile).set({ connect });
  }).pipe(warnAnd(Effect.void));

export const look = (self: Self) =>
  Effect.gen(function* () {
    const launcher = yield* self.get;
    yield* wait(launcher.model.look);
    const known = activeSignIn(launcher)?.id;
    yield* (yield* DeviceSignIn).changes.pipe(
      Stream.filter((kept) => kept?.id !== known),
      Stream.take(1),
      Stream.runForEach(() => self.send({ _tag: 'SignInChanged' })),
    );
  }).pipe(warnAnd(self.send({ _tag: 'LookFailed' })));

export const checkIn = (self: Self) =>
  Effect.gen(function* () {
    const launcher = yield* self.get;
    const { model } = launcher;
    const problem = launcherProblem(launcher);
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
    if (answer._tag === 'Stop')
      return yield* self.send({ _tag: 'StopAsked', why: answer.why });
    const { launcher: builtWith, connect } = answer;
    const compatibility = checkCompatibility({ builtWith, provider: VERSION });
    if (compatibility === 'compatible')
      return yield* self.send({
        _tag: 'VersionExpected',
        release: connect,
        told: problem,
      });
    const said = compatibilityMessage(`Connect ${connect.version}`, {
      name: 'Launcher',
      description: '',
      version: VERSION,
      builtWith,
      compatibility,
    });
    yield* self.send({
      _tag: 'LauncherOutdated',
      version: connect.version,
      why: compatibility === 'provider-too-old' ? `${said}. ${UPDATE}` : said,
      told: problem,
    });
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
          told: launcherProblem({ model, state: cloudCannotHear }),
        });
      }),
    ),
    warnAnd(self.send({ _tag: 'CloudNotReached' })),
  );

export const download = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    if (model.wanted === null) return;
    yield* wait(model.download);
    const file = yield* fileOf(model.wanted);
    yield* Effect.flatMap(Downloads, (downloads) =>
      Effect.asVoid(downloads.cleanUp({ unusedFor: '30 days' })),
    ).pipe(warnAnd(Effect.void));
    yield* (yield* Folder)
      .json(InstalledFile.name, InstalledFile)
      .set({ release: model.wanted });
    yield* self.send({
      _tag: 'Downloaded',
      downloaded: { ...model.wanted, file },
    });
  }).pipe(
    Effect.catchCause((cause) =>
      self.send({ _tag: 'DownloadFailed', why: causeMessage(cause) }),
    ),
  );

export const signOut = (self: Self) =>
  Effect.gen(function* () {
    yield* wait((yield* self.get).model.signOut);
    yield* (yield* Accounts).signOutAll;
    yield* self.send({ _tag: 'SignedOutHere' });
  }).pipe(warnAnd(self.send({ _tag: 'SignOutFailed' })));
