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

const COLUMN_CLASS =
  'mx-auto w-full max-w-3xl pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] @3xl/page:px-8';

const PANEL_CLASS = `${COLUMN_CLASS} pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))]`;

const isSection = (value: unknown): value is Section =>
  Section.literals.some((section) => section === value);

export function Body(
  self: ViewPropsOf<typeof SettingsShape> & {
    readonly plugins: ReactNode;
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
      scroll={false}
    >
      <Tabs
        fill
        value={self.model.section}
        onValueChange={(section) =>
          isSection(section) && self.send({ _tag: 'SectionChosen', section })
        }
        className="gap-2"
      >
        <div className={COLUMN_CLASS}>
          <TabsList
            variant="pill"
            aria-label="Settings"
            className="flex w-full"
          >
            <TabsTab value="apps">Apps</TabsTab>
            <TabsTab value="account">Account</TabsTab>
            <TabsTab value="device">Device</TabsTab>
          </TabsList>
        </div>
        <TabsPanels>
          <TabsPanel value="apps">
            <div className={PANEL_CLASS}>{self.plugins}</div>
          </TabsPanel>
          <TabsPanel value="account">
            <div className={PANEL_CLASS}>
              <AccountPanel self={self} />
            </div>
          </TabsPanel>
          <TabsPanel value="device">
            <div className={PANEL_CLASS}>{self.thisDevice}</div>
          </TabsPanel>
        </TabsPanels>
      </Tabs>
    </Page>
  );
}
