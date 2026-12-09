import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Replicas } from '@kestack/std-toolkit/replica';
import { Letters, LettersView } from './children/actor-letters/index.ts';
import {
  People,
  PeopleStatusView,
  PeopleView,
} from './children/actor-people/index.ts';
import {
  init,
  signedInUpdates,
  signedInWorkers,
  signedOutUpdates,
  updates,
  workers,
} from './logic/index.ts';
import { AuthorShape, LettersReplica } from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const Author = AuthorShape.build({
  init,
  on: updates,
  workers,
  provides: {
    capabilities: [LettersReplica],
    layer: () => Replicas.layer([LettersReplica]),
  },
  states: {
    SignedOut: { on: signedOutUpdates },
    SignedIn: {
      on: signedInUpdates,
      workers: signedInWorkers,
      children: {
        letters: Actor.child(Letters, {
          key: ({ state }) => state.who.id,
          input: ({ state }) => ({
            account: state.who.id,
            name: state.who.name,
            email: state.who.email,
          }),
        }),
        people: Actor.child(People, {
          key: ({ state }) => state.who.id,
          input: ({ state }) => ({
            account: state.who.id,
            name: state.who.name,
            email: state.who.email,
          }),
          props: ({ props }) => ({ shown: props.section === 'People' }),
        }),
      },
    },
  },
});

export const AuthorView = View.make(Author, (self) => (
  <Body
    {...self}
    letters={
      self._tag === 'SignedIn' ? (
        <LettersView instance={self.children.letters} />
      ) : null
    }
    people={
      self._tag === 'SignedIn' ? (
        <PeopleView instance={self.children.people} />
      ) : null
    }
    location={
      self._tag === 'SignedIn' ? (
        <PeopleStatusView instance={self.children.people} />
      ) : null
    }
  />
));
