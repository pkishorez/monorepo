import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { type DeviceShape, switchingOf } from '../logic/shared/index.ts';
import { AccountMenu } from './account-menu/index.ts';
import { ThemeMenu } from './theme-menu/index.ts';
import { Checking } from './checking/index.ts';
import { SignIn } from './sign-in/index.ts';

export function Body(
  self: ViewPropsOf<typeof DeviceShape> & { readonly account: ReactNode },
) {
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
      return (
        <>
          <div className="fixed top-[max(0.75rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))] flex items-center gap-1">
            <ThemeMenu />
            <AccountMenu
              active={self.state.active}
              others={self.state.others}
              busy={self.state.busy}
              switching={switchingOf(self.state)}
              failed={self.state.failed}
              onSwitch={(id) => send({ _tag: 'AccountChosen', id })}
              onAdd={() => send({ _tag: 'GoogleChosen' })}
              onSignOut={() => send({ _tag: 'SignOutChosen' })}
              onSignOutAll={() => send({ _tag: 'SignOutAllChosen' })}
            />
          </div>
          {self.account}
        </>
      );
  }
}
