import { View } from '@kestack/kabuki/react';
import {
  AccountShape,
  init,
  loadingUpdates,
  onboardingUpdates,
  unreachableUpdates,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Account = AccountShape.build({
  init,
  on: updates,
  workers,
  states: {
    Loading: { on: loadingUpdates },
    Onboarding: { on: onboardingUpdates },
    Unreachable: { on: unreachableUpdates },
  },
});

export const AccountView = View.make(Account, (self) => <Body {...self} />);
