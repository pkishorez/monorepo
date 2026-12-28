import { middleware } from '@kestack/rpc-toolkit/rpc';

import { Failure } from './errors.js';
import { User, type Label } from './guard.js';

export const rpcMiddleware = /*#__PURE__*/ middleware<Label>()(
  '@kestack/auth-toolkit/rpc/Auth',
  { provides: User, error: Failure },
);

export const publicRpc = /*#__PURE__*/ middleware<never>()(
  '@kestack/auth-toolkit/rpc/Public',
);
