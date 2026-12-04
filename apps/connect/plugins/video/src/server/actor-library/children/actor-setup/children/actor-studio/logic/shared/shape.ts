import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Library } from '../../../../../../capabilities/library/contract/index.ts';

const Keys = Schema.Array(Schema.String);

export const StudioShape = Actor.define('Studio', {
  description:
    'Makes videos once the Computer is set up: one Video per video queued or running, one Clip per cut asked for, each heavy step one at a time',
  requires: [Library],
  data: {
    queue: { schema: Keys, initial: [] },
    clips: { schema: Keys, initial: [] },
  },
});
