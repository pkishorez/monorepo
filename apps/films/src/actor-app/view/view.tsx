import type { ReactNode } from 'react';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarLink,
  SidebarPanel,
  SidebarSection,
  SidebarTrigger,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { ThemePicker } from '@kestack/web-platform/ui/blocks/theme-picker';
import { Button } from '@kestack/web-platform/ui/components/button';
import { PanelLeftIcon } from 'lucide-react';
import { keptFilm, shelves } from '../../../films/library.ts';
import { useTheme } from '../../theme.ts';
import type { AppShape } from '../shape.ts';

export function Body({
  root,
  model,
  send,
  film,
}: ViewPropsOf<typeof AppShape> & { readonly film: ReactNode }) {
  const { theme, setTheme } = useTheme();
  return (
    <GestureProvider>
      <GestureZone className="h-dvh">
        <Sidebar effect="stage" width={300}>
          <div {...root} className="flex h-dvh overflow-hidden bg-background">
            <SidebarPanel
              aria-label="Films"
              className="md:w-60 md:shrink-0 md:border-r-(length:--hairline) md:border-border"
            >
              <SidebarHeader>Films</SidebarHeader>
              <div
                data-sidebar-scroll
                className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-2 pt-2 pb-6"
              >
                {shelves.map(({ title, films }) => (
                  <SidebarSection key={title} title={title}>
                    <SidebarGroup>
                      {films.map(({ name, score }) => (
                        <SidebarLink
                          key={name}
                          current={model.film === name}
                          render={
                            <button
                              type="button"
                              onClick={() =>
                                send({ _tag: 'FilmPicked', film: name })
                              }
                            />
                          }
                        >
                          {score.title}
                        </SidebarLink>
                      ))}
                    </SidebarGroup>
                  </SidebarSection>
                ))}
              </div>
            </SidebarPanel>
            <SidebarContent className="flex-1">
              <Page
                contentClassName="max-w-4xl"
                header={
                  <Header className="[&>div]:h-14 [&>div]:px-2 md:[&>div]:px-4">
                    <SidebarTrigger
                      aria-label="Open the list of films"
                      className="md:hidden"
                      render={<Button variant="ghost" size="icon" />}
                    >
                      <PanelLeftIcon aria-hidden />
                    </SidebarTrigger>
                    <HeaderTitle className="md:pl-1">
                      {keptFilm(model.film).score.title}
                    </HeaderTitle>
                    <HeaderActions>
                      <ThemePicker
                        value={theme}
                        onValueChange={setTheme}
                        themes={['light', 'dark']}
                      />
                    </HeaderActions>
                  </Header>
                }
              >
                {film}
              </Page>
            </SidebarContent>
          </div>
        </Sidebar>
      </GestureZone>
    </GestureProvider>
  );
}
