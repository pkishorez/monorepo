import type { ReactNode } from 'react';
import { Mark } from '@kestack/brand/react';
import { Router } from '@kestack/kabuki/react/routing';
import { GestureZone } from '@kestack/use-gesture';
import {
  Sidebar,
  SidebarGroup,
  SidebarLink,
  SidebarSection,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { routes } from '../../../routes.ts';
import { MenuPanel } from '../shared/menu/index.ts';
import { GROUPS } from '../shared/packages/index.ts';

export function PackageDrawer({ children }: { readonly children: ReactNode }) {
  return (
    <GestureZone>
      <Sidebar breakpoint="none">
        {children}
        <MenuPanel label="Packages">
          {GROUPS.map((group) => (
            <SidebarSection key={group.name} title={group.name}>
              <SidebarGroup>
                {group.packages.map(({ name }) => (
                  <SidebarLink
                    key={name}
                    className="gap-2.5"
                    render={<Router.Link to={routes.Package({ name })} />}
                  >
                    <Mark id={name} className="size-5 shrink-0" />
                    {name}
                  </SidebarLink>
                ))}
              </SidebarGroup>
            </SidebarSection>
          ))}
        </MenuPanel>
      </Sidebar>
    </GestureZone>
  );
}
