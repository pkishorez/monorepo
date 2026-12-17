import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import shell from '../../shell.ts';
import { ShellUpdate } from '@kestack/web-platform/shell';
import type { DeviceShape } from '../logic/shared/index.ts';
import { Checking } from './checking/index.ts';
import { SignIn } from './sign-in/index.ts';

function Screen(
  self: ViewPropsOf<typeof DeviceShape> & { readonly account: ReactNode },
) {
  const { send } = self;
  switch (self._tag) {
    case 'Checking':
      return <Checking online={self.data.online.value} />;
    case 'SigningIn':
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
      return self.account;
  }
}

export function Body(
  self: ViewPropsOf<typeof DeviceShape> & {
    readonly account: ReactNode;
    readonly update: ReactNode;
  },
) {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[calc(env(safe-area-inset-top)+0.5rem)] bg-background"
      />
      <div className="fixed inset-x-0 top-[env(safe-area-inset-top)] z-50">
        <ShellUpdate shell={shell} />
      </div>
      <Screen {...self} />
      {self.update}
    </>
  );
}
