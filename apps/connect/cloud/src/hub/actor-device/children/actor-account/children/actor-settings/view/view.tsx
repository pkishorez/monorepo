import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { Section, type SettingsShape } from '../logic/shared/index.ts';
import { AccountPanel } from './account-panel.tsx';

const GUTTER_CLASS =
  'pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] @3xl/page:px-8';

const isSection = (value: unknown): value is Section =>
  Section.literals.some((section) => section === value);

export function Body(
  self: ViewPropsOf<typeof SettingsShape> & {
    readonly plugins: ReactNode;
    readonly mcp: ReactNode;
    readonly thisDevice: ReactNode;
  },
) {
  return (
    <Page
      header={
        <Header>
          <HeaderTitle>Settings</HeaderTitle>
        </Header>
      }
      contentClassName="flex min-h-full flex-col px-0 @3xl/page:px-0"
    >
      <Tabs
        value={self.model.section}
        onValueChange={(section) =>
          isSection(section) && self.send({ _tag: 'SectionChosen', section })
        }
        className="grow gap-2"
      >
        <div className={GUTTER_CLASS}>
          <TabsList
            variant="pill"
            aria-label="Settings"
            className="flex w-full"
          >
            <TabsTab value="apps">Apps</TabsTab>
            <TabsTab value="mcp">MCP</TabsTab>
            <TabsTab value="account">Account</TabsTab>
            <TabsTab value="device">Device</TabsTab>
          </TabsList>
        </div>
        <TabsPanels className="grow">
          <TabsPanel value="apps" className={`pt-2 ${GUTTER_CLASS}`}>
            {self.plugins}
          </TabsPanel>
          <TabsPanel value="mcp" className={`pt-2 ${GUTTER_CLASS}`}>
            {self.mcp}
          </TabsPanel>
          <TabsPanel value="account" className={`pt-2 ${GUTTER_CLASS}`}>
            <AccountPanel self={self} />
          </TabsPanel>
          <TabsPanel value="device" className={`pt-2 ${GUTTER_CLASS}`}>
            {self.thisDevice}
          </TabsPanel>
        </TabsPanels>
      </Tabs>
    </Page>
  );
}
