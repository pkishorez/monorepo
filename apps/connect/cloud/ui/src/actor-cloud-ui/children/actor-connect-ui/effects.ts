import { Cause, Effect, Equal, Schedule, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { AccountGroup, KnownRelease } from '../../../replica/index.ts';
import { serveConnectUi } from '../../../rpc/for-connect-ui/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { ConnectUiCode } from '../../../services/connect-ui-code/contract/index.ts';
import { ConnectUiPage } from '../../../services/connect-ui-page/contract/index.ts';
import { Page } from '../../../services/page/contract/index.ts';
import type { ConnectUiShape } from './shape.ts';
import { accountsNow, releaseSeen } from './shared/index.ts';

type Self = SelfOf<typeof ConnectUiShape>;

const channel = Effect.acquireRelease(
  Effect.sync(() => new MessageChannel()),
  ({ port1, port2 }) =>
    Effect.sync(() => {
      port1.close();
      port2.close();
    }),
);

const accountsOf = (self: Self) =>
  Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
    Stream.map(accountsNow),
    Stream.changesWith((was, now) => Equal.equals(was, now)),
  );

const reason = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return error instanceof Error ? error.message : String(error);
};

const refresh = (self: Self) =>
  Effect.flatMap(self.get, ({ props }) =>
    KnownRelease.effect.refresh({ account: props.account.id }),
  );

export const askAgain = (self: Self) =>
  Effect.repeat(Effect.ignore(refresh(self)), Schedule.spaced('3 seconds'));

export const reloadPage = (self: Self) =>
  Effect.flatMap(Page, ({ reload }) => reload).pipe(
    Effect.andThen(self.send({ _tag: 'Reloaded' })),
  );

export const showPage = (self: Self, which: string) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const release = releaseSeen(now);
    if (release === null || release.connect === null) return;
    const account = now.props.account.id;
    const code = yield* (yield* ConnectUiCode).get({
      folder: AccountGroup.path({ account }),
      ...release.connect.ui,
    });
    const { port1, port2 } = yield* channel;
    yield* serveConnectUi(
      {
        connectServer: release.connect.server,
        accounts: accountsOf(self),
        changeAccounts: (ask) => self.send({ _tag: 'AccountAsked', ask }),
        checkRelease: Effect.ignore(refresh(self)),
      },
      port1,
    );
    const { broken } = yield* (yield* ConnectUiPage).show(code, port2);
    yield* self.send({ _tag: 'PageShown', which });
    return yield* broken;
  }).pipe(
    Effect.catchCause((cause) =>
      self.send({ _tag: 'PageFailed', which, why: reason(cause) }),
    ),
  );

export const update = (self: Self, which: string) =>
  Effect.flatMap(Cloud, (cloud) => cloud.update).pipe(
    Effect.andThen(refresh(self)),
    Effect.andThen(self.send({ _tag: 'Updated' })),
    Effect.catchCause((cause) =>
      self.send({ _tag: 'PageFailed', which, why: reason(cause) }),
    ),
  );
