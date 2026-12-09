import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import {
  type AccountShape,
  COMPUTERS_TAB,
  HUB_TAB,
  isSettingsTab,
  pluginVersionsOf,
  settingsTabOf,
} from '../logic/shared/index.ts';
import { HubPanel } from './hub/index.ts';
import { ComputersPanel, ConnectButton } from './computers/index.ts';

const GUTTER_CLASS =
  'pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] @3xl/page:px-8';

type Self = Extract<ViewPropsOf<typeof AccountShape>, { _tag: 'Connected' }>;

export function Settings({
  self,
  menus,
  version,
}: {
  readonly self: Self;
  readonly menus: ReactNode;
  readonly version: ReactNode;
}) {
  const shown = settingsTabOf(self);
  return (
    <Page
      header={
        <Header>
          <HeaderTitle>Settings</HeaderTitle>
          <HeaderActions>
            {shown === COMPUTERS_TAB && <ConnectButton />}
            {menus}
          </HeaderActions>
        </Header>
      }
      contentClassName="flex min-h-full flex-col px-0 @3xl/page:px-0"
    >
      <Tabs
        value={shown}
        onValueChange={(tab) =>
          tab !== null &&
          isSettingsTab(tab) &&
          self.send({ _tag: 'TabChosen', tab })
        }
        className="grow gap-2"
      >
        <div className={GUTTER_CLASS}>
          <TabsList
            variant="pill"
            aria-label="Settings"
            className="flex w-full"
          >
            <TabsTab value={COMPUTERS_TAB}>Computers</TabsTab>
            <TabsTab value={HUB_TAB}>Hub</TabsTab>
          </TabsList>
        </div>
        <TabsPanels className="grow">
          <TabsPanel value={COMPUTERS_TAB} className={GUTTER_CLASS}>
            <ComputersPanel self={self} />
          </TabsPanel>
          <TabsPanel value={HUB_TAB} className={`pt-2 ${GUTTER_CLASS}`}>
            <HubPanel build={version} versions={pluginVersionsOf(self.state)} />
          </TabsPanel>
        </TabsPanels>
      </Tabs>
    </Page>
  );
}
