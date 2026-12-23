import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Apps, AppsView } from './children/actor-apps/index.ts';
import { Computers, ComputersView } from './children/actor-computers/index.ts';
import { signIn, watchAccounts } from './effects.ts';
import { AppShape } from './shape.ts';
import { Body } from './view/index.ts';

export const App = AppShape.build({
  init: () => ({ state: { _tag: 'Checking' } }),
  workers: { accounts: { run: watchAccounts } },
  states: {
    Checking: {
      on: {
        SignedInSeen: ({ name }) => ({ state: { _tag: 'SignedIn', name } }),
        SignedOutSeen: () => ({ state: { _tag: 'SignedOut', why: null } }),
      },
    },
    SignedOut: {
      on: {
        SignedInSeen: ({ name }) => ({ state: { _tag: 'SignedIn', name } }),
        SignInAsked: () => ({ state: { _tag: 'SigningIn' } }),
      },
    },
    SigningIn: {
      workers: { signIn: { run: signIn } },
      on: {
        SignedInSeen: ({ name }) => ({ state: { _tag: 'SignedIn', name } }),
        SignInEnded: ({ why }) =>
          why === null ? {} : { state: { _tag: 'SignedOut', why } },
      },
    },
    SignedIn: {
      on: {
        SignedInSeen: ({ name }) => ({ state: { _tag: 'SignedIn', name } }),
        SignedOutSeen: () => ({ state: { _tag: 'SignedOut', why: null } }),
      },
      children: {
        apps: Actor.child(Apps, {}),
        computers: Actor.child(Computers, {}),
      },
    },
  },
});

export const AppView = View.make(App, (self) => (
  <Body
    {...self}
    apps={
      self._tag === 'SignedIn' ? (
        <AppsView instance={self.children.apps} />
      ) : null
    }
    computers={
      self._tag === 'SignedIn' ? (
        <ComputersView instance={self.children.computers} />
      ) : null
    }
  />
));
