import {
  Cause,
  Effect,
  Equal,
  Option,
  Predicate,
  Schedule,
  Stream,
} from 'effect';
import { DEVICE } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import type { SelfOf } from '@kestack/kabuki/types';
import { Downloads } from '@kestack/plugin-downloads';
import { ReplicaStorage } from '@kestack/replica-toolkit';
import { AccountGroup, KnownRelease, RELEASE } from '../../../replica/index.ts';
import { serveConnectUi } from '../../../rpc/for-connect-ui/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { ConnectUiCode } from '../../../services/connect-ui-code/contract/index.ts';
import { ConnectUiPage } from '../../../services/connect-ui-page/contract/index.ts';
import { Page } from '../../../services/page/contract/index.ts';
import type { AccountAsk } from '../../shared/index.ts';
import type { ConnectScreenShape } from './shape.ts';
import {
  accountsNow,
  frameElement,
  releaseSeen,
  whichIn,
} from './shared/index.ts';

type Self = SelfOf<typeof ConnectScreenShape>;

const channel = Effect.acquireRelease(
  Effect.sync(() => new MessageChannel()),
  ({ port1, port2 }) =>
    Effect.sync(() => {
      port1.close();
      port2.close();
    }),
);

const untilSeen = <A>(look: () => A | null) =>
  Effect.callback<A>((resume) => {
    const now = look();
    if (now !== null) return resume(Effect.succeed(now));
    const watch = new MutationObserver(() => {
      const found = look();
      if (found === null) return;
      watch.disconnect();
      resume(Effect.succeed(found));
    });
    watch.observe(document.body, {
      childList: true,
      subtree: true,
      attributeFilter: ['aria-busy'],
    });
    return Effect.sync(() => watch.disconnect());
  });

const pageIn = (into: HTMLElement) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const page = document.createElement('div');
      page.className = 'absolute inset-0';
      into.append(page);
      return page;
    }),
    (page) => Effect.sync(() => page.remove()),
  );

const olderIsReady = (page: HTMLElement) =>
  untilSeen(() => page.querySelector(':scope > [aria-busy=false]'));

const accountsOf = (self: Self) =>
  Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
    Stream.map(accountsNow),
    Stream.changesWith((was, now) => Equal.equals(was, now)),
  );

const reason = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return Predicate.hasProperty(error, 'message')
    ? String(error.message)
    : String(error);
};

const readAgain = (self: Self) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    const read = yield* KnownRelease.effect.latest({
      account: props.account.id,
    });
    return read._tag === 'Pending' ? null : read.value;
  });

const checkRelease = (self: Self, shown: string) =>
  Effect.gen(function* () {
    const release = yield* readAgain(self);
    if (release !== null && whichIn(release) !== shown) yield* Effect.never;
  }).pipe(Effect.ignore);

const LIMIT = '30 seconds';

const inTime = <A, E, R>(ready: Effect.Effect<A, E, R>) =>
  Effect.timeoutOrElse(ready, {
    duration: LIMIT,
    orElse: () =>
      Effect.fail({
        _tag: 'TookTooLong' as const,
        message: 'Connect took too long to start',
      }),
  });

const partOf = ({
  done,
  total,
}: {
  readonly done: number;
  readonly total: number | null;
}) =>
  total === null || total === 0
    ? null
    : Math.min(1, Math.round((done / total) * 100) / 100);

const codeOf = (self: Self) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const connect = releaseSeen(now)?.connect ?? null;
    if (connect === null) return null;
    const folder = AccountGroup.path({ account: now.props.account.id });
    const code = yield* (yield* ConnectUiCode).get({ folder, ...connect.ui });
    return { code, serverSha256: connect.serverSha256 };
  });

export const watchDownload = (self: Self) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    const screens = `${AccountGroup.path({ account: props.account.id })}/connect-ui/`;
    yield* (yield* Downloads).list.pipe(
      Stream.map((files) =>
        files.find(
          ({ id, status }) =>
            id.startsWith(screens) && status._tag === 'Downloading',
        ),
      ),
      Stream.map((file) =>
        file?.status._tag === 'Downloading' ? partOf(file.status) : undefined,
      ),
      Stream.changes,
      Stream.dropWhile((part) => part === undefined),
      Stream.runForEach((part) =>
        self.send(
          part === undefined
            ? { _tag: 'DownloadEnded' }
            : { _tag: 'PartSeen', part },
        ),
      ),
    );
  }).pipe(Effect.ignore);

const LONG = '7 seconds';

export const tellLong = (self: Self) =>
  Effect.andThen(Effect.sleep(LONG), self.send({ _tag: 'TookLong' }));

export const askAgain = (self: Self) =>
  Effect.repeat(Effect.ignore(readAgain(self)), Schedule.spaced('3 seconds'));

export const reloadPage = (self: Self) =>
  Effect.ignore(codeOf(self)).pipe(
    Effect.andThen(Effect.flatMap(Page, ({ reload }) => reload)),
    Effect.andThen(self.send({ _tag: 'Reloaded' })),
  );

export const showPage = (self: Self, which: string) =>
  Effect.gen(function* () {
    const found = yield* codeOf(self);
    if (found === null) return;
    const { code, serverSha256 } = found;
    const { props } = yield* self.get;
    const page = yield* pageIn(
      yield* untilSeen(() =>
        document.getElementById(frameElement(props.account.id)),
      ),
    );
    const ask = (asked: AccountAsk) =>
      self.send({ _tag: 'AccountAsked', ask: asked });
    const { port1, port2 } = yield* channel;
    const served = yield* serveConnectUi(
      {
        serverSha256,
        accounts: accountsOf(self),
        addAccount: ask({ _tag: 'Add' }),
        switchAccount: (id) => ask({ _tag: 'SwitchTo', id }),
        signOut: ask({ _tag: 'SignOut' }),
        signOutAll: ask({ _tag: 'SignOutAll' }),
        checkRelease: checkRelease(self, which),
      },
      port1,
    );
    const { broken } = yield* (yield* ConnectUiPage).show(code, port2, page);
    const ended = Effect.raceFirst(broken, served.broken);
    const ready = Effect.raceFirst(served.ready, olderIsReady(page));
    yield* Effect.raceFirst(inTime(ready), ended);
    yield* self.send({ _tag: 'PageShown', which });
    return yield* ended;
  }).pipe(
    Effect.catchTag('ConnectUiBroken', ({ message }) =>
      self.send({ _tag: 'PageBroke', which, why: message }),
    ),
    Effect.catchCause((cause) =>
      self.send({ _tag: 'PageFailed', which, why: reason(cause) }),
    ),
  );

export const update = (self: Self, which: string) =>
  Effect.flatMap(Cloud, (cloud) => cloud.update).pipe(
    Effect.andThen(readAgain(self)),
    Effect.andThen(self.send({ _tag: 'Updated' })),
    Effect.catchCause((cause) =>
      self.send({ _tag: 'PageFailed', which, why: reason(cause) }),
    ),
  );

const PATIENCE = '10 seconds';

export const forgetConnect = (account: string) =>
  Effect.gen(function* () {
    const folder = AccountGroup.path({ account });
    const stays = [RELEASE, DEVICE.filesOfApps].map(
      (name) => `${folder}/${name}`,
    );
    const storage = yield* ReplicaStorage;
    const kept = yield* storage.list(folder);
    yield* Effect.forEach(
      kept.filter(
        (path) =>
          !path.slice(folder.length + 1).includes('/') && !stays.includes(path),
      ),
      storage.remove,
      { discard: true },
    );
    const downloads = yield* Downloads;
    const files = yield* Stream.runHead(downloads.list);
    yield* Effect.forEach(
      Option.getOrElse(files, () => []).filter(({ id }) =>
        id.startsWith(`${folder}/connect-ui/`),
      ),
      ({ id }) => downloads.remove(id),
      { discard: true },
    );
  }).pipe(
    Effect.timeoutOrElse({
      duration: PATIENCE,
      orElse: () =>
        Effect.fail({
          message: 'Another tab still uses it. Close Connect’s other tabs',
        }),
    }),
  );

export const reset = (self: Self) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    yield* Effect.flatMap(Cloud, (cloud) => cloud.update);
    yield* readAgain(self);
    yield* forgetConnect(props.account.id);
    yield* Effect.flatMap(Page, ({ reload }) => reload);
    yield* self.send({ _tag: 'Reloaded' });
  }).pipe(
    Effect.catchCause((cause) =>
      self.send({ _tag: 'NotReset', why: reason(cause) }),
    ),
  );
