import { Cause, Effect, Equal, Option, Schedule, Stream } from 'effect';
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
import type { ConnectUiShape } from './shape.ts';
import {
  accountsNow,
  frameElement,
  releaseSeen,
  whichIn,
} from './shared/index.ts';

type Self = SelfOf<typeof ConnectUiShape>;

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

const ready = (page: HTMLElement) =>
  untilSeen(() => page.querySelector(':scope > :not([aria-busy=true])'));

const accountsOf = (self: Self) =>
  Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
    Stream.map(accountsNow),
    Stream.changesWith((was, now) => Equal.equals(was, now)),
  );

const reason = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return error instanceof Error ? error.message : String(error);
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

const codeOf = (self: Self) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const connect = releaseSeen(now)?.connect ?? null;
    if (connect === null) return null;
    const folder = AccountGroup.path({ account: now.props.account.id });
    const code = yield* (yield* ConnectUiCode).get({ folder, ...connect.ui });
    return { code, serverSha256: connect.serverSha256 };
  });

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
    yield* Effect.raceFirst(ready(page), ended);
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
