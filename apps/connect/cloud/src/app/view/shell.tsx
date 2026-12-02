import type { ReactNode } from 'react';
import { Router } from '@kestack/kabuki/routing';
import { BlocksIcon, MonitorIcon, SettingsIcon } from 'lucide-react';
import {
  AppShell,
  Page,
  type AppShellEntry,
} from '@kestack/web-platform/ui/blocks/app-shell';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  type Picker as PickerData,
  type Place,
  pluginRoute,
  type Rail,
  router,
} from '../logic/shared/index.ts';
import { ComputersNested } from './computers.tsx';
import { Picker } from './picker.tsx';
import { PluginIcon } from './shared/index.ts';

export function Shell({
  rail,
  page,
  notFound,
  pluginNested,
  settingsNested,
  customNested,
  switcher,
  picker,
  onPicked,
}: {
  readonly rail: Rail;
  readonly picker: PickerData;
  readonly onPicked: (place: Place) => void;
  readonly page: ReactNode;
  readonly notFound: string | null;
  readonly pluginNested: ReactNode;
  readonly settingsNested: ReactNode;
  readonly customNested: ReactNode;
  readonly switcher: ReactNode;
}) {
  const entries: ReadonlyArray<AppShellEntry> = [
    ...rail.plugins.map((plugin): AppShellEntry => ({
      id: plugin.plugin,
      label: plugin.title,
      icon: <PluginIcon plugin={plugin.plugin} />,
      link: <Router.Link to={pluginRoute(plugin.plugin)} />,
      badge: plugin.tone && <StatusDot tone={plugin.tone} stale={rail.stale} />,
      dimmed: !plugin.used,
      nested: () => pluginNested,
    })),
    {
      id: 'custom',
      label: 'Custom',
      icon: <BlocksIcon aria-hidden />,
      link: <Router.Link to={router.Customs()} />,
      nested: () => customNested,
    },
    {
      id: 'computers',
      label: 'Computers',
      icon: <MonitorIcon aria-hidden />,
      link: <Router.Link to={router.Computers()} />,
      end: true,
      nested: () => <ComputersNested panel={rail.computers} />,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <SettingsIcon aria-hidden />,
      link: <Router.Link to={router.Settings({ section: 'account' })} />,
      end: true,
      nested: () => settingsNested,
    },
  ];
  return (
    <AppShell
      aria-label="Connect"
      entries={entries}
      foot={switcher}
      current={rail.current}
    >
      {notFound === null ? page : <NotFound path={notFound} />}
      <Picker picker={picker} onPicked={onPicked} />
    </AppShell>
  );
}

function NotFound({ path }: { readonly path: string }) {
  return (
    <Page title="Not found">
      <p className="pt-2 text-body text-muted-foreground">
        Nothing at <span className="text-foreground">{path}</span>.{' '}
        <Router.Link
          to={router.Computers()}
          className="text-foreground underline underline-offset-4"
        >
          Go to Computers
        </Router.Link>
      </p>
    </Page>
  );
}
