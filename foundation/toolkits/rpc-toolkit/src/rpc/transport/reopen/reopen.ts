import { Context, Stream } from 'effect';

/**
 * Every websocket `client` built where this is provided opens a new socket each
 * time it emits; it never does unless given.
 *
 * For what a socket carries from the moment it opens, such as a cookie:
 * auth-toolkit's `browser` emits when the person signed in changes.
 */
export const ReopenWhen = /*#__PURE__*/ Context.Reference<
  Stream.Stream<unknown>
>('@kestack/rpc-toolkit/ReopenWhen', { defaultValue: () => Stream.empty });
