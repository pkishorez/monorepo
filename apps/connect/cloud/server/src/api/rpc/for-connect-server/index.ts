import { Effect, Layer } from 'effect';
import type { GuardService } from '@kestack/auth-toolkit/server';
import { serve } from '@kestack/auth-toolkit/server/rpc/http';
import {
  CloudServerForConnectServerAnswers,
  PATH,
  Refused,
  PROVIDED,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';
import type {
  ComputerSeen,
  WantedApp,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';
import { Computers } from '../../../services/computers/contract/index.ts';
import type { Computer } from '../../../services/computers/contract/index.ts';
import { Releases } from '../../../services/releases/contract/index.ts';
import { about, signedInComputer } from '../shared/index.ts';

const seen = ({
  computerId,
  name,
  state,
  connect,
  apps,
}: Computer): ComputerSeen => ({
  computerId,
  name,
  apps: apps.flatMap((app) => (app.state === 'Running' ? [app.id] : [])),
  status:
    state === 'Running' && connect?.status._tag === 'Online'
      ? connect.status
      : { _tag: 'Away' },
});

const handlers = CloudServerForConnectServerAnswers.toLayer({
  About: () => Effect.succeed({ ...about, ...PROVIDED }),
  'Computer.CheckIn': (said) =>
    Effect.gen(function* () {
      const by = yield* signedInComputer;
      if (by === null)
        return yield* new Refused({
          why: 'Only a computer that signed in may check in',
        });
      const computers = yield* Computers;
      const { state, apps } = yield* computers.connectCheckedIn(by, said);
      if (state !== 'Running') return { _tag: 'Stop' } as const;
      const releases = yield* Releases;
      const release = yield* releases.join(by.userId);
      if (said.serverSha256 !== release.connect.server)
        return { _tag: 'Update' } as const;
      const files = yield* releases.appsOf(
        by.userId,
        apps.flatMap(({ id, local }) => (local === null ? [id] : [])),
      );
      return {
        _tag: 'Run',
        computers: (yield* computers.list(by.userId)).map(seen),
        apps: apps.flatMap(({ id, state, local }): ReadonlyArray<WantedApp> => {
          if (local !== null)
            return [
              { id, state, from: { _tag: 'Folder', folder: local.folder } },
            ];
          const file = files.find((app) => app.id === id);
          return file === undefined
            ? []
            : [
                {
                  id,
                  state,
                  from: {
                    _tag: 'Release',
                    server: releases.download(file.server),
                  },
                },
              ];
        }),
      } as const;
    }).pipe(
      Effect.catchTag('ComputerUnknown', ({ message }) =>
        Effect.fail(new Refused({ why: message })),
      ),
    ),
});

export const handlersForConnectServer = (
  guard: GuardService,
  services: Layer.Layer<Computers | Releases>,
) => ({
  path: PATH,
  answer: serve(
    guard,
    CloudServerForConnectServerAnswers,
    Layer.provide(handlers, services),
  ),
});
