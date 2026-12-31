import type { ReactNode } from 'react';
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
        <div className="calm">
          <MenuPanel label="Packages">
            {GROUPS.map((group) => (
              <SidebarSection key={group.name} title={group.name}>
                <SidebarGroup>
                  {group.packages.map(({ name }) => (
                    <SidebarLink
                      key={name}
                      render={<Router.Link to={routes.Package({ name })} />}
                    >
                      {name}
                    </SidebarLink>
                  ))}
                </SidebarGroup>
              </SidebarSection>
            ))}
          </MenuPanel>
        </div>
      </Sidebar>
    </GestureZone>
  );
}
