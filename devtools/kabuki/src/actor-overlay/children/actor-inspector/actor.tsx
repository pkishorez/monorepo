import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import {
  Actors,
  ActorsView,
  actorsHeard,
} from './children/actor-actors/index.ts';
import { Console, ConsoleView } from './children/actor-console/index.ts';
import {
  FakeMode,
  FakeModeView,
  fakesHeard,
} from './children/actor-fake-mode/index.ts';
import { isCard } from './shared/index.ts';
import { InspectorShape } from './shape.ts';
import { Body } from './view/index.ts';

const built = InspectorShape.build({
  init: (input) => ({
    model: { ...input, isSmall: input.floats, hasFakes: false },
  }),
  on: {
    Switched: ({ tab }) => ({
      model: { tab },
      emit: { _tag: 'Switched', tab },
    }),
    Found: () => ({ model: { hasFakes: true } }),
    Widened: () => ({ model: { isSmall: false } }),
    Shrunk: () => ({ model: { isSmall: true } }),
    Located: () => ({ emit: { _tag: 'Located' } }),
    Picking: () => ({ emit: { _tag: 'Picking' } }),
    Picked: () => ({ emit: { _tag: 'Picked' } }),
    Acted: () => ({ emit: { _tag: 'Acted' } }),
    Failed: () => ({ emit: { _tag: 'Failed' } }),
    Marked: ({ mark }) => ({ emit: { _tag: 'Marked', mark } }),
    SpeedPicked: ({ speed }) => ({ emit: { _tag: 'SpeedPicked', speed } }),
  },
  children: {
    actors: Actor.child(Actors, {
      props: ({ model, props }) => ({
        wide: model.wide,
        awake: props.awake,
      }),
      emits: {
        Located: () => ({ _tag: 'Located' }),
        Picking: () => ({ _tag: 'Picking' }),
        Picked: () => ({ _tag: 'Picked' }),
      },
    }),
    fakeMode: Actor.child(FakeMode, {
      props: (self) => ({ isCard: isCard(self), speed: self.props.speed }),
      emits: {
        Found: () => ({ _tag: 'Found' }),
        Widened: () => ({ _tag: 'Widened' }),
        Acted: () => ({ _tag: 'Acted' }),
        Failed: () => ({ _tag: 'Failed' }),
        Marked: ({ mark }) => ({ _tag: 'Marked', mark }),
        SpeedPicked: ({ speed }) => ({ _tag: 'SpeedPicked', speed }),
      },
    }),
    console: Actor.child(Console),
  },
});

type Built = typeof built;

export interface InspectorActor extends Built {}

export const Inspector: InspectorActor = built;

export const InspectorView = View.make(Inspector, (self) => (
  <Body
    {...self}
    heard={[
      useChild(self.children.actors, actorsHeard) ?? false,
      useChild(self.children.fakeMode, fakesHeard) ?? false,
    ]}
    actors={<ActorsView instance={self.children.actors} />}
    fakeMode={<FakeModeView instance={self.children.fakeMode} />}
    console={<ConsoleView instance={self.children.console} />}
  />
));
