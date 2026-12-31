import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  Inspector,
  InspectorView,
} from '../actor-overlay/children/actor-inspector/index.ts';
import { PanelShape } from './shape.ts';

export const Panel = PanelShape.build({
  children: {
    inspector: Actor.child(Inspector, {
      input: () => ({ tab: 'actors', wide: 'page', floats: false }),
      props: () => ({ awake: true }),
    }),
  },
});

export const PanelView = View.make(Panel, ({ children }) => (
  <InspectorView instance={children.inspector} />
));
