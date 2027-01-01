import type { Effect, Scope } from 'effect';
import type { OpenCodeError } from './errors.js';

/** A sign-in under way: a page to open, and a code that goes one way or the other. */
export interface SignIn {
  readonly link: string;
  /** Typed by the person on that page. */
  readonly code: string | null;
  /** Whether the page gives a code to bring back with `giveCode`. */
  readonly wantsCode: boolean;
  readonly giveCode: (code: string) => Effect.Effect<void>;
  readonly ended: Effect.Effect<void, OpenCodeError>;
}

export interface LimitWindow {
  readonly span: 'now' | 'week' | 'month';
  /** The models it counts, when it is not all of them. */
  readonly about: string | null;
  /** In percent. */
  readonly used: number;
  readonly resetsAt: number | null;
}

export interface PlanLimits {
  readonly windows: ReadonlyArray<LimitWindow>;
  readonly extra: {
    readonly used: number;
    readonly limit: number | null;
    readonly currency: string;
  } | null;
}

export interface Provider {
  readonly id: string;
  readonly name: string;
  readonly signsIn: boolean;
  readonly takesKey: boolean;
}

export interface SignedIn {
  readonly email: string | null;
  readonly plan: string | null;
}

export interface AccountModel {
  readonly id: string;
  readonly name: string;
  readonly variants: ReadonlyArray<string>;
}

/** The accounts one OpenCode holds: one for each provider. */
export interface OpenCodeAccounts {
  readonly providers: Effect.Effect<ReadonlyArray<Provider>, OpenCodeError>;
  /** Who is signed in to a provider, or null for nobody. */
  readonly signedIn: (
    provider: string,
  ) => Effect.Effect<SignedIn | null, OpenCodeError>;
  /** The models this account may use, by the ID a chat names them by. */
  readonly models: (
    provider: string,
  ) => Effect.Effect<ReadonlyArray<AccountModel>, OpenCodeError>;
  readonly signIn: (
    provider: string,
  ) => Effect.Effect<SignIn, OpenCodeError, Scope.Scope>;
  readonly useKey: (
    provider: string,
    key: string,
  ) => Effect.Effect<void, OpenCodeError>;
  readonly signOut: (provider: string) => Effect.Effect<void, OpenCodeError>;
  /** What is left of its plan, or null when the provider does not say. */
  readonly limits: (
    provider: string,
  ) => Effect.Effect<PlanLimits | null, OpenCodeError>;
}
