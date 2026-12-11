import type { AuthService } from './verification/index.js';

/** Makes a backend a Resource Server: it also accepts Access Tokens the
 * Auth Worker issued for `resource`. */
export interface OAuthOptions {
  /** This Resource Server's URL, as listed in the Auth Worker's
   * `oauth.resources`, e.g. `https://mcp.example.com`. */
  readonly resource: string;
}

/** `oauth` for `auth.http`, which also publishes its Protected Resource
 * Metadata. */
export interface HttpOAuthOptions extends OAuthOptions {
  /** The Scopes this Resource Server understands, published as
   * `scopes_supported` so an OAuth Client knows what to ask for. */
  readonly scopes?: ReadonlyArray<string> | undefined;
}

/** Who a backend asks about its callers: the Auth Worker at `url`. */
export interface AuthOptions<OAuth extends OAuthOptions = OAuthOptions> {
  /** The Auth Worker's deployed URL, e.g. `https://auth.example.com`. */
  readonly url: string;
  readonly oauth?: OAuth | undefined;
  /** The service binding to the Auth Worker, e.g. `env.AUTH`. Sign-ins are
   * then checked over it, which skips the public network and is not billed
   * as a request. Without it they are checked at `url`. */
  readonly service?: AuthService | undefined;
}

/** Throws unless `options` name the Auth Worker's `url`. */
export const checkOptions = ({ url }: AuthOptions): void => {
  if (typeof url !== 'string' || url.trim() === '') {
    throw new Error("auth: give the Auth Worker's `url`.");
  }
};
