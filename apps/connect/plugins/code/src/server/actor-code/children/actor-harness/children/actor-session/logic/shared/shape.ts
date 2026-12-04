import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Harness } from '../../../../../../../../contract/index.ts';
import { Harnesses } from '../../../../../../../services/harnesses/contract/index.ts';
import { Store } from '../../../../../../capabilities/store/contract/index.ts';
import { Turns } from '../../../../../../capabilities/turns/contract/index.ts';
import { Turn } from '../../../../../../logic/shared/index.ts';

export const SessionShape = Actor.define('Session', {
  description:
    'One Session while a prompt was sent to it: reads its harness into records as they come, steers the turn with each prompt sent meanwhile, stops it, and watches the questions it asks',
  requires: [Harnesses, Store, Turns],
  input: { session: Schema.String, harness: Harness },
  props: Turn.fields,
  model: { session: Schema.String, harness: Harness },
});
