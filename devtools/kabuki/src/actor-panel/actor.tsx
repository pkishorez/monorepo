import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  Inspector,
  InspectorView,
} from '../actor-overlay/children/actor-inspector/index.ts';
import { PanelShape } from './shape.ts';

export const Panel = PanelShape.build({
  init: () => ({ model: { speed: 1 } }),
  on: { SpeedPicked: ({ speed }) => ({ model: { speed } }) },
  children: {
    inspector: Actor.child(Inspector, {
      input: () => ({ tab: 'actors', wide: 'page', floats: false }),
      props: ({ model }) => ({ awake: true, speed: model.speed }),
      emits: {
        SpeedPicked: ({ speed }) => ({ _tag: 'SpeedPicked', speed }),
      },
    }),
  },
});

export const PanelView = View.make(Panel, ({ children }) => (
  <InspectorView instance={children.inspector} />
));
