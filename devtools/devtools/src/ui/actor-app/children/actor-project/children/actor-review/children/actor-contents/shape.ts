import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { SourceSchema } from '../../../../../../../../server/rpc/contract/index.js';
import { Contents } from '../../../../../../../replica/index.js';
import { DevtoolsServer } from '../../../../../../../services/devtools-server/contract/index.js';

export const ContentsShape = Actor.define('Contents', {
  description:
    'All of a file the review does not change, as it is at the head of the source, to read around the changes',
  requires: [DevtoolsServer, ...Replica.requires(Contents)],
  props: {
    project: Schema.String,
    source: Schema.NullOr(SourceSchema),
    path: Schema.String,
  },
  data: { contents: Contents.data },
  message: {
    NextAsked: Schema.Struct({}).annotate({
      title: 'Next',
      description: 'Opens the first changed file',
    }),
    PreviousAsked: Schema.Struct({}).annotate({
      title: 'Previous',
      description: 'Opens the changed file before',
    }),
    Closed: Schema.Struct({}).annotate({
      title: 'Close',
      description: 'Goes back to the tree alone',
    }),
  },
  emits: { Next: {}, Previous: {}, Closed: {} },
});
