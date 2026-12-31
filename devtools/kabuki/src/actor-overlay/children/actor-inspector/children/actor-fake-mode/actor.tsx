import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Fakes, FakesView } from './children/actor-fakes/index.ts';
import { Flows, FlowsView } from './children/actor-flows/index.ts';
import { hearFakes, listFlows } from './effects.ts';
import { FakeModeShape } from './shape.ts';
import { Body } from './view/index.ts';

export const FakeMode = FakeModeShape.build({
  init: () => ({
    model: {
      fakes: null,
      flows: { flows: [], openings: [], steps: [] },
    },
  }),
  on: {
    Heard: ({ fakes }, { model }) =>
      fakes.length === 0
        ? { model: { fakes: model.fakes ?? [] } }
        : {
            model: { fakes },
            ...((model.fakes ?? []).length === 0
              ? { emit: { _tag: 'Found' as const } }
              : {}),
          },
    FlowsListed: ({ flows }) => ({ model: { flows } }),
    Widened: () => ({ emit: { _tag: 'Widened' } }),
    Acted: () => ({ emit: { _tag: 'Acted' } }),
    Failed: () => ({ emit: { _tag: 'Failed' } }),
    Marked: ({ mark }) => ({ emit: { _tag: 'Marked', mark } }),
  },
  workers: {
    fakes: { run: hearFakes },
    flows: { run: listFlows },
  },
  children: {
    flows: Actor.child(Flows, {
      props: ({ model, props: { isCard } }) => ({
        isCard,
        listed: model.flows,
      }),
      emits: {
        Widened: () => ({ _tag: 'Widened' }),
        Acted: () => ({ _tag: 'Acted' }),
        Failed: () => ({ _tag: 'Failed' }),
        Marked: ({ mark }) => ({ _tag: 'Marked', mark }),
      },
    }),
    fakes: Actor.child(Fakes, {
      props: ({ model }) => ({ fakes: model.fakes ?? [] }),
    }),
  },
});

export const FakeModeView = View.make(FakeMode, (self) => (
  <Body
    {...self}
    flows={<FlowsView instance={self.children.flows} />}
    fakes={<FakesView instance={self.children.fakes} />}
  />
));
