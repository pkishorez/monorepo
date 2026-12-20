import type { ReactElement, ReactNode } from 'react';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { Router } from '@kestack/kabuki/react/routing';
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
import { Button } from '@kestack/web-platform/ui/components/button';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { ShellUpdate } from '@kestack/web-platform/shell';
import { PanelLeftIcon } from 'lucide-react';
import config from '../../../../app.config.ts';
import { routes, type Place } from '../../../pages/index.ts';
import { ICONS } from './icons.ts';
import { ThemeToggle } from './theme-toggle.tsx';

interface Item {
  readonly place: Place;
  readonly label: string;
  readonly to: typeof routes.schema.Type;
  readonly hint?: string;
}

interface Group {
  readonly id: string;
  readonly label: string;
  readonly items: ReadonlyArray<Item>;
}

export const GROUPS: ReadonlyArray<Group> = [
  {
    id: 'home',
    label: 'Home',
    items: [
      {
        place: 'Overview',
        label: 'Overview',
        to: routes.Overview(),
      },
      {
        place: 'SelfTest',
        label: 'Self-test',
        to: routes.SelfTest(),
      },
    ],
  },
  {
    id: 'background',
    label: 'Background',
    items: [
      {
        place: 'Downloads',
        label: 'Downloads',
        to: routes.Downloads(),
      },
      {
        place: 'LiveStatus',
        label: 'Live Status',
        to: routes.LiveStatus(),
      },
      { place: 'Sync', label: 'Sync', to: routes.Sync() },
    ],
  },
  {
    id: 'device',
    label: 'Device',
    items: [
      {
        place: 'Haptics',
        label: 'Haptics',
        to: routes.Haptics(),
      },
      {
        place: 'Location',
        label: 'Location',
        to: routes.Location(),
      },
      {
        place: 'Notifications',
        label: 'Notifications',
        to: routes.Notifications(),
      },
      { place: 'Share', label: 'Share', to: routes.Share() },
    ],
  },
  {
    id: 'device-only',
    label: 'This device only',
    items: [
      {
        place: 'DeskIsland',
        label: 'Desk Island',
        hint: 'Desktop',
        to: routes.DeskIsland(),
      },
      {
        place: 'LiveActivity',
        label: 'Live Activity',
        hint: 'iOS',
        to: routes.LiveActivity(),
      },
      {
        place: 'LiveUpdate',
        label: 'Live Update',
        hint: 'Android',
        to: routes.LiveUpdate(),
      },
    ],
  },
  {
    id: 'account',
    label: 'Account',
    items: [
      {
        place: 'Updates',
        label: 'Updates',
        to: routes.Updates(),
      },
      {
        place: 'Auth',
        label: 'Sign-in',
        to: routes.Auth(),
      },
    ],
  },
];

export function Shell({
  account,
  children,
}: {
  readonly account: ReactNode;
  readonly children: ReactNode;
}) {
  const { route } = Router.useRouter<typeof routes>();
  return (
    <Frame
      current={route?._tag ?? null}
      link={(item) => <Router.Link to={item.to} />}
      account={account}
    >
      {children}
    </Frame>
  );
}

export function Loading() {
  return (
    <Frame
      current={null}
      link={(item) => <a href={routes.path(item.to)} />}
      account={<div className="size-11" />}
    >
      <Page
        header={
          <Bar
            title={
              <div className="flex-1 pl-3 md:pl-1">
                <Skeleton className="h-5 w-32" />
              </div>
            }
            actions={<div className="size-control" />}
          />
        }
      >
        <div aria-busy="true" className="space-y-8 pt-2 pb-4 sm:pt-4">
          <Skeleton className="h-5 w-full max-w-md" />
          <div className="space-y-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-24 w-full" />
          </div>
          <div className="space-y-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-40 w-full" />
          </div>
        </div>
      </Page>
    </Frame>
  );
}

function Frame({
  current,
  link,
  account,
  children,
}: {
  readonly current: Place | null;
  readonly link: (item: Item) => ReactElement;
  readonly account: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <GestureProvider>
      <GestureZone className="h-dvh">
        <Sidebar effect="stage" width={336}>
          <div className="flex h-dvh overflow-hidden bg-background">
            <SidebarPanel
              aria-label="Hybrid"
              className="md:w-72 md:shrink-0 md:border-r-(length:--hairline) md:border-border"
            >
              <SidebarHeader>
                <span className="flex items-center gap-2.5">
                  <Mark />
                  Hybrid
                </span>
              </SidebarHeader>
              <div
                data-sidebar-scroll
                className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-2 pt-2 pb-6"
              >
                {GROUPS.map((group) => (
                  <SidebarSection key={group.id} title={group.label}>
                    <SidebarGroup>
                      {group.items.map((item) => (
                        <SidebarLink
                          key={item.place}
                          current={current === item.place}
                          render={link(item)}
                          className="gap-2.5"
                        >
                          <ItemIcon place={item.place} />
                          {item.label}
                          {item.hint !== undefined && (
                            <span className="ml-auto pl-3 text-caption text-muted-foreground/70">
                              {item.hint}
                            </span>
                          )}
                        </SidebarLink>
                      ))}
                    </SidebarGroup>
                  </SidebarSection>
                ))}
              </div>
              <div className="shrink-0 px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)]">
                {account}
              </div>
            </SidebarPanel>
            <SidebarContent className="flex-1">{children}</SidebarContent>
          </div>
        </Sidebar>
      </GestureZone>
    </GestureProvider>
  );
}

function Bar({
  title,
  actions,
}: {
  readonly title: ReactNode;
  readonly actions: ReactNode;
}) {
  return (
    <Header className="[&>div]:h-14 [&>div]:px-2 md:[&>div]:px-4">
      <SidebarTrigger
        aria-label="Open menu"
        className="md:hidden"
        render={<Button variant="ghost" size="icon" />}
      >
        <PanelLeftIcon aria-hidden />
      </SidebarTrigger>
      {title}
      <HeaderActions>{actions}</HeaderActions>
    </Header>
  );
}

function ItemIcon({ place }: { readonly place: Place }) {
  const Icon = ICONS[place];
  return (
    <Icon
      aria-hidden
      strokeWidth={1.75}
      className="size-4 shrink-0 text-muted-foreground [[aria-current=page]>&]:text-foreground"
    />
  );
}

function Mark() {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden
      className="size-6 shrink-0 rounded-md bg-foreground text-background"
    >
      <path
        d="M6 5v7M14 8v7M3.5 9.5 6 12l2.5-2.5M11.5 10.5 14 8l2.5 2.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

export function Screen({
  title,
  subtitle,
  status,
  fill = false,
  children,
}: {
  readonly title: string;
  readonly subtitle?: string;
  readonly status?: ReactNode;
  readonly fill?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <Page
      scroll={!fill}
      header={
        <Bar
          title={<HeaderTitle className="md:pl-1">{title}</HeaderTitle>}
          actions={<ThemeToggle />}
        />
      }
    >
      <ShellUpdate app={config} />
      {fill ? (
        children
      ) : (
        <div className="space-y-8 pt-2 pb-4 sm:pt-4">
          {(subtitle !== undefined || status !== undefined) && (
            <header className="space-y-3">
              {subtitle !== undefined && (
                <p className="text-body text-pretty text-muted-foreground">
                  {subtitle}
                </p>
              )}
              {status}
            </header>
          )}
          {children}
        </div>
      )}
    </Page>
  );
}
