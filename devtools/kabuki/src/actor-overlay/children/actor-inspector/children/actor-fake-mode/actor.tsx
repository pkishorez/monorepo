import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import { Fakes, FakesView } from './children/actor-fakes/index.ts';
import { Flows, FlowsView } from './children/actor-flows/index.ts';
import { hasAny, Play, PlayView } from './children/actor-play/index.ts';
import { hearFakes, listFlows } from './effects.ts';
import { FakeModeShape } from './shape.ts';
import { Body } from './view/index.ts';

export const FakeMode = FakeModeShape.build({
  init: () => ({
    model: {
      fakes: null,
      flows: { flows: [], openings: [], steps: [] },
      shows: 'Flows',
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
    Turned: ({ to }) => ({ model: { shows: to } }),
    Widened: () => ({ emit: { _tag: 'Widened' } }),
    Acted: () => ({ emit: { _tag: 'Acted' } }),
    Failed: () => ({ emit: { _tag: 'Failed' } }),
    Marked: ({ mark }) => ({ emit: { _tag: 'Marked', mark } }),
    SpeedPicked: ({ speed }) => ({ emit: { _tag: 'SpeedPicked', speed } }),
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
    play: Actor.child(Play, {
      props: ({ props: { isCard, speed } }) => ({ isCard, speed }),
      emits: {
        Widened: () => ({ _tag: 'Widened' }),
        Acted: () => ({ _tag: 'Acted' }),
        Failed: () => ({ _tag: 'Failed' }),
        Marked: ({ mark }) => ({ _tag: 'Marked', mark }),
        SpeedPicked: ({ speed }) => ({ _tag: 'SpeedPicked', speed }),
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
    hasScenes={useChild(self.children.play, hasAny) ?? false}
    flows={<FlowsView instance={self.children.flows} />}
    play={<PlayView instance={self.children.play} />}
    fakes={<FakesView instance={self.children.fakes} />}
  />
));
