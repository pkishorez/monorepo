import { Layer } from 'effect';
import { PluginLinks } from '@kestack/connect/plugin/ui';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Replicas } from '@kestack/std-toolkit/replica';
import {
  AccountSwitcherLive,
  AccountSwitcherRail,
  CurrentAccount,
} from '@kestack/web-platform/recipes/account-switcher';
import { Account } from './capabilities/account/contract/index.ts';
import { accountLayer } from './capabilities/account/real/index.ts';
import { pluginLinksLayer } from './capabilities/plugin-links/real/index.ts';
import {
  CustomList,
  CustomListNestedView,
  CustomListView,
} from './children/actor-custom-list/index.ts';
import { ComputerPageLive, ComputerPageView } from './computer/page.tsx';
import {
  CustomPageLive,
  CustomPageView,
  CustomsPageLive,
} from './custom/page.tsx';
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
import {
  customOpenOf,
  Device,
  pluginLives,
  pluginReplicas,
  StartPage,
} from './logic/shared/index.ts';
import {
  SettingsNestedView,
  SettingsPageLive,
  SettingsPageView,
} from './settings/page.tsx';
import { StatusPageLive, StatusPageView } from './status/page.tsx';
import { Body } from './view/index.ts';
import { pluginNestedOf, pluginScreenOf } from './view/shared/index.ts';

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
    customList: Actor.child(CustomList, {
      props: (self) => ({ open: customOpenOf(self) }),
    }),
  },
  pages: {
    Start: StartPage.build({}),
    Computers: ComputersPageLive,
    Computer: ComputerPageLive,
    Status: StatusPageLive,
    Settings: SettingsPageLive,
    Customs: CustomsPageLive,
    Custom: CustomPageLive,
    ...pluginLives,
  },
  provides: {
    capabilities: [
      ...CurrentAccount.capabilities,
      Account,
      PluginLinks,
      ...pluginReplicas,
    ],
    layer: (self) =>
      Layer.mergeAll(
        CurrentAccount.layer,
        accountLayer(self),
        Replicas.layer(pluginReplicas).pipe(
          Layer.provideMerge(pluginLinksLayer(self)),
        ),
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
          (children.Customs && (
            <CustomListView instance={children.customList} />
          )) ??
          (children.Custom && <CustomPageView instance={children.Custom} />) ??
          pluginScreenOf(children)
        }
        pluginNested={pluginNestedOf(children)}
        settingsNested={
          children.Settings && (
            <SettingsNestedView instance={children.Settings} />
          )
        }
        customNested={<CustomListNestedView instance={children.customList} />}
        switcher={<AccountSwitcherRail instance={children.switcher} />}
      />
    </div>
  );
});
