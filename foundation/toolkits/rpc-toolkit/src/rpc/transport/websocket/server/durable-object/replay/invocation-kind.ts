import { Context } from 'effect';

/**
 * Why a call is running: `fresh` when a client sent it, `replay` when the
 * server restarts a saved stream after waking.
 *
 * Only the server sets it: a client cannot choose `replay`.
 */
export const InvocationKind = /*#__PURE__*/ Context.Reference<
  'fresh' | 'replay'
>('@kestack/rpc-toolkit/InvocationKind', { defaultValue: () => 'fresh' });
