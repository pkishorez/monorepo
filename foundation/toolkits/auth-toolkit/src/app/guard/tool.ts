import { Context } from 'effect';

import type { Permission } from './permission.js';

export class ToolPermission
  extends /*#__PURE__*/ Context.Service<ToolPermission, Permission>()(
    '@kestack/auth-toolkit/tool/Permission',
  ) {}
