import { middleware } from '@kestack/rpc-toolkit/http-api';

import { Failures } from './errors.js';
import { User, type Policy } from './guard.js';

export const httpMiddleware = /*#__PURE__*/ middleware<Policy>()(
  '@kestack/auth-toolkit/http-api/Auth',
  { provides: User, error: Failures },
);
