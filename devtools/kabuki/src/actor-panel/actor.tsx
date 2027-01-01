import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import {
  Actors,
  ActorsView,
  actorsHeard,
} from './children/actor-actors/index.ts';
import { Console, ConsoleView } from './children/actor-console/index.ts';
import { PanelShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Panel = PanelShape.build({
  init: () => ({ model: { tab: 'actors' } }),
  on: { Switched: ({ tab }) => ({ model: { tab } }) },
  children: {
    actors: Actor.child(Actors),
    console: Actor.child(Console),
  },
});

export const PanelView = View.make(Panel, (self) => (
  <Body
    {...self}
    isHeard={useChild(self.children.actors, actorsHeard) ?? false}
    actors={<ActorsView instance={self.children.actors} />}
    console={<ConsoleView instance={self.children.console} />}
  />
));
