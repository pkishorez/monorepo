import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { DeviceShape } from '../logic/shared/index.ts';
import { Checking } from './checking/index.ts';
import { SignIn } from './sign-in/index.ts';
import { SignedIn } from './signed-in/index.ts';

export function Body(self: ViewPropsOf<typeof DeviceShape>) {
  const { send } = self;
  switch (self._tag) {
    case 'Checking':
      return <Checking online={self.data.online.value} />;
    case 'SignedOut':
      return (
        <SignIn
          accounts={self.state.accounts}
          busy={self.state.busy}
          failed={self.state.failed}
          onGoogle={() => send({ _tag: 'GoogleChosen' })}
          onAccount={(id) => send({ _tag: 'AccountChosen', id })}
        />
      );
    case 'SignedIn':
      return <SignedIn />;
  }
}
