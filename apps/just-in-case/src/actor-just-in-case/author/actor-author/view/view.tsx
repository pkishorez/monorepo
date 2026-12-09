import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { AuthorShape } from '../logic/shared/index.ts';
import { Shell } from './shell.tsx';
import { Checking } from './checking.tsx';
import { Welcome } from './welcome.tsx';

type BodyProps = ViewPropsOf<typeof AuthorShape> & {
  readonly letters: ReactNode;
  readonly people: ReactNode;
  readonly location: ReactNode;
};

export function Body(self: BodyProps) {
  const { send, letters, people, location } = self;
  switch (self._tag) {
    case 'Checking':
      return <Checking />;
    case 'SignedOut':
      return (
        <Welcome
          busy={self.state.busy}
          failed={self.state.failed}
          onSignIn={() => send({ _tag: 'SignInChosen' })}
        />
      );
    case 'SignedIn':
      return (
        <Shell
          section={self.props.section}
          who={self.state.who}
          handle={self.state.handle}
          signingOut={self.state.signingOut}
          location={location}
          onSignOut={() => send({ _tag: 'SignOutChosen' })}
        >
          {self.props.section === 'People' ? people : letters}
        </Shell>
      );
  }
}
