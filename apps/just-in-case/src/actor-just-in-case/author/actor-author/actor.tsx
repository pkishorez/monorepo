import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Replicas } from '@kestack/std-toolkit/replica';
import { Letters, LettersView } from './children/actor-letters/index.ts';
import { Presence, PresenceView } from './children/actor-presence/index.ts';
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
        presence: Actor.child(Presence, {
          key: ({ state }) => state.who.id,
          input: ({ state }) => ({ account: state.who.id }),
        }),
        letters: Actor.child(Letters, {
          key: ({ state }) => state.who.id,
          input: ({ state }) => ({ account: state.who.id }),
        }),
      },
    },
  },
});

export const AuthorView = View.make(Author, (self) => (
  <Body
    {...self}
    presence={
      self._tag === 'SignedIn' ? (
        <PresenceView instance={self.children.presence} />
      ) : null
    }
    letters={
      self._tag === 'SignedIn' ? (
        <LettersView instance={self.children.letters} />
      ) : null
    }
  />
));
