import { Effect, Schedule, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { AppGroup, KnownApps, KnownNews } from '../../../replica/index.ts';
import { Address } from '../../../services/address/contract/index.ts';
import { AppCode } from '../../../services/app-code/contract/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { CloudUi } from '../../../services/cloud-ui/contract/index.ts';
import { ConnectServer } from '../../../services/connect-server/contract/index.ts';
import { reachable } from '../../shared/index.ts';
import type { TabsShape } from './shape.ts';
import {
  appAt,
  CONNECT,
  placeAt,
  placeInstead,
  trailTo,
} from './shared/index.ts';

type Self = SelfOf<typeof TabsShape>;

const TRY_AGAIN = Schedule.min([
  Schedule.exponential('5 seconds'),
  Schedule.spaced('10 minutes'),
]);

const BRINGS_BACK_FOR = '10 seconds';

export const leaveJustClosed = (self: Self) =>
  Effect.andThen(
    Effect.sleep(BRINGS_BACK_FOR),
    self.send({ _tag: 'JustClosedLeft' }),
  );

export const sayReady = () => Effect.flatMap(CloudUi, ({ ready }) => ready);

export const forget = (self: Self, app: string) =>
  self.send({ _tag: 'AppGone', app });

export const showAddress = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    yield* (yield* Address).show(trailTo(model.at));
  });

export const followAddress = (self: Self) =>
  Effect.flatMap(Address, ({ moves }) =>
    Stream.runForEach(moves, (address) =>
      self.send({ _tag: 'Went', to: placeAt(address) }),
    ),
  );

export const goInstead = (self: Self) =>
  Effect.gen(function* () {
    const to = placeInstead(yield* self.get);
    if (to !== null) yield* self.send({ _tag: 'Went', to });
  });

export const keepCode = (self: Self, which: string) =>
  Effect.gen(function* () {
    const now = yield* self.get;
    const app = appAt(now, which);
    if (app === undefined) return;
    const account = now.props.account.id;
    const folder = AppGroup.path({ account, app: app.id });
    yield* (yield* AppCode).get({ ...app, folder });
  }).pipe(Effect.retry(TRY_AGAIN), Effect.ignoreCause({ log: true }));

export const update = (self: Self, which: string) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    const known = { account: props.account.id };
    const connectServer = yield* ConnectServer;
    const cloud = yield* Cloud;
    yield* which === CONNECT ? cloud.release.update : cloud.apps.update(which);
    yield* Effect.forEach(
      reachable(yield* self.get),
      ({ address, key }) =>
        Effect.ignore(connectServer.cloud.check({ address, key })),
      { concurrency: 'unbounded', discard: true },
    );
    yield* Effect.all(
      [KnownNews.effect.latest(known), KnownApps.effect.latest(known)],
      { concurrency: 'unbounded', discard: true },
    );
    if (which === CONNECT)
      yield* Effect.ignore((yield* CloudUi).release.check, { log: true });
    yield* self.send({ _tag: 'Updated', which });
  }).pipe(
    Effect.catch(({ message }) =>
      self.send({ _tag: 'NotUpdated', which, why: message }),
    ),
    Effect.catchDefect((defect) =>
      self.send({ _tag: 'NotUpdated', which, why: String(defect) }),
    ),
  );
