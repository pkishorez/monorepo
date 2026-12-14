import { MonitorSmartphoneIcon, SettingsIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  type AccountShape,
  COMPUTERS_TAB,
  currentTabOf,
  isFilled,
  linkAppsOf,
  type Listed as Listing,
  pluginTabsOf,
  unreadOf,
  SETTINGS_TAB,
  waitingLinkOf,
} from '../logic/shared/index.ts';
import { OpenIn } from './open-in.tsx';
import { Glyph } from './shared/index.ts';
import { TabShell, TabShellPanel } from './tab-shell/index.ts';

type Self = ViewPropsOf<typeof AccountShape>;

export interface TabView {
  readonly key: string;
  readonly view: ReactNode;
}

const badgeOf = (badge: 'busy' | 'failed' | null, unread: boolean) => {
  const tone = badge === 'failed' ? badge : unread ? 'ready' : badge;
  return tone === null ? null : (
    <>
      <StatusDot tone={tone} />
      {unread && <span className="sr-only">, needs you</span>}
    </>
  );
};

export function Listed({
  self,
  listing,
  computers,
  tabs,
  settings,
}: {
  readonly self: Self;
  readonly listing: Listing;
  readonly computers: ReactNode;
  readonly tabs: ReadonlyArray<TabView>;
  readonly settings: ReactNode;
}) {
  const choose = (tab: string) => self.send({ _tag: 'TabChosen', tab });
  return (
    <TabShell
      aria-label="Connect"
      current={currentTabOf(self)}
      filled={isFilled(self)}
      onSelect={choose}
      tabs={[
        {
          id: COMPUTERS_TAB,
          label: 'Computers',
          icon: <MonitorSmartphoneIcon aria-hidden />,
        },
        ...pluginTabsOf(listing).map((tab) => ({
          id: tab.id,
          label: tab.title,
          icon: <Glyph plugin={tab.plugin} title={tab.title} />,
          badge: badgeOf(
            tab.badge,
            unreadOf(self.model, tab.plugin).length > 0,
          ),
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
        <TabShellPanel key={tab.key} id={tab.key} bleed>
          {tab.view}
        </TabShellPanel>
      ))}
      <TabShellPanel id={SETTINGS_TAB}>{settings}</TabShellPanel>
      <OpenIn
        link={waitingLinkOf(self)}
        apps={linkAppsOf(self)}
        onChoose={(link, plugin) =>
          self.send({ _tag: 'LinkAppChosen', link, plugin })
        }
        onPutOff={(link) => self.send({ _tag: 'LinkPutOff', link })}
      />
    </TabShell>
  );
}
