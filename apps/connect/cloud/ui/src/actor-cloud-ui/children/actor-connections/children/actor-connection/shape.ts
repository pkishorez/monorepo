import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { Connection, Seen } from '../../../../shared/index.ts';

export const ConnectionShape = Actor.define('Connection', {
  description:
    'The open connection to one Computer’s Connect server: hears what its Apps do, and dials again when it breaks',
  requires: [ConnectServer],
  props: { address: Schema.String, key: Schema.String },
  state: { Connecting: {}, Online: {}, Unreached: {} },
  message: { Dialled: {}, Heard: { seen: Seen }, Lost: {} },
  emits: { Said: { connection: Connection } },
});
