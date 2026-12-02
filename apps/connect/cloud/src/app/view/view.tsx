import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { type Device, pickerOf, railOf } from '../logic/shared/index.ts';
import { Shell } from './shell.tsx';
import { Opening } from './opening.tsx';
import { SignIn } from './sign-in.tsx';

export function Body(
  self: ViewPropsOf<typeof Device> & {
    readonly page: ReactNode;
    readonly pluginNested: ReactNode;
    readonly settingsNested: ReactNode;
    readonly switcher: ReactNode;
  },
) {
  const { send } = self;
  switch (self._tag) {
    case 'Opening':
      return <Opening online={self.data.online.value} />;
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
        <Shell
          rail={railOf(self)}
          picker={pickerOf(self)}
          onPicked={(place) => send({ _tag: 'Picked', place })}
          page={self.page}
          notFound={self.props.route.notFound}
          pluginNested={self.pluginNested}
          settingsNested={self.settingsNested}
          switcher={self.switcher}
        />
      );
  }
}
