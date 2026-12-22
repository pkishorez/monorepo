import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Line, LineId } from '../../../../../../rpc/contract/index.ts';

export const SessionShape = Actor.define('Session', {
  description:
    'One Kabuki Session, by its name: the page that holds the name now, or the last one, kept for a while after its line is lost so the page can come back to it',
  input: Line,
  state: {
    Connected: { line: Line },
    Reconnecting: { line: Line, since: Schema.Number },
  },
  message: {
    Dialed: { line: Line, over: LineId },
    Dropped: { line: LineId, at: Schema.Number },
    Moved: { line: LineId, url: Schema.String },
    GraceEnded: {},
  },
  emits: { Went: {} },
  operations: {
    dial: {
      args: { line: Line, takeOver: Schema.Boolean },
      result: Schema.Literals(['Connected', 'Taken']),
    },
    drop: { args: { line: LineId, at: Schema.Number }, result: Schema.Void },
    move: { args: { line: LineId, url: Schema.String }, result: Schema.Void },
    waitEnd: {
      args: { line: LineId },
      result: Schema.Literals(['TakenOver', 'Dropped']),
    },
    reach: { args: {}, result: Line },
  },
});
