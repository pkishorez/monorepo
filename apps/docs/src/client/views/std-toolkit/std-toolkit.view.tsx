import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { GestureZone } from '@kestack/use-gesture';
import {
  Sidebar,
  SidebarContent,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { StoryRoom } from '../shared/story/index.ts';
import { StdToolkit } from './actor.ts';
import { Contents } from './contents.tsx';
import { Menu } from './menu.tsx';

export default View.make(StdToolkit, () => (
  <StoryRoom>
    <GestureZone className="h-dvh">
      <Sidebar effect="stage">
        <div className="flex h-dvh overflow-hidden bg-background">
          <Menu />
          <SidebarContent className="flex-1">
            <Router.Outlet fallback={<Contents />} />
          </SidebarContent>
        </div>
      </Sidebar>
    </GestureZone>
  </StoryRoom>
));
