import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { StdTableService } from '@kestack/std-toolkit/db';
import {
  ApprovalStored,
  botTable,
  SessionStored,
} from '../../../../../../tables.ts';
import { Harness } from '../../../../../services/harness/contract/index.ts';
import { Ids } from '../../../../../services/ids/contract/index.ts';
import { Upstream } from '../../../../../services/upstream/contract/index.ts';

export const SessionShape = Actor.define('Session', {
  description:
    'One running session of a bot: it settles what the person answered, runs one turn of Claude on it through the gate, stores every entry as it comes, and stops when the turn ends or waits for the person.',
  requires: [
    StdTableService(botTable.meta.logicalName),
    Harness,
    Upstream,
    Ids,
  ],
  input: { session: Schema.String, turn: Schema.Finite },
  model: { session: Schema.String, turn: Schema.Finite },
  message: {
    Wrote: { session: SessionStored },
    ApprovalWrote: { approval: ApprovalStored },
  },
  emits: {
    Saved: { session: SessionStored },
    Asked: { approval: ApprovalStored },
  },
});
