import type { Permissions } from '../../guard/index.js';
import type { Resolve } from './resolve.js';

/**
 * Who an API lets in.
 *
 * `'none'` says nobody, in words.
 */
export interface Callers {
  /**
   * The websites whose pages may call with the Auth Worker's cookie: origins
   * such as `https://app.example.com`, or `https://*.example.com` for every
   * site under a domain.
   *
   * A page served by the API itself may too, with an empty list as well; with
   * `'none'` it may not.
   */
  readonly websites: ReadonlyArray<string> | 'none';
  /** Your CLIs and native apps, by their names in the Auth Worker's `apps`. */
  readonly apps: ReadonlyArray<string> | 'none';
  /**
   * What someone else's app may ever be allowed here, from
   * `Authz.Permissions`.
   *
   * With `'none'`, a `thirdParty` call is as closed as an `ownApps` one.
   */
  readonly thirdParties: Permissions | 'none';
}

/** Who may call one API, and how to find out who calls. */
export interface Guard {
  readonly name: string;
  readonly address: string;
  readonly authWorker: string;
  readonly callers: Callers;
  readonly resolve: Resolve;
}
