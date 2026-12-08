import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Computers } from '../../../../../services/computers/contract/index.ts';

export const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  online: Schema.Boolean,
});
export type Computer = typeof Computer.Type;

export const AccountShape = Actor.define('Account', {
  requires: [Computers],
  input: Schema.Struct({ id: Schema.String }),
  model: Schema.Struct({ id: Schema.String }),
  state: {
    Loading: {},
    Onboarding: {},
    Connected: { computers: Schema.Array(Computer) },
    Unreachable: { reason: Schema.String },
  },
  message: {
    ComputersListed: { computers: Schema.Array(Computer) },
    ComputersUnreachable: { reason: Schema.String },
  },
});
