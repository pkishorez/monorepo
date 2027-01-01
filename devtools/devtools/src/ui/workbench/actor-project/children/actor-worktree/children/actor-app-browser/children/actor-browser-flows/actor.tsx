import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  SessionFlows,
  SessionFlowsView,
} from '../../../../../../../../actor-app/children/shared/actor-session-flows/index.js';
import { WorkbenchBrowsers } from '../../../../../../../replica/index.js';
import { watchedBrowser } from '../../shared/index.js';
import { BrowserFlowsShape } from './shape.js';
import { Body } from './view/index.js';

export const BrowserFlows = BrowserFlowsShape.build({
  data: { browsers: WorkbenchBrowsers.read(() => ({})) },
  children: {
    flows: Actor.child(SessionFlows, {
      while: (self) => watchedBrowser(self) !== null,
      props: (self) => ({
        name: watchedBrowser(self)?.id ?? '',
      }),
    }),
  },
});

export const BrowserFlowsView = View.make(BrowserFlows, (self) => (
  <Body
    {...self}
    flows={
      self.children.flows === undefined ? null : (
        <SessionFlowsView instance={self.children.flows} />
      )
    }
  />
));
