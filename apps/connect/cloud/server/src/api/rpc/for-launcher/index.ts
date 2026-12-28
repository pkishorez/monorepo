import { Effect, Layer } from 'effect';
import type { GuardService } from '@kestack/auth-toolkit/server';
import { serve } from '@kestack/auth-toolkit/server/rpc/http';
import {
  CloudServerForLauncherAnswers,
  PATH,
  Refused,
  PROVIDED,
} from '@kestack/connect-contracts/cloud-server/for-launcher';
import { Computers } from '../../../services/computers/contract/index.ts';
import { Releases } from '../../../services/releases/contract/index.ts';
import { about, signedInComputer } from '../shared/index.ts';

const handlers = CloudServerForLauncherAnswers.toLayer({
  About: () => Effect.succeed({ ...about, ...PROVIDED }),
  'Computer.CheckIn': (said) =>
    Effect.gen(function* () {
      const by = yield* signedInComputer;
      if (by === null)
        return yield* new Refused({
          why: 'Only a computer that signed in may check in',
        });
      const state = yield* (yield* Computers).launcherCheckedIn(by, said);
      switch (state) {
        case 'Running': {
          const releases = yield* Releases;
          const { connect } = yield* releases.join(by.userId);
          return {
            _tag: 'Run',
            launcherRevision: connect.launcher,
            connect: releases.download(connect.server),
          };
        }
        case 'Stopped':
          return { _tag: 'Stop' };
        case 'Removed':
          return {
            _tag: 'SignOut',
            why: 'This computer was removed from Connect.',
          };
      }
    }),
});

export const handlersForLauncher = (
  guard: GuardService,
  services: Layer.Layer<Computers | Releases>,
) => ({
  path: PATH,
  answer: serve(
    guard,
    CloudServerForLauncherAnswers,
    Layer.provide(handlers, services),
  ),
});
