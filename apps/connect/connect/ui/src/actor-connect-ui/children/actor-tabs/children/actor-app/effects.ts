import { Cause, Clock, Effect, Equal, Stream, SubscriptionRef } from 'effect';
import type { InstanceOf, SelfOf } from '@kestack/kabuki/types';
import { Refused } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import type { FileName } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { Downloads } from '@kestack/plugin-downloads';
import {
  AppGroup,
  askedFile,
  WantedFiles,
} from '../../../../../replica/index.ts';
import { serveAppUi } from '../../../../../rpc/for-app-ui/index.ts';
import { Address } from '../../../../../services/address/contract/index.ts';
import {
  AppCode,
  AppCodeUnreachable,
} from '../../../../../services/app-code/contract/index.ts';
import {
  AppCrashed,
  AppFrames,
} from '../../../../../services/app-frames/contract/index.ts';
import { AppStorage } from '../../../../../services/app-storage/contract/index.ts';
import { ScreenEdges } from '../../../../../services/screen-edges/contract/index.ts';
import { downloadName, isFilePath } from '../../../../shared/index.ts';
import type { AppShape } from './shape.ts';
import {
  appComputers,
  appUi,
  filesKept,
  frameElement,
  hasComputer,
  releaseSeen,
} from './shared/index.ts';

type Self = SelfOf<typeof AppShape>;

const elementNamed = (name: string) =>
  Effect.callback<HTMLElement>((resume) => {
    const now = document.getElementById(name);
    if (now !== null) return resume(Effect.succeed(now));
    const watch = new MutationObserver(() => {
      const found = document.getElementById(name);
      if (found === null) return;
      watch.disconnect();
      resume(Effect.succeed(found));
    });
    watch.observe(document.body, { childList: true, subtree: true });
    return Effect.sync(() => watch.disconnect());
  });

const channel = Effect.acquireRelease(
  Effect.sync(() => new MessageChannel()),
  ({ port1, port2 }) =>
    Effect.sync(() => {
      port1.close();
      port2.close();
    }),
);

const following = <A>(
  self: Self,
  read: (now: InstanceOf<typeof AppShape>) => A,
) =>
  Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
    Stream.map(read),
    Stream.changesWith((was, now) => Equal.equals(was, now)),
  );

const hashed = async (...parts: ReadonlyArray<string>) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(JSON.stringify(parts)),
      ),
    ),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('');

const namedFile = (self: Self, { computerId, path }: FileName) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    const account = props.account.id;
    const app = props.app.id;
    const id = yield* Effect.promise(() => hashed(app, computerId, path));
    return { account, app, id };
  });

const refused = ({ message }: { readonly message: string }) =>
  new Refused({ why: message });

const files = (self: Self, downloads: Downloads['Service']) => ({
  keepFile: ({
    computerId,
    path,
    title,
  }: FileName & { readonly title: string }) =>
    Effect.gen(function* () {
      const now = yield* self.get;
      if (!isFilePath(path))
        return yield* new Refused({ why: `Not the path of a file: ${path}` });
      if (!hasComputer(now, computerId))
        return yield* new Refused({
          why: `${now.props.app.name} doesn’t run on that Computer`,
        });
      const { account, app, id } = yield* namedFile(self, { computerId, path });
      const askedAt = yield* Clock.currentTimeMillis;
      yield* WantedFiles.effect.upsert({ account }, [
        { id, app, computerId, path, title, askedAt },
      ]);
    }).pipe(
      Effect.catchTag('ReplicaStorageError', (e) => Effect.fail(refused(e))),
    ),
  forgetFile: (file: FileName) =>
    Effect.gen(function* () {
      const { account, id } = yield* namedFile(self, file);
      const asked = yield* askedFile(account, id);
      if (asked !== undefined)
        yield* WantedFiles.effect.upsert({ account }, [
          { ...asked, forgotten: true },
        ]);
    }).pipe(Effect.mapError(refused)),
  openKeptFile: (file: FileName) =>
    Effect.gen(function* () {
      const { account, id } = yield* namedFile(self, file);
      return yield* downloads.file(downloadName(account, id));
    }).pipe(Effect.mapError(({ why }) => new Refused({ why }))),
});

const reason = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return error instanceof Error ? error.message : String(error);
};

const whatFailed = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  if (error instanceof AppCodeUnreachable) return 'NotDownloaded';
  return error instanceof AppCrashed ? 'Crashed' : 'NotShown';
};

export const showFrame = (self: Self, sha256: string) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const { props } = now;
    const { id, name } = props.app;
    const ui = appUi(now);
    if (ui === null || ui.sha256 !== sha256) return;
    const folder = AppGroup.path({ account: props.account.id, app: id });
    const code = yield* (yield* AppCode).get({ folder, name, ui });
    const into = yield* elementNamed(frameElement(id));
    const { port1, port2 } = yield* channel;
    const { untilBack } = yield* Address;
    const safeArea = (yield* ScreenEdges).covering(into);
    const immersed = yield* SubscriptionRef.make(0);
    const left = following(self, ({ props }) => props.isShown).pipe(
      Stream.filter((isShown) => !isShown),
      Stream.runHead,
    );
    yield* serveAppUi(
      {
        ...files(self, yield* Downloads),
        storage: (yield* AppStorage).storage(folder),
        computers: following(self, appComputers),
        keptFiles: following(self, filesKept),
        untilBack: Stream.unwrap(
          Effect.as(
            Effect.acquireRelease(
              SubscriptionRef.update(immersed, (open) => open + 1),
              () => SubscriptionRef.update(immersed, (open) => open - 1),
            ),
            Stream.fromEffectDrain(Effect.race(untilBack, left)),
          ),
        ),
        thing: following(self, ({ props }) => props.thing),
        showThing: (thing) => self.send({ _tag: 'ThingShown', thing }),
        release: following(self, releaseSeen),
        checkRelease: self.send({ _tag: 'CheckAsked' }),
        startUpdate: self.send({ _tag: 'UpdateAsked' }),
        stopBuild: self.send({ _tag: 'StopBuildAsked' }),
        safeArea,
      },
      port1,
    );
    const covered = yield* Stream.runHead(safeArea).pipe(
      Effect.flatMap(Effect.fromOption),
    );
    const { untilCrash } = yield* (yield* AppFrames).show(
      { id, name, code, safeArea: covered },
      into,
      port2,
    );
    yield* self.send({ _tag: 'FrameShown', sha256 });
    return yield* SubscriptionRef.changes(immersed).pipe(
      Stream.map((open) => open > 0),
      Stream.changes,
      Stream.runForEach((isOn) => self.send({ _tag: 'FullScreenSaid', isOn })),
      Effect.raceFirst(untilCrash),
    );
  }).pipe(
    Effect.catchCause((cause) =>
      self.send({
        _tag: 'FrameFailed',
        sha256,
        what: whatFailed(cause),
        why: reason(cause),
      }),
    ),
  );
