import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Computers, ComputersView } from './children/actor-computers/index.ts';
import { PluginTab, PluginTabView } from './children/actor-plugin-tab/index.ts';
import { Settings, SettingsView } from './children/actor-settings/index.ts';
import {
  AccountShape,
  computersPropsOf,
  COMPUTERS_TAB,
  data,
  init,
  isListed,
  LastTab,
  ListedComputers,
  ListedPlugins,
  settingsPropsOf,
  tabInputOf,
  tabKeysOf,
  tabPropsOf,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Account = AccountShape.build({
  init,
  on: updates,
  workers,
  data: {
    computers: ListedComputers.follow(({ model }) => ({ account: model.id })),
    plugins: ListedPlugins.follow(({ model }) => ({ account: model.id })),
    tab: LastTab.follow(({ model }) => ({ account: model.id })),
    ...data,
  },
  children: {
    computers: Actor.child(Computers, {
      while: isListed,
      input: ({ model }) => ({ account: model.id }),
      props: computersPropsOf,
    }),
    tabs: Actor.child(PluginTab, {
      each: tabKeysOf,
      input: tabInputOf,
      props: tabPropsOf,
      emits: {
        ComputersChosen: () => ({ _tag: 'TabChosen', tab: COMPUTERS_TAB }),
        Filled: ({ fills }, tab) => ({ _tag: 'TabFilled', tab, fills }),
        SettingsAsked: () => ({ _tag: 'ComputerSettingsAsked' }),
        LinkTaken: ({ id }) => ({ _tag: 'LinkTaken', link: id }),
      },
    }),
    settings: Actor.child(Settings, {
      while: isListed,
      input: ({ model }) => ({ account: model.id }),
      props: settingsPropsOf,
      emits: {
        AccountChosen: ({ id }) => ({ _tag: 'AccountChosen', id }),
        GoogleChosen: () => ({ _tag: 'GoogleChosen' }),
        SignOutChosen: () => ({ _tag: 'SignOutChosen' }),
        SignOutAllChosen: () => ({ _tag: 'SignOutAllChosen' }),
      },
    }),
  },
});

export const AccountView = View.make(Account, (self) => (
  <Body
    {...self}
    computers={
      self.children.computers ? (
        <ComputersView instance={self.children.computers} />
      ) : null
    }
    tabs={self.children.tabs.map((tab) => ({
      key: tab.key,
      view: <PluginTabView key={tab.address} instance={tab} />,
    }))}
    settings={
      self.children.settings ? (
        <SettingsView instance={self.children.settings} />
      ) : null
    }
  />
));
