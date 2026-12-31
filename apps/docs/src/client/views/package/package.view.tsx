import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { GestureZone } from '@kestack/use-gesture';
import {
  Sidebar,
  SidebarContent,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { PACKAGES } from '../shared/packages/index.ts';
import { StoryRoom } from '../shared/story/index.ts';
import { PackagePage } from './actor.ts';
import { PackageMenu } from './package-menu.tsx';
import { Overview } from './overview.tsx';

export default View.make(PackagePage, ({ props }) => {
  const shown = PACKAGES.find(({ name }) => name === props.name);
  return (
    <StoryRoom>
      <GestureZone className="h-dvh">
        <Sidebar effect="stage">
          <div className="flex h-dvh overflow-hidden bg-background">
            <PackageMenu name={props.name} />
            <SidebarContent className="flex-1">
              {shown ? (
                <Router.Outlet fallback={<Overview shown={shown} />} />
              ) : (
                <p className="p-6 text-lede">Nothing here.</p>
              )}
            </SidebarContent>
          </div>
        </Sidebar>
      </GestureZone>
    </StoryRoom>
  );
});
