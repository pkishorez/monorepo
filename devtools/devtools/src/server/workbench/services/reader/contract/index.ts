import { Context } from 'effect';
import type { Effect } from 'effect';
import type { Definition } from '@kestack/workbench';
import type { WorkbenchUnreadable } from '../../../rpc/workbench/contract/index.js';

export class Reader extends Context.Service<Reader, ReaderCalls>()(
  'Workbench/server/Reader',
) {}

export interface ReaderCalls {
  readonly read: (
    file: string,
  ) => Effect.Effect<Definition, WorkbenchUnreadable>;
}
