import { MonitorSmartphoneIcon, SettingsIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  type AccountShape,
  COMPUTERS_TAB,
  currentTabOf,
  pluginTabsOf,
  SETTINGS_TAB,
} from '../logic/shared/index.ts';
import { Glyph } from './shared/index.ts';
import { TabShell, TabShellPanel } from './tab-shell/index.ts';

type Self = Extract<ViewPropsOf<typeof AccountShape>, { _tag: 'Listed' }>;

export interface TabView {
  readonly key: string;
  readonly view: ReactNode;
}

export function Listed({
  self,
  computers,
  tabs,
  settings,
}: {
  readonly self: Self;
  readonly computers: ReactNode;
  readonly tabs: ReadonlyArray<TabView>;
  readonly settings: ReactNode;
}) {
  const choose = (tab: string) => self.send({ _tag: 'TabChosen', tab });
  return (
    <TabShell
      aria-label="Connect"
      current={currentTabOf(self)}
      onSelect={choose}
      tabs={[
        {
          id: COMPUTERS_TAB,
          label: 'Computers',
          icon: <MonitorSmartphoneIcon aria-hidden />,
        },
        ...pluginTabsOf(self.state).map((tab) => ({
          id: tab.id,
          label: tab.title,
          icon: <Glyph plugin={tab.plugin} title={tab.title} />,
          badge: tab.badge === null ? null : <StatusDot tone={tab.badge} />,
        })),
        {
          id: SETTINGS_TAB,
          label: 'Settings',
          icon: <SettingsIcon aria-hidden />,
          end: true,
        },
      ]}
    >
      <TabShellPanel id={COMPUTERS_TAB}>{computers}</TabShellPanel>
      {tabs.map((tab) => (
        <TabShellPanel key={tab.key} id={tab.key}>
          {tab.view}
        </TabShellPanel>
      ))}
      <TabShellPanel id={SETTINGS_TAB}>{settings}</TabShellPanel>
    </TabShell>
  );
}
