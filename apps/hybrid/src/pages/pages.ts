import { Effect, Schema, Stream } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation, Router } from '@kestack/kabuki/routing';
import { parseShellPath, shellOpens } from '@kestack/web-platform/shell';
import {
  AccountSwitcherLive,
  CurrentAccount,
} from '@kestack/web-platform/ui/blocks/account-switcher';
import { routes } from './routes.ts';
import { AuthLive } from './auth.ts';
import { HapticsLive } from './haptics.ts';
import { OverviewLive } from './overview.ts';
import { UpdatesLive } from './updates.ts';

const AUTH_WORKER_MAX_ACCOUNTS = 5;

const placeFor = (path: string) => {
  const read = routes.read(path);
  return read._tag === 'Found'
    ? read.route
    : read._tag === 'Redirect'
      ? read.to
      : null;
};

const AppLive = Actor.define('App', {
  requires: [Navigation],
  message: {
    DeepLinked: { path: Schema.String },
  },
}).build({
  provides: {
    capabilities: CurrentAccount.capabilities,
    layer: () => CurrentAccount.layer,
  },
  children: {
    account: Actor.child(AccountSwitcherLive, {
      input: () => ({ maxAccounts: AUTH_WORKER_MAX_ACCOUNTS }),
    }),
  },
  workers: {
    deepLinks: {
      run: (self) =>
        Stream.runForEach(shellOpens, (raw) => {
          const path = parseShellPath(raw);
          return path === null
            ? Effect.void
            : self.send({ _tag: 'DeepLinked', path });
        }),
    },
  },
  on: {
    DeepLinked: ({ path }) => {
      const place = placeFor(path);
      return place === null ? {} : { command: Router.push(place) };
    },
  },
});

export const Pages = {
  AppLive,
  OverviewLive,
  HapticsLive,
  AuthLive,
  UpdatesLive,
};
