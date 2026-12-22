import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import {
  Actors,
  ActorsView,
  actorsHeard,
} from './children/actor-actors/index.ts';
import { Console, ConsoleView } from './children/actor-console/index.ts';
import {
  Fakes,
  FakesView,
  fakesHeard,
  hasFakes,
  hasScenes,
} from './children/actor-fakes/index.ts';
import { InspectorShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Inspector = InspectorShape.build({
  init: (input) => ({ model: input }),
  on: {
    Switched: ({ tab }) => ({
      model: { tab },
      emit: { _tag: 'Switched', tab },
    }),
    Located: () => ({ emit: { _tag: 'Located' } }),
    Picking: () => ({ emit: { _tag: 'Picking' } }),
    Picked: () => ({ emit: { _tag: 'Picked' } }),
  },
  children: {
    actors: Actor.child(Actors, {
      props: ({ model }) => ({ wide: model.wide }),
      emits: {
        Located: () => ({ _tag: 'Located' }),
        Picking: () => ({ _tag: 'Picking' }),
        Picked: () => ({ _tag: 'Picked' }),
      },
    }),
    fakes: Actor.child(Fakes),
    console: Actor.child(Console),
  },
});

export const InspectorView = View.make(Inspector, (self) => (
  <Body
    {...self}
    hasScenes={useChild(self.children.fakes, hasScenes) ?? false}
    hasFakes={useChild(self.children.fakes, hasFakes) ?? false}
    heard={[
      useChild(self.children.actors, actorsHeard) ?? false,
      useChild(self.children.fakes, fakesHeard) ?? false,
    ]}
    actors={<ActorsView instance={self.children.actors} />}
    fakes={<FakesView instance={self.children.fakes} />}
    console={<ConsoleView instance={self.children.console} />}
  />
));
