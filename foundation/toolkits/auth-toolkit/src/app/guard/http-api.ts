import { middleware } from '@kestack/rpc-toolkit/http-api';

import { Failures } from './errors.js';
import { User, type Label } from './guard.js';

export const httpMiddleware = /*#__PURE__*/ middleware<Label>()(
  '@kestack/auth-toolkit/http-api/Auth',
  { provides: User, error: Failures },
);

export const publicHttp = /*#__PURE__*/ middleware<never>()(
  '@kestack/auth-toolkit/http-api/Public',
);
