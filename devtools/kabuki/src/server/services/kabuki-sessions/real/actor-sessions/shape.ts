import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Line } from '../../../../rpc/contract/index.ts';

export const SessionsShape = Actor.define('Sessions', {
  description:
    'Every Kabuki Session DevTools knows, one per name, from the first page that dialed with the name until it is gone',
  model: {
    sessions: Schema.Array(Schema.Struct({ name: Schema.String, first: Line })),
  },
  message: {
    Opened: { line: Line },
    Went: {
      name: Schema.String.annotate({ examples: ['diary', 'shop'] }),
    },
  },
  operations: {
    open: {
      args: { line: Line },
      result: Schema.Literals(['Opened', 'Held']),
    },
    waitGone: { args: { name: Schema.String }, result: Schema.Void },
  },
});
