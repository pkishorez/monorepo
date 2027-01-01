import {
  FlowNotes,
  Flows,
  FlowsView,
  KabukiSession,
} from '@kestack/devtools-kabuki/devtools';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { KabukiSessions } from '../../../../replica/index.js';
import { isThere, showing } from './shared/index.js';
import { SessionFlowsShape } from './shape.js';
import { sessionLayer } from './capabilities/session/real/index.js';
import { Body } from './view/index.js';

export const SessionFlows = SessionFlowsShape.build({
  data: { sessions: KabukiSessions.read(() => ({})) },
  provides: { capabilities: [KabukiSession, FlowNotes], layer: sessionLayer },
  children: {
    flows: Actor.child(Flows, {
      while: (self) => isThere(showing(self)),
      props: () => ({ isCard: false }),
    }),
  },
});

export const SessionFlowsView = View.make(SessionFlows, (self) => (
  <Body
    {...self}
    flows={
      self.children.flows === undefined ? null : (
        <FlowsView instance={self.children.flows} />
      )
    }
  />
));
