import { SettingsIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { TabShell, TabShellPanel, useTabShell } from './tab-shell/index.ts';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  type AccountShape,
  COMPUTERS_TAB,
  computersBadgeOf,
  currentTabOf,
  pluginTabsOf,
  settingsTabOf,
  stoppedTabOf,
} from '../logic/shared/index.ts';
import { Glyph } from './shared/index.ts';
import { Menus } from './menus.tsx';
import { NotRunning } from './not-running.tsx';
import { Settings } from './settings.tsx';
import type { PageView } from './view.tsx';

type Self = Extract<ViewPropsOf<typeof AccountShape>, { _tag: 'Connected' }>;

export function Connected({
  self,
  pages,
  version,
}: {
  readonly self: Self;
  readonly pages: ReadonlyArray<PageView>;
  readonly version: ReactNode;
}) {
  const { wide } = useTabShell();
  const tabs = pluginTabsOf(self.state);
  const current = currentTabOf(self);
  const settings = settingsTabOf(self);
  const computersBadge = computersBadgeOf(self.state);
  const choose = (tab: string) => self.send({ _tag: 'TabChosen', tab });
  return (
    <TabShell
      aria-label="Connect"
      current={current}
      onSelect={choose}
      foot={wide ? <Menus self={self} opens="beside" /> : undefined}
      tabs={[
        ...tabs.map((tab) => ({
          id: tab.id,
          label: tab.label,
          description: tab.description,
          icon: (
            <Glyph
              plugin={tab.plugin}
              title={tab.title}
              local={tab.computer !== null}
            />
          ),
          badge: tab.badge === null ? null : <StatusDot tone={tab.badge} />,
        })),
        {
          id: settings,
          label: 'Settings',
          icon: <SettingsIcon aria-hidden />,
          badge:
            computersBadge === null ? null : (
              <StatusDot tone={computersBadge} />
            ),
          end: true,
        },
      ]}
    >
      {pages.map((page) => {
        const stopped = stoppedTabOf(self.state, page.key);
        return (
          <TabShellPanel key={page.key} id={page.key}>
            {stopped === null ? (
              page.view
            ) : (
              <NotRunning
                tab={stopped}
                onChange={(change) =>
                  self.send({ _tag: 'ChangeChosen', change })
                }
                onComputers={() => choose(COMPUTERS_TAB)}
              />
            )}
          </TabShellPanel>
        );
      })}
      <TabShellPanel id={settings}>
        <Settings
          self={self}
          menus={wide ? null : <Menus self={self} />}
          version={version}
        />
      </TabShellPanel>
    </TabShell>
  );
}
