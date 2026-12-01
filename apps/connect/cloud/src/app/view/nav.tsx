import { Router } from '@kestack/kabuki/routing';
import { HouseIcon, MonitorIcon } from 'lucide-react';
import {
  ShellAccount,
  ShellHeader,
  ShellLink,
  ShellSection,
} from '@kestack/web-platform/ui/blocks/shell';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { type Nav, router } from '../logic/shared/index.ts';
import { PluginIcon } from './shared/index.ts';

export function AppNav({ nav }: { readonly nav: Nav }) {
  return (
    <>
      <ShellHeader>Connect</ShellHeader>
      <ShellLink
        icon={<HouseIcon aria-hidden />}
        current={nav.home}
        render={<Router.Link to={router.Home()} />}
      >
        Overview
      </ShellLink>
      <ShellSection title="Plugins">
        {nav.plugins.map((plugin) => (
          <ShellLink
            key={plugin.plugin}
            icon={<PluginIcon plugin={plugin.plugin} />}
            badge={
              plugin.tone && <StatusDot tone={plugin.tone} stale={nav.stale} />
            }
            current={plugin.current}
            render={
              <Router.Link to={router.Plugin({ plugin: plugin.plugin })} />
            }
          >
            {plugin.title}
          </ShellLink>
        ))}
      </ShellSection>
      {nav.computers.length > 0 && (
        <ShellSection title="Computers">
          {nav.computers.map((computer) => (
            <ShellLink
              key={computer.id}
              icon={<MonitorIcon aria-hidden />}
              badge={<StatusDot tone={computer.tone} stale={nav.stale} />}
              current={computer.current}
              render={<Router.Link to={router.Computer({ id: computer.id })} />}
            >
              {computer.name}
            </ShellLink>
          ))}
        </ShellSection>
      )}
      <ShellAccount
        initial={nav.account.initial}
        name={nav.account.name}
        current={nav.account.current}
        render={<Router.Link to={router.Settings()} />}
      />
    </>
  );
}
