import type { AuthService } from './verification/index.js';

export interface OAuthOptions {
  readonly resource: string;
}

export interface HttpOAuthOptions extends OAuthOptions {
  readonly scopes?: ReadonlyArray<string> | undefined;
}

/** Who a backend asks about its callers: the Auth Worker at `url`. */
export interface AuthOptions<OAuth extends OAuthOptions = OAuthOptions> {
  /** The Auth Worker's deployed URL, e.g. `https://auth.example.com`. */
  readonly url: string;
  /**
   * Makes this backend a Resource Server, which also accepts Access Tokens.
   *
   * `resource` is its URL, as listed in the Auth Worker's `oauth.resources`.
   * `scopes`, for `auth.http`, are the ones it understands, published as
   * `scopes_supported` so an OAuth Client knows what to ask for.
   */
  readonly oauth?: OAuth | undefined;
  /**
   * The service binding to the Auth Worker, e.g. `env.AUTH`.
   *
   * Sign-ins are then checked over it, which skips the public network and is
   * not billed as a request. Without it they are checked at `url`.
   */
  readonly service?: AuthService | undefined;
}

export const checkOptions = ({ url }: AuthOptions): void => {
  if (typeof url !== 'string' || url.trim() === '') {
    throw new Error("auth: give the Auth Worker's `url`.");
  }
};
