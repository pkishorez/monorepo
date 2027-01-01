import type { Duration } from 'effect';
import { Effect, Layer, RcMap } from 'effect';
import { join } from 'node:path';
import { makeOpenCode } from '../../harness/opencode/real/index.ts';
import {
  Accounts,
  AccountsFailed,
  CLAUDE,
  NotSignedIn,
} from '../contract/index.ts';
import type { Account, AccountsService, Provider } from '../contract/index.ts';
import { makeClaudeAccounts } from './claude/index.ts';
import { openIn, statusIn } from './opencode.ts';
import { freeHome } from './shared/index.ts';

const CLAUDE_CODE: Provider = {
  id: CLAUDE,
  name: 'Claude',
  signsIn: true,
  takesKey: false,
};

const notSignedIn = ({ message }: { readonly message: string }) =>
  new NotSignedIn({ why: message });

const failed = ({ message }: { readonly message: string }) =>
  new AccountsFailed({ why: message });

export const accountsLayer = ({
  folder,
  path,
  linger = '5 minutes',
}: Options) =>
  Layer.effect(Accounts)(
    Effect.gen(function* () {
      const claude = makeClaudeAccounts({ folder, path });
      const openCodes = yield* RcMap.make({
        lookup: (home: string) =>
          makeOpenCode({
            home,
            files: join(folder, 'opencode'),
            defaults: 'none',
          }),
        idleTimeToLive: linger,
      });
      const firstHome = freeHome(join(folder, 'opencode'), 1);

      const inOpenCode = ({ home }: Pick<Account, 'home'>) =>
        RcMap.get(openCodes, home);

      const service: AccountsService = {
        providers: inOpenCode({ home: firstHome([]) }).pipe(
          Effect.flatMap(({ accounts }) => accounts.providers),
          Effect.map((all) => [CLAUDE_CODE, ...all]),
          Effect.scoped,
          Effect.mapError(failed),
        ),
        place: (provider, taken) =>
          provider === CLAUDE
            ? claude.place(taken)
            : Effect.sync(() => ({
                provider,
                home: firstHome(
                  taken.flatMap((one) =>
                    one.provider === provider ? [one.home] : [],
                  ),
                ),
              })),
        status: (account) =>
          account.provider === CLAUDE
            ? claude.status(account.home)
            : inOpenCode(account).pipe(
                Effect.flatMap((service) =>
                  statusIn(service, account.provider),
                ),
                Effect.scoped,
                Effect.mapError(failed),
              ),
        limits: (account) =>
          account.provider === CLAUDE
            ? claude.limits(account.home)
            : inOpenCode(account).pipe(
                Effect.flatMap(({ accounts }) =>
                  accounts.limits(account.provider),
                ),
                Effect.scoped,
                Effect.mapError(failed),
              ),
        signIn: (account) =>
          account.provider === CLAUDE
            ? claude.signIn(account.home)
            : inOpenCode(account).pipe(
                Effect.flatMap(({ accounts }) =>
                  accounts.signIn(account.provider),
                ),
                Effect.map((signIn) => ({
                  ...signIn,
                  ended: Effect.mapError(signIn.ended, notSignedIn),
                })),
                Effect.mapError(notSignedIn),
              ),
        useKey: (account, key) =>
          inOpenCode(account).pipe(
            Effect.flatMap(({ accounts }) =>
              accounts.useKey(account.provider, key),
            ),
            Effect.scoped,
            Effect.mapError(notSignedIn),
          ),
        signOut: (account) =>
          account.provider === CLAUDE
            ? claude.signOut(account.home)
            : inOpenCode(account).pipe(
                Effect.flatMap(({ accounts }) =>
                  accounts.signOut(account.provider),
                ),
                Effect.scoped,
                Effect.mapError(failed),
              ),
        open: (account) =>
          account.provider === CLAUDE
            ? claude.open(account.home)
            : Effect.flatMap(inOpenCode(account), (service) =>
                openIn(service, account.provider),
              ),
        installClaude: claude.install,
        updateClaude: claude.update,
        keepClaudeUpdated: claude.keepUpdated,
      };
      return service;
    }),
  );

export interface Options {
  /** The absolute path of the folder this module may fill, for the accounts it keeps itself. */
  readonly folder: string;
  /** The PATH that programs are found on. */
  readonly path: Effect.Effect<string>;
  /** How long an OpenCode nobody uses stays open. */
  readonly linger?: Duration.Input;
}
