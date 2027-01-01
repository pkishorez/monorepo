import { guardOf } from './callers/index.js';
import type { Callers, Guard as GuardService } from './contract/index.js';
import { resolver, type AuthService } from './verification/index.js';

/** One API: its name, its address, its Auth Worker and who may call it. */
export interface GuardOptions {
  /** What a person reads when someone else's app asks to use this API. */
  readonly name: string;
  /** The Auth Worker's deployed URL, such as `https://auth.example.com`. */
  readonly authWorker: string;
  /**
   * This API's own URL, which an Access Token for it names.
   *
   * With `thirdParties`, exactly as in the Auth Worker's `thirdPartyApis`.
   */
  readonly address: string;
  /**
   * Who may call.
   *
   * Whatever is not listed is refused.
   */
  readonly callers: Callers;
  /**
   * The service binding to the Auth Worker, e.g. `env.AUTH`.
   *
   * Sign-ins are then checked over it, which skips the public network and is
   * not billed as a request. Without it they are checked at `authWorker`.
   */
  readonly service?: AuthService | undefined;
}

const make = ({
  name,
  authWorker,
  address,
  callers,
  service,
}: GuardOptions): GuardService => {
  if (typeof authWorker !== 'string' || !URL.canParse(authWorker)) {
    throw new Error("Guard: give the Auth Worker's URL as `authWorker`.");
  }
  return guardOf({
    name,
    address,
    authWorker,
    callers,
    resolve: resolver({
      url: authWorker,
      resource: callers.thirdParties === 'none' ? undefined : address,
      service,
    }),
  });
};

/**
 * Who may call an API: `Guard.make` says it once, and a `serve` from
 * `server/rpc/http`, `server/rpc/websocket/long-running`,
 * `server/rpc/websocket/durable-object`, `server/http-api` or `server/mcp`
 * answers with it.
 *
 * The one that asks no one is `fakeGuard` from `fake`.
 */
export const Guard = { make };

export type { GuardService };
