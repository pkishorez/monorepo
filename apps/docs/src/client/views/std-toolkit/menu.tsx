import { MenuIcon, XIcon } from 'lucide-react';
import { Mark } from '@kestack/brand/react';
import { Router } from '@kestack/kabuki/react/routing';
import {
  SidebarClose,
  SidebarGroup,
  SidebarHeader,
  SidebarLink,
  SidebarPanel,
  SidebarSection,
  SidebarTrigger,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { ThemePicker } from '@kestack/web-platform/ui/blocks/theme-picker';
import { Button } from '@kestack/web-platform/ui/components/button';
import { routes } from '../../../routes.ts';
import { SOURCE, Theme } from '../shared/frame/index.ts';
import { bigPicture } from './big-picture/index.ts';
import { LATER } from './later.ts';

export function MenuButton() {
  return (
    <SidebarTrigger
      aria-label="Open menu"
      render={<Button variant="ghost" size="icon" />}
    >
      <MenuIcon aria-hidden />
    </SidebarTrigger>
  );
}

export function Menu() {
  const { route } = Router.useRouter<typeof routes>();
  const { theme, setTheme } = Theme.useTheme();
  const page = route?._tag === 'StdToolkit' ? route.child : undefined;
  return (
    <SidebarPanel
      aria-label="Menu"
      className="md:w-64 md:shrink-0 md:border-r-(length:--hairline) md:border-border"
    >
      <SidebarHeader
        end={
          <SidebarClose
            aria-label="Close menu"
            className="md:hidden"
            render={<Button variant="ghost" size="icon" />}
          >
            <XIcon aria-hidden />
          </SidebarClose>
        }
      >
        <Router.Link
          to={routes.Factory()}
          className="inline-flex items-center gap-2.5 rounded-control"
        >
          <Mark id="stack" className="size-6" />
          kestack
        </Router.Link>
      </SidebarHeader>
      <nav
        aria-label="std-toolkit"
        data-sidebar-scroll
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-2 pb-6"
      >
        <SidebarSection title="std-toolkit">
          <SidebarGroup>
            <SidebarLink
              current={page === null}
              render={<Router.Link to={routes.StdToolkit()} />}
            >
              Overview
            </SidebarLink>
          </SidebarGroup>
          <SidebarGroup title="Big picture">
            {bigPicture.map(({ id, name }) => (
              <SidebarLink
                key={id}
                current={page?.params.topic === id}
                render={
                  <Router.Link to={routes.StdToolkit.Topic({ topic: id })} />
                }
              >
                {name}
              </SidebarLink>
            ))}
          </SidebarGroup>
          {LATER.map(({ name }) => (
            <SidebarGroup key={name} title={`${name} · to do`} />
          ))}
        </SidebarSection>
      </nav>
      <div className="flex items-center justify-between px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <Button
          variant="ghost"
          render={<a href={SOURCE} target="_blank" rel="noreferrer" />}
        >
          GitHub
        </Button>
        <ThemePicker value={theme} onValueChange={setTheme} />
      </div>
    </SidebarPanel>
  );
}
