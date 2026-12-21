import { Effect, Layer, Stream } from 'effect';
import {
  ConnectUiForAppUi,
  Refused,
  VERSION,
} from '@kestack/connect-contracts/connect-ui/for-app-ui';
import type { AppServer } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { server } from '@kestack/rpc-toolkit/rpc/message-port';
import { about } from '../../about.ts';
import { ComputerApps } from '../../replica/index.ts';
import type { AppsSeen } from '../../replica/index.ts';
import { Haptics } from '../../services/haptics/contract/index.ts';

const serverFor = (
  { id, version, address }: Shown,
  seen: AppsSeen,
): AppServer | null => {
  const app = seen.apps.find((one) => one.id === id && one.version === version);
  if (app === undefined) return null;
  const { status } = app;
  return status._tag === 'Running' || status._tag === 'Updating'
    ? { url: `${address}/apps/${id}`, key: status.key }
    : null;
};

export const handlersForAppUi = (shown: Shown) =>
  ConnectUiForAppUi.toLayer({
    About: () => Effect.succeed({ ...about, version: VERSION }),
    AppServer: () =>
      ComputerApps.effect
        .stream({ address: shown.address, key: shown.key })
        .pipe(
          Stream.map((read) => {
            const seen = read._tag === 'Pending' ? null : read.value;
            return seen === null ? null : serverFor(shown, seen);
          }),
          Stream.filter((server): server is AppServer => server !== null),
          Stream.changesWith(
            (was, now) => was.url === now.url && was.key === now.key,
          ),
        ),
    PlayHaptic: ({ pattern }) =>
      Effect.flatMap(Haptics, (haptics) => haptics.play(pattern)).pipe(
        Effect.catchTag('HapticsUnavailable', ({ message }) =>
          Effect.fail(new Refused({ why: message })),
        ),
      ),
  });

export const serveAppUi = (shown: Shown, port: MessagePort) =>
  Layer.build(
    server(ConnectUiForAppUi, port).pipe(
      Layer.provide(handlersForAppUi(shown)),
    ),
  );

export interface Shown {
  readonly id: string;
  readonly version: string;
  readonly address: string;
  readonly key: string;
}
