import { Actor } from '@kestack/kabuki';
import { useChild, View } from '@kestack/kabuki/react';
import {
  componentShown,
  Flows,
  FlowsView,
  StripView,
} from './children/actor-flows/index.ts';
import { keep } from './effects.ts';
import { OverlayShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Overlay = OverlayShape.build({
  init: ({ shown, ...model }) => ({
    model: { ...model, mark: { _tag: 'Nothing' } },
    state: { _tag: shown },
  }),
  on: {
    Moved: ({ to }, { state }) => ({
      model: { button: to },
      command: keep({ shown: state._tag, button: to }),
    }),
    Marked: ({ mark }) => ({ model: { mark } }),
  },
  children: {
    flows: Actor.child(Flows, {
      emits: {
        Marked: ({ mark }) => ({ _tag: 'Marked', mark }),
        Started: () => ({ _tag: 'Closed' }),
      },
    }),
  },
  states: {
    Closed: {
      on: {
        Opened: (_, { model }) => ({
          state: { _tag: 'Open' },
          command: keep({ shown: 'Open', button: model.button }),
        }),
      },
    },
    Open: {
      on: {
        Closed: (_, { model }) => ({
          state: { _tag: 'Closed' },
          ...(model.mark._tag === 'Ended' && {
            model: { mark: { _tag: 'Nothing' as const } },
          }),
          command: keep({ shown: 'Closed', button: model.button }),
        }),
      },
    },
  },
});

export const OverlayView = View.make(Overlay, (self) => (
  <Body
    {...self}
    flows={<FlowsView instance={self.children.flows} />}
    strip={<StripView instance={self.children.flows} />}
    component={useChild(self.children.flows, componentShown) ?? null}
  />
));
