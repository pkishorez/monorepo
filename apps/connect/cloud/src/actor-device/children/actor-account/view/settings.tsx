import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import {
  type AccountShape,
  APP_TAB,
  COMPUTERS_TAB,
  isSettingsTab,
  pluginReleasesOf,
  settingsTabOf,
} from '../logic/shared/index.ts';
import { AppPanel } from './app/index.ts';
import { ComputersPanel, ConnectButton } from './computers/index.ts';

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
      title="Settings"
      end={
        <>
          {shown === COMPUTERS_TAB && <ConnectButton />}
          {menus}
        </>
      }
    >
      <Tabs
        value={shown}
        onValueChange={(tab) =>
          tab !== null &&
          isSettingsTab(tab) &&
          self.send({ _tag: 'TabChosen', tab })
        }
        className="gap-2"
      >
        <TabsList variant="pill" aria-label="Settings" className="flex w-full">
          <TabsTab value={COMPUTERS_TAB}>Computers</TabsTab>
          <TabsTab value={APP_TAB}>App</TabsTab>
        </TabsList>
        <TabsPanel value={COMPUTERS_TAB}>
          <ComputersPanel self={self} />
        </TabsPanel>
        <TabsPanel value={APP_TAB} className="pt-2">
          <AppPanel version={version} releases={pluginReleasesOf(self.state)} />
        </TabsPanel>
      </Tabs>
    </Page>
  );
}
