import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  AccountSwitcherLive,
  AccountSwitcherView,
} from '@kestack/web-platform/recipes/account-switcher';
import { readSaved } from '../../logic/shared/index.ts';
import { data, init, SettingsShape, updates } from './logic/index.ts';
import { Body, Sections } from './view/index.ts';

export const Settings = SettingsShape.build({
  init,
  on: updates,
  data: { saved: readSaved, storage: data.storage },
  children: {
    switcher: Actor.child(AccountSwitcherLive, {
      input: () => ({ maxAccounts: 5 }),
    }),
  },
});

export const SettingsView = View.make(Settings, (self) => (
  <Body
    {...self}
    switcher={<AccountSwitcherView instance={self.children.switcher} />}
  />
));

export const SettingsNestedView = View.make(Settings, (self) => (
  <Sections {...self} />
));
