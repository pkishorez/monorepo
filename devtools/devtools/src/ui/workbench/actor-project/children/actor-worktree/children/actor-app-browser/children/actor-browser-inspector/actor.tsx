import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  SessionInspector,
  SessionInspectorView,
} from '../../../../../../../../actor-app/children/shared/actor-session-inspector/index.js';
import { WorkbenchBrowsers } from '../../../../../../../replica/index.js';
import { watchedBrowser } from '../../shared/index.js';
import { BrowserInspectorShape } from './shape.js';
import { Body } from './view/index.js';

export const BrowserInspector = BrowserInspectorShape.build({
  data: { browsers: WorkbenchBrowsers.read(() => ({})) },
  children: {
    inspector: Actor.child(SessionInspector, {
      while: (self) => watchedBrowser(self) !== null,
      props: (self) => ({
        name: watchedBrowser(self)?.id ?? '',
        ...(self.props.opensOn === undefined
          ? {}
          : { opensOn: self.props.opensOn }),
      }),
    }),
  },
});

export const BrowserInspectorView = View.make(BrowserInspector, (self) => (
  <Body
    {...self}
    inspector={
      self.children.inspector === undefined ? null : (
        <SessionInspectorView instance={self.children.inspector} />
      )
    }
  />
));
