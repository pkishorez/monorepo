import type { User } from '../../shared/index.js';

export interface SignIn {
  readonly id: string;
  readonly expiresAt: Date;
}

export interface SignInPrincipal {
  readonly kind: 'session';
  readonly user: User;
  readonly session: SignIn;
}

export interface TokenPrincipal {
  readonly kind: 'token';
  readonly user: User;
  readonly client: { readonly id: string };
  readonly scopes: ReadonlyArray<string>;
}

export type Principal = SignInPrincipal | TokenPrincipal;
