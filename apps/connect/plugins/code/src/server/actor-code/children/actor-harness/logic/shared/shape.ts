import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Found, Harness, Model } from '../../../../../../contract/index.ts';
import { Harnesses } from '../../../../../services/harnesses/contract/index.ts';
import { Turn } from '../../../../logic/shared/index.ts';

const Checked = {
  round: Schema.Finite,
  found: Found,
  models: Schema.Array(Model),
};

export const HarnessShape = Actor.define('Harness', {
  description:
    'One harness on this Computer: asks it whether it is installed and signed in, again on each round of checks, and runs its Sessions only while it is Ready',
  requires: [Harnesses],
  input: { harness: Harness },
  props: {
    round: Schema.Finite,
    turns: Schema.Record(Schema.String, Turn),
  },
  model: { harness: Harness },
  state: {
    Checking: {},
    Ready: { version: Schema.NullOr(Schema.String) },
    Unready: { found: Found },
  },
  message: { Checked },
  emits: { Found: Checked },
});
