import type { ReactNode } from 'react';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { GestureZone } from '@kestack/use-gesture';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Sidebar,
  SidebarContent,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { BigPictureRoom } from '../shared/big-picture/index.ts';
import { PACKAGES } from '../shared/packages/index.ts';
import { PackagePage } from './actor.ts';
import { bigPictureFor, hasBigPicture } from './big-pictures.ts';
import { Landing } from '../shared/landing/index.ts';
import { PackageHeader } from './package-header.tsx';
import { PackageMenu } from './package-menu.tsx';
import { pitchFor } from './pitches.ts';

function Room({
  name,
  children,
}: {
  readonly name: string;
  readonly children: ReactNode;
}) {
  const picture = bigPictureFor(name);
  return picture ? (
    <BigPictureRoom picture={picture}>{children}</BigPictureRoom>
  ) : (
    children
  );
}

export default View.make(PackagePage, ({ props: { name } }) => {
  const shown = PACKAGES.find((one) => one.name === name);
  return (
    <Room name={name}>
      <GestureZone className="h-dvh">
        <Sidebar effect="stage">
          <div className="flex h-dvh overflow-hidden bg-background text-foreground">
            <PackageMenu name={name} />
            <SidebarContent className="flex-1">
              {shown ? (
                <Router.Outlet
                  fallback={
                    <Page
                      contentClassName="max-w-5xl"
                      header={<PackageHeader name={name} />}
                    >
                      <Landing
                        shown={shown}
                        pitch={pitchFor(name)}
                        hasBigPicture={hasBigPicture(name)}
                      />
                    </Page>
                  }
                />
              ) : (
                <p className="p-6 text-lede">Nothing here.</p>
              )}
            </SidebarContent>
          </div>
        </Sidebar>
      </GestureZone>
    </Room>
  );
});
