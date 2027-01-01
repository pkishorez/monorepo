import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Flows, FlowsView, SmallView } from './children/actor-flows/index.ts';
import { keep } from './effects.ts';
import { OverlayShape } from './shape.ts';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { Place } from './shared/index.ts';
import { Body } from './view/index.ts';

type Model = InstanceOf<typeof OverlayShape>['model'];

const NOTHING = { _tag: 'Nothing' } as const;

const closed = ({ button, mark }: Model) =>
  ({
    state: { _tag: 'Closed' },
    ...(mark._tag === 'Ended' && { model: { mark: NOTHING } }),
    command: keep({ shown: 'Closed', button }),
  }) as const;

const opened = (button: Place) =>
  ({
    state: { _tag: 'Open' },
    command: keep({ shown: 'Open', button }),
  }) as const;

const small = (button: Place) =>
  ({
    state: { _tag: 'Small' },
    command: keep({ shown: 'Closed', button }),
  }) as const;

const putAway = (model: Model) =>
  model.mark._tag === 'Playing' ? small(model.button) : closed(model);

export const Overlay = OverlayShape.build({
  init: ({ shown, ...model }) => ({
    model: { ...model, mark: NOTHING },
    state: { _tag: shown },
  }),
  on: {
    Opened: (_, { model }) => opened(model.button),
    Shrunk: (_, { model }) => small(model.button),
    Moved: ({ to }, { state }) => ({
      model: { button: to },
      command: keep({
        shown: state._tag === 'Open' ? 'Open' : 'Closed',
        button: to,
      }),
    }),
  },
  children: {
    flows: Actor.child(Flows, {
      emits: {
        Marked: ({ mark }) => ({ _tag: 'Marked', mark }),
        Started: () => ({ _tag: 'Shrunk' }),
      },
    }),
  },
  states: {
    Closed: {
      on: {
        Marked: ({ mark }) => ({ model: { mark } }),
        Pressed: (_, { model }) =>
          model.mark._tag === 'Nothing'
            ? opened(model.button)
            : small(model.button),
      },
    },
    Small: {
      on: {
        Marked: ({ mark }, { model }) => ({
          ...(mark._tag === 'Nothing' && closed(model)),
          model: { mark },
        }),
        Closed: (_, { model }) => closed(model),
        Pressed: (_, { model }) => closed(model),
      },
    },
    Open: {
      on: {
        Marked: ({ mark }) => ({ model: { mark } }),
        Closed: (_, { model }) => putAway(model),
        Pressed: (_, { model }) => putAway(model),
      },
    },
  },
});

export const OverlayView = View.make(Overlay, (self) => (
  <Body
    {...self}
    flows={<FlowsView instance={self.children.flows} />}
    small={<SmallView instance={self.children.flows} />}
  />
));
