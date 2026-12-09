import type { ComponentProps, ReactNode } from 'react';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { Router, useRouter } from '@kestack/kabuki/routing';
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
import { ShellUpdate } from '@kestack/web-platform/shell';
import { PanelLeftIcon, type LucideIcon } from 'lucide-react';
import shell from '../../../shell.config.ts';
import { router, type Place } from '../../shared/pages/index.ts';
import { ICONS } from './icons.ts';
import { ThemeToggle } from './theme-toggle.tsx';

/*
 * The app's frame: a sidebar with a section for each group of pages and
 * the Account at its foot: beside the page from 768px, past a hairline,
 * and below it a drawer, opened by the header's button or a swipe right,
 * that opens on the Sidebar's `stage`: the page steps back as it opens.
 * Every page is a `Screen`: a Page whose header has the sidebar's
 * button, the title and the theme toggle, and inside an app older than
 * the site needs, a note to update it.
 */

interface Item {
  readonly place: Place;
  readonly label: string;
  readonly to: ComponentProps<typeof Router.Link>['to'];
  /** The one platform it works on, for a page that works on one only. */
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
        to: router.Overview(),
      },
      {
        place: 'SelfTest',
        label: 'Self-test',
        to: router.SelfTest(),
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
        to: router.Downloads(),
      },
      { place: 'Sync', label: 'Sync', to: router.Sync() },
    ],
  },
  {
    id: 'device',
    label: 'Device',
    items: [
      {
        place: 'Haptics',
        label: 'Haptics',
        to: router.Haptics(),
      },
      {
        place: 'Location',
        label: 'Location',
        to: router.Location(),
      },
      {
        place: 'Notifications',
        label: 'Notifications',
        to: router.Notifications(),
      },
      { place: 'Share', label: 'Share', to: router.Share() },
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
        to: router.DeskIsland(),
      },
      {
        place: 'LiveActivity',
        label: 'Live Activity',
        hint: 'iOS',
        to: router.LiveActivity(),
      },
      {
        place: 'LiveUpdate',
        label: 'Live Update',
        hint: 'Android',
        to: router.LiveUpdate(),
      },
    ],
  },
  {
    id: 'account',
    label: 'Account',
    items: [
      {
        place: 'Auth',
        label: 'Sign-in',
        to: router.Auth(),
      },
    ],
  },
];

export function Shell({
  account,
  children,
}: {
  /** The Account Switcher's avatar, at the sidebar's foot. */
  readonly account: ReactNode;
  readonly children: ReactNode;
}) {
  const { route } = useRouter<typeof router.route.Type>();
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
                          current={route._tag === item.place}
                          render={<Router.Link to={item.to} />}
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

/** A page's icon, beside its name in the sidebar. */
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

/** The app's mark, as its icon draws it: two arrows passing, one up and one down. */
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

/**
 * One page in the frame. A header bar with the sidebar's button and the
 * theme, roomy enough to breathe, whose small title fades in only once the
 * page has scrolled under it; then the page's own heading, large, with its
 * icon, a line under it, and what it says of this device; then the page.
 */
export function Screen({
  title,
  subtitle,
  icon: Icon,
  status,
  children,
}: {
  readonly title: string;
  readonly subtitle?: string;
  readonly icon?: LucideIcon;
  /** What the page says of this device, under its heading. */
  readonly status?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <Page
      header={
        <Header className="[&>div]:h-14 [&>div]:px-2 md:[&>div]:px-4">
          <SidebarTrigger
            aria-label="Open menu"
            className="md:hidden"
            render={<Button variant="ghost" size="icon" />}
          >
            <PanelLeftIcon aria-hidden />
          </SidebarTrigger>
          <HeaderTitle className="opacity-0 transition-opacity duration-200 ease-out md:pl-1 [[data-under]_&]:opacity-100">
            {title}
          </HeaderTitle>
          <HeaderActions>
            <ThemeToggle />
          </HeaderActions>
        </Header>
      }
    >
      <ShellUpdate shell={shell} />
      <div className="space-y-8 pt-2 pb-4 sm:pt-6">
        <header className="space-y-4">
          {Icon !== undefined && (
            <span className="grid size-11 place-items-center rounded-2xl bg-card text-foreground shadow-card">
              <Icon aria-hidden className="size-5" strokeWidth={1.75} />
            </span>
          )}
          <div className="space-y-1.5">
            <h1 className="text-screen font-semibold tracking-tight text-balance">
              {title}
            </h1>
            {subtitle !== undefined && (
              <p className="text-body text-pretty text-muted-foreground">
                {subtitle}
              </p>
            )}
          </div>
          {status}
        </header>
        {children}
      </div>
    </Page>
  );
}
