import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { KabukiSessions } from '../../../../replica/index.js';
import { DevtoolsServer } from '../../../../services/devtools-server/contract/index.js';

export const SessionFlowsShape = Actor.define('SessionFlows', {
  description:
    'The flows of one Kabuki Session, by its name, listed and played there through the DevTools server; an app that does not run on fakes has none',
  requires: [DevtoolsServer, ...Replica.requires(KabukiSessions)],
  props: { name: Schema.String },
  data: { sessions: KabukiSessions.data },
});
