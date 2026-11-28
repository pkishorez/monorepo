import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  AccountSwitcherLive,
  AccountSwitcherView,
  CurrentAccount,
} from '@kestack/web-platform/recipes/account-switcher';
import { ComputersPageLive, ComputersPageView } from './computers/page.tsx';
import { HomePageLive, HomePageView } from './home/page.tsx';
import { Connect } from './logic/shared/index.ts';
import { PluginPageLive, PluginPageView } from './plugin/page.tsx';
import { Body } from './view.tsx';

export { router } from './logic/shared/index.ts';

export const ConnectLive = Connect.build({
  pages: {
    Home: HomePageLive,
    Computers: ComputersPageLive,
    Plugin: PluginPageLive,
  },
  provides: {
    capabilities: [...CurrentAccount.capabilities],
    layer: () => CurrentAccount.layer,
  },
  children: {
    account: Actor.child(AccountSwitcherLive, {
      input: () => ({ maxAccounts: 5 }),
    }),
  },
});

export const ConnectView = View.make(
  ConnectLive,
  ({ root, props, children }) => (
    <div {...root}>
      <Body
        account={<AccountSwitcherView instance={children.account} />}
        notFound={props.route.notFound}
        page={
          (children.Home && <HomePageView instance={children.Home} />) ??
          (children.Computers && (
            <ComputersPageView instance={children.Computers} />
          )) ??
          (children.Plugin && <PluginPageView instance={children.Plugin} />)
        }
      />
    </div>
  ),
);
