import { Layer } from 'effect';
import { PluginLinks } from '@kestack/connect-plugin/ui';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  AccountSwitcherLive,
  AccountSwitcherRail,
  CurrentAccount,
} from '@kestack/web-platform/recipes/account-switcher';
import { Account } from './capabilities/account/contract/index.ts';
import { accountLayer } from './capabilities/account/real/index.ts';
import { pluginLinksLayer } from './capabilities/plugin-links/real/index.ts';
import { ComputerPageLive, ComputerPageView } from './computer/page.tsx';
import { ComputersPageLive, ComputersPageView } from './computers/page.tsx';
import {
  data,
  init,
  openingWorkers,
  signedInUpdates,
  signedInWorkers,
  signedOutUpdates,
  updates,
  workers,
} from './logic/index.ts';
import { Device, StartPage } from './logic/shared/index.ts';
import {
  PluginNestedView,
  PluginPageLive,
  PluginPageView,
} from './plugin-host/page.tsx';
import {
  SettingsNestedView,
  SettingsPageLive,
  SettingsPageView,
} from './settings/page.tsx';
import { StatusPageLive, StatusPageView } from './status/page.tsx';
import { Body } from './view/index.ts';

export { router } from './logic/shared/index.ts';
export { Theme } from './view/shared/index.ts';

export const DeviceLive = Device.build({
  init,
  on: updates,
  workers,
  data,
  states: {
    Opening: { workers: openingWorkers },
    SignedOut: { on: signedOutUpdates },
    SignedIn: { on: signedInUpdates, workers: signedInWorkers },
  },
  children: {
    switcher: Actor.child(AccountSwitcherLive, {
      input: () => ({ maxAccounts: 5 }),
    }),
  },
  pages: {
    Start: StartPage.build({}),
    Computers: ComputersPageLive,
    Computer: ComputerPageLive,
    Status: StatusPageLive,
    Settings: SettingsPageLive,
    Plugin: PluginPageLive,
  },
  provides: {
    capabilities: [...CurrentAccount.capabilities, Account, PluginLinks],
    layer: (self) =>
      Layer.mergeAll(
        CurrentAccount.layer,
        accountLayer(self),
        pluginLinksLayer(self),
      ),
  },
});

export const DeviceView = View.make(DeviceLive, (self) => {
  const { root, children } = self;
  return (
    <div {...root}>
      <Body
        {...self}
        page={
          (children.Computers && (
            <ComputersPageView instance={children.Computers} />
          )) ??
          (children.Computer && (
            <ComputerPageView instance={children.Computer} />
          )) ??
          (children.Status && <StatusPageView instance={children.Status} />) ??
          (children.Settings && (
            <SettingsPageView instance={children.Settings} />
          )) ??
          (children.Plugin && <PluginPageView instance={children.Plugin} />)
        }
        pluginNested={
          children.Plugin && <PluginNestedView instance={children.Plugin} />
        }
        settingsNested={
          children.Settings && (
            <SettingsNestedView instance={children.Settings} />
          )
        }
        switcher={<AccountSwitcherRail instance={children.switcher} />}
      />
    </div>
  );
});
