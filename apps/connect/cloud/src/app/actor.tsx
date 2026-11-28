import { Layer } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  AccountSwitcherLive,
  AccountSwitcherView,
  CurrentAccount,
} from '@kestack/web-platform/recipes/account-switcher';
import { Account } from './capabilities/account/contract/index.ts';
import { accountLayer } from './capabilities/account/real/index.ts';
import { ComputersPageLive, ComputersPageView } from './computers/page.tsx';
import { init, updates, workers } from './logic/index.ts';
import { Device } from './logic/shared/index.ts';
import { PluginPageLive, PluginPageView } from './plugin/page.tsx';
import { PluginsPageLive, PluginsPageView } from './plugins/page.tsx';
import { Body } from './view/index.ts';

export { router } from './logic/shared/index.ts';

export const DeviceLive = Device.build({
  init,
  on: updates,
  workers,
  pages: {
    Plugins: PluginsPageLive,
    Plugin: PluginPageLive,
    Computers: ComputersPageLive,
  },
  provides: {
    capabilities: [...CurrentAccount.capabilities, Account],
    layer: (self) => Layer.merge(CurrentAccount.layer, accountLayer(self)),
  },
  children: {
    account: Actor.child(AccountSwitcherLive, {
      input: () => ({ maxAccounts: 5 }),
    }),
  },
});

export const DeviceView = View.make(DeviceLive, ({ root, props, children }) => (
  <div {...root}>
    <Body
      account={<AccountSwitcherView instance={children.account} />}
      notFound={props.route.notFound}
      page={
        (children.Plugins && <PluginsPageView instance={children.Plugins} />) ??
        (children.Plugin && <PluginPageView instance={children.Plugin} />) ??
        (children.Computers && (
          <ComputersPageView instance={children.Computers} />
        ))
      }
    />
  </div>
));
