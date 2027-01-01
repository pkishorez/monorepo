import { Context, Data, type Effect, type Scope } from 'effect';
import type { AgentService } from '../../agent/contract/index.ts';
import type { Provider } from './providers.ts';
import type { Account, AccountStatus, PlanLimits } from './types.ts';

export class AccountsFailed extends Data.TaggedError('AccountsFailed')<{
  readonly why: string;
}> {}

export class NotSignedIn extends Data.TaggedError('NotSignedIn')<{
  readonly why: string;
}> {}

/** A sign-in under way: a page to open, and a code that goes one way or the other. */
export interface SigningIn {
  readonly link: string;
  /** Typed by the person on that page. */
  readonly code: string | null;
  /** Whether the page gives a code to bring back with `giveCode`. */
  readonly wantsCode: boolean;
  readonly giveCode: (code: string) => Effect.Effect<void>;
  readonly ended: Effect.Effect<void, NotSignedIn>;
}

export interface AccountsService {
  /** Everything an account can be of, Claude Code first. */
  readonly providers: Effect.Effect<ReadonlyArray<Provider>, AccountsFailed>;
  /** Where a new account of a provider goes, beside the ones there are. */
  readonly place: (
    provider: string,
    taken: ReadonlyArray<Account>,
  ) => Effect.Effect<Account>;
  readonly status: (
    account: Account,
  ) => Effect.Effect<AccountStatus, AccountsFailed>;
  /** What is left of its plan, or null when its provider does not say. */
  readonly limits: (
    account: Account,
  ) => Effect.Effect<PlanLimits | null, AccountsFailed>;
  readonly signIn: (
    account: Account,
  ) => Effect.Effect<SigningIn, NotSignedIn, Scope.Scope>;
  readonly useKey: (
    account: Account,
    key: string,
  ) => Effect.Effect<void, NotSignedIn>;
  /** Forgets the sign-in, except the one this computer's own Claude Code uses. */
  readonly signOut: (account: Account) => Effect.Effect<void, AccountsFailed>;
  /** An Agent on this account, for as long as the Scope is open. */
  readonly open: (
    account: Account,
  ) => Effect.Effect<AgentService, never, Scope.Scope>;
  /** Puts Claude Code on this computer, with its own installer. */
  readonly installClaude: Effect.Effect<void, AccountsFailed>;
  /** Has Claude Code update itself. */
  readonly updateClaude: Effect.Effect<void, AccountsFailed>;
  /** Updates a Claude Code that updates itself, unless the person turned that off, and says whether it is a newer one now. */
  readonly keepClaudeUpdated: Effect.Effect<boolean>;
}

export class Accounts extends Context.Service<Accounts, AccountsService>()(
  '@kestack/ai-toolkit/Accounts',
) {}
