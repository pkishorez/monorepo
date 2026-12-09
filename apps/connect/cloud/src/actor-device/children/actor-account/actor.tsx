import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  PluginPage,
  PluginPageView,
} from './children/actor-plugin-page/index.ts';
import { Version, VersionView } from './children/actor-version/index.ts';
import {
  AccountShape,
  connectedUpdates,
  init,
  loadingUpdates,
  onboardingUpdates,
  pageKeysOf,
  pageOf,
  pageTitleOf,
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
    Connected: {
      on: connectedUpdates,
      children: {
        pages: Actor.child(PluginPage, {
          each: (self) => pageKeysOf(self),
          input: (self, key) => pageOf(self, key),
          props: (self, key) => ({ title: pageTitleOf(self, key) }),
        }),
        version: Actor.child(Version, {}),
      },
    },
  },
});

export const AccountView = View.make(Account, (self) => (
  <Body
    {...self}
    pages={
      self._tag === 'Connected'
        ? self.children.pages.map((page) => ({
            key: page.key,
            view: <PluginPageView key={page.address} instance={page} />,
          }))
        : []
    }
    version={
      self._tag === 'Connected' ? (
        <VersionView instance={self.children.version} />
      ) : null
    }
  />
));
