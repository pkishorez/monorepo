import { Layer } from 'effect';
import { PluginLinks } from '@kestack/connect/plugin/ui';
import { View } from '@kestack/kabuki/react';
import { Replicas } from '@kestack/std-toolkit/replica';
import { Page } from '@kestack/kabuki/routing';
import { CurrentAccount } from '@kestack/web-platform/recipes/account-switcher';
import { Account } from './capabilities/account/contract/index.ts';
import { accountLayer } from './capabilities/account/real/index.ts';
import { pluginLinksLayer } from './capabilities/plugin-links/real/index.ts';
import { ComputerPageLive, ComputerPageView } from './computer/page.tsx';
import { HomePageLive, HomePageView } from './home/page.tsx';
import { data, init, updates, workers } from './logic/index.ts';
import {
  besideOf,
  Device,
  navOf,
  pluginLives,
  pluginReplicas,
} from './logic/shared/index.ts';
import { SettingsPageLive, SettingsPageView } from './settings/page.tsx';
import { StatusPageLive, StatusPageView } from './status/page.tsx';
import { Body } from './view/index.ts';
import { pluginEmptyOf, pluginScreenOf } from './view/shared/index.ts';

export { router } from './logic/shared/index.ts';
export { Theme } from './view/shared/index.ts';

export const DeviceLive = Device.build({
  init,
  on: updates,
  workers,
  data,
  pages: {
    Home: HomePageLive,
    Computer: ComputerPageLive,
    Status: StatusPageLive,
    Settings: SettingsPageLive,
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
  const { root, props, children } = self;
  const screen = (pages: Partial<typeof children>) =>
    (pages.Home && <HomePageView instance={pages.Home} />) ??
    (pages.Computer && <ComputerPageView instance={pages.Computer} />) ??
    (pages.Status && <StatusPageView instance={pages.Status} />) ??
    (pages.Settings && <SettingsPageView instance={pages.Settings} />) ??
    pluginScreenOf(pages);
  return (
    <div {...root}>
      <Body
        top={screen(children)}
        below={props.route.below ? screen(Page.below(children)) : null}
        notFound={props.route.notFound}
        nav={navOf(self)}
        beside={besideOf(self)}
        empty={pluginEmptyOf(props.route.page?._tag)}
      />
    </div>
  );
});
