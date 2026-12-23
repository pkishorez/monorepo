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
import { Cloud } from '../../services/cloud/contract/index.ts';
import { ComputerFile, ConnectFile, StatusFile } from './shape.ts';
import type { Attempt, LauncherShape, Release, SignIn } from './shape.ts';
import {
  causeMessage,
  launcherProblem,
  launcherStatus,
  userFolder,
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

const signInHere = Effect.flatMap(DeviceSignIn, ({ current }) => current).pipe(
  Effect.map(
    (kept) =>
      kept && { id: kept.id, userId: kept.user.id, email: kept.user.email },
  ),
  warnAnd(Effect.succeed(null)),
);

const keptFor = (signIn: SignIn) =>
  Effect.gen(function* () {
    const folder = yield* Folder;
    const at = userFolder(signIn);
    const computer = folder.json(`${at}/${ComputerFile.name}`, ComputerFile);
    const kept = (yield* computer.get).id;
    const computerId = kept ?? crypto.randomUUID();
    if (kept === null) yield* computer.set({ id: computerId });
    const { asked, release } = yield* folder.json(
      `${at}/${ConnectFile.name}`,
      ConnectFile,
    ).get;
    const downloaded =
      release &&
      (yield* fileOf(release).pipe(
        Effect.map((file) => ({ ...release, file })),
        warnAnd(Effect.succeed(null)),
      ));
    return { computerId, asked, downloaded };
  });

export const recover = (self: Self) =>
  Effect.flatMap(self.get, ({ model }) =>
    Effect.gen(function* () {
      const signIn = yield* signInHere;
      yield* self.send({
        _tag: 'Recovered',
        signIn,
        ...(signIn === null
          ? { computerId: null, asked: 'Run', downloaded: null }
          : yield* keptFor(signIn)),
      });
    }).pipe(
      Effect.tapCause((cause) => Effect.logWarning(causeMessage(cause))),
      Effect.retry({
        schedule: Schedule.spaced(Duration.millis(model.pace.again)),
      }),
      Effect.orDie,
    ),
  );

export const keep = (self: SelfOf<typeof LauncherShape, 'SignedIn'>) =>
  Effect.gen(function* () {
    const { model, state } = yield* self.get;
    const { asked, downloaded } = model;
    yield* (yield* Folder)
      .json(`${userFolder(state.signIn)}/${ConnectFile.name}`, ConnectFile)
      .set({
        asked,
        ...(downloaded && {
          release: {
            version: downloaded.version,
            url: downloaded.url,
            sha256: downloaded.sha256,
          },
        }),
      });
  }).pipe(warnAnd(Effect.void));

export const save = (self: Self) =>
  Effect.gen(function* () {
    const connect = launcherStatus(yield* self.get);
    yield* (yield* Folder).json(StatusFile.name, StatusFile).set({ connect });
  }).pipe(warnAnd(Effect.void));

export const look = (self: Self) =>
  Effect.gen(function* () {
    const launcher = yield* self.get;
    yield* wait(launcher.model.look);
    const known =
      launcher.state._tag === 'SignedIn' ? launcher.state.signIn.id : undefined;
    yield* (yield* DeviceSignIn).changes.pipe(
      Stream.filter((kept) => kept?.id !== known),
      Stream.take(1),
      Stream.runForEach(() => self.send({ _tag: 'SignInChanged' })),
    );
  }).pipe(warnAnd(self.send({ _tag: 'LookFailed' })));

export const tellProblem = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    yield* Effect.sleep(Duration.millis(model.pace.again));
    yield* self.send({ _tag: 'CheckAsked' });
  });

export const checkIn = (self: Self) =>
  Effect.gen(function* () {
    yield* wait((yield* self.get).model.checkIn);
    const launcher = yield* self.get;
    const { model } = launcher;
    const problem = launcherProblem(launcher);
    const cloud = yield* Cloud;
    yield* cloud.check;
    const answer = yield* cloud.checkIn({
      computerId: model.computerId ?? '',
      name: model.name,
      launcherVersion: model.version,
      problem,
    });
    if (answer._tag === 'Stop')
      return yield* self.send({ _tag: 'StopAsked', told: problem });
    if (answer._tag === 'SignOut')
      return yield* self.send({ _tag: 'SignOutAsked', why: answer.why });
    const { launcher: builtWith, connect } = answer;
    const compatibility = checkCompatibility({ builtWith, provider: VERSION });
    if (compatibility === 'compatible')
      return yield* self.send({
        _tag: 'RunAsked',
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
      outdated: {
        version: connect.version,
        why: compatibility === 'provider-too-old' ? `${said}. ${UPDATE}` : said,
      },
      told: problem,
    });
  }).pipe(
    Effect.catchTag('LauncherTooOld', ({ message }) =>
      Effect.flatMap(self.get, ({ model, state }) => {
        const outdated = { version: null, why: `${message}. ${UPDATE}` };
        return self.send({
          _tag: 'LauncherOutdated',
          outdated,
          told: launcherProblem({ model: { ...model, outdated }, state }),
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
