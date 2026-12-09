import {
  useEffect,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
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
  type SidebarEffect,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { ShellUpdate } from '@kestack/web-platform/shell';
import { PanelLeftIcon } from 'lucide-react';
import shell from '../../../shell.config.ts';
import { router, type Place } from '../../shared/pages/index.ts';
import { ThemeToggle } from './theme-toggle.tsx';

/*
 * The app's frame: a sidebar with a section for each group of pages and
 * the Account at its foot: beside the page from 768px, past a hairline,
 * and below it a drawer, opened by the header's button or a swipe right,
 * that opens in whichever of the Sidebar's effects is picked at its foot.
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
  const [effect, setEffect] = useDrawerEffect();
  return (
    <GestureProvider>
      <GestureZone className="h-dvh">
        <Sidebar effect={effect}>
          <div className="flex h-dvh overflow-hidden bg-background">
            <SidebarPanel
              aria-label="Hybrid"
              className="md:w-64 md:shrink-0 md:border-r-(length:--hairline) md:border-border"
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
                        >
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
              <div className="shrink-0 space-y-2 px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)]">
                <SegmentedControl
                  aria-label="How the drawer opens"
                  value={effect}
                  onValueChange={(value) => setEffect(value as SidebarEffect)}
                  className="w-full md:hidden"
                >
                  {EFFECTS.map((each) => (
                    <SegmentedControlItem key={each} value={each}>
                      {each[0]!.toUpperCase() + each.slice(1)}
                    </SegmentedControlItem>
                  ))}
                </SegmentedControl>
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

const EFFECTS: ReadonlyArray<SidebarEffect> = [
  'overlay',
  'push',
  'reveal',
  'scale',
  'door',
];

const EFFECT_KEY = 'hybrid-drawer-effect';

/**
 * How the drawer opens on a phone, picked at the drawer's foot to try each
 * one, and kept in this browser. Until it is read the drawer is shut, so
 * the default showing first never flashes.
 */
function useDrawerEffect(): readonly [
  SidebarEffect,
  (effect: SidebarEffect) => void,
] {
  const [effect, setEffect] = useState<SidebarEffect>('overlay');
  useEffect(() => {
    try {
      const kept = localStorage.getItem(EFFECT_KEY);
      if (EFFECTS.includes(kept as SidebarEffect))
        setEffect(kept as SidebarEffect);
    } catch {}
  }, []);
  const pick = (next: SidebarEffect) => {
    setEffect(next);
    try {
      localStorage.setItem(EFFECT_KEY, next);
    } catch {}
  };
  return [effect, pick];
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

/** One page in the frame: its title, a line under it, and its content. */
export function Screen({
  title,
  subtitle,
  children,
}: {
  readonly title: string;
  readonly subtitle?: string;
  readonly children: ReactNode;
}) {
  return (
    <Page
      header={
        <Header>
          <SidebarTrigger
            aria-label="Open menu"
            className="md:hidden"
            render={<Button variant="ghost" size="icon" />}
          >
            <PanelLeftIcon aria-hidden />
          </SidebarTrigger>
          <HeaderTitle
            {...(subtitle === undefined ? {} : { subtitle })}
            className="md:pl-3"
          >
            {title}
          </HeaderTitle>
          <HeaderActions>
            <ThemeToggle />
          </HeaderActions>
        </Header>
      }
    >
      <ShellUpdate shell={shell} />
      {children}
    </Page>
  );
}
