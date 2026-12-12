import { middleware } from '@kestack/rpc-toolkit/rpc';

import { Failure } from './errors.js';
import { User, type Policy } from './guard.js';

export const rpcMiddleware = /*#__PURE__*/ middleware<Policy>()(
  '@kestack/auth-toolkit/rpc/Auth',
  { provides: User, error: Failure },
);
