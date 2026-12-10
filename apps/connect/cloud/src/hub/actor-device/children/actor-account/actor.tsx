import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Computers, ComputersView } from './children/actor-computers/index.ts';
import { PluginTab, PluginTabView } from './children/actor-plugin-tab/index.ts';
import { Settings, SettingsView } from './children/actor-settings/index.ts';
import {
  AccountShape,
  COMPUTERS_TAB,
  init,
  listedUpdates,
  tabInputOf,
  tabKeysOf,
  tabPropsOf,
  updates,
  waitingUpdates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Account = AccountShape.build({
  init,
  on: updates,
  workers,
  states: {
    Loading: { on: waitingUpdates },
    Unreachable: { on: waitingUpdates },
    Listed: {
      on: listedUpdates,
      children: {
        computers: Actor.child(Computers, {
          input: ({ model }) => ({ account: model.id }),
          props: ({ state, props }) => ({
            computers: state.computers,
            stale: state.stale,
            email: props.active.email,
          }),
        }),
        tabs: Actor.child(PluginTab, {
          each: (self) => tabKeysOf(self),
          input: (self, key) => tabInputOf(self, key),
          props: (self, key) => tabPropsOf(self, key),
          emits: {
            ComputersChosen: () => ({
              _tag: 'TabChosen',
              tab: COMPUTERS_TAB,
            }),
          },
        }),
        settings: Actor.child(Settings, {
          input: ({ model }) => ({ account: model.id }),
          props: ({ state, props }) => ({
            ...props,
            computers: state.computers,
            plugins: state.plugins,
          }),
          emits: {
            AccountChosen: ({ id }) => ({ _tag: 'AccountChosen', id }),
            GoogleChosen: () => ({ _tag: 'GoogleChosen' }),
            SignOutChosen: () => ({ _tag: 'SignOutChosen' }),
            SignOutAllChosen: () => ({ _tag: 'SignOutAllChosen' }),
          },
        }),
      },
    },
  },
});

export const AccountView = View.make(Account, (self) => (
  <Body
    {...self}
    computers={
      self._tag === 'Listed' ? (
        <ComputersView instance={self.children.computers} />
      ) : null
    }
    tabs={
      self._tag === 'Listed'
        ? self.children.tabs.map((tab) => ({
            key: tab.key,
            view: <PluginTabView key={tab.address} instance={tab} />,
          }))
        : []
    }
    settings={
      self._tag === 'Listed' ? (
        <SettingsView instance={self.children.settings} />
      ) : null
    }
  />
));
