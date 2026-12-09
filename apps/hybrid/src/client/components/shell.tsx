import type { ComponentProps, ReactNode } from 'react';
import { Router, useRouter } from '@kestack/kabuki/routing';
import {
  AppShell,
  Nested,
  NestedItem,
  Page,
  type AppShellEntry,
} from '@kestack/web-platform/ui/blocks/app-shell';
import { ShellUpdate } from '@kestack/web-platform/shell';
import {
  BellIcon,
  CloudDownloadIcon,
  HouseIcon,
  MapPinIcon,
  RefreshCwIcon,
  Share2Icon,
  SmartphoneIcon,
  UserRoundIcon,
  VibrateIcon,
  type LucideIcon,
} from 'lucide-react';
import shell from '../../../shell.config.ts';
import { router, type Place } from '../../shared/pages/index.ts';
import { ThemeToggle } from './theme-toggle.tsx';

/*
 * The app's frame: the App Shell, with a rail entry for each group of
 * pages and, in its panel, the group's pages; the Account at the rail's
 * foot. Every page is a `Screen`: the App Shell's Page with the theme
 * toggle at the bar's end, and inside an app older than the site needs,
 * a note to update it.
 */

interface Item {
  readonly place: Place;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly to: ComponentProps<typeof Router.Link>['to'];
}

interface Group {
  readonly id: string;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly end?: boolean;
  readonly items: ReadonlyArray<Item>;
}

export const GROUPS: ReadonlyArray<Group> = [
  {
    id: 'home',
    label: 'Home',
    icon: HouseIcon,
    items: [
      {
        place: 'Overview',
        label: 'Overview',
        icon: HouseIcon,
        to: router.Overview(),
      },
      {
        place: 'SelfTest',
        label: 'Self-test',
        icon: RefreshCwIcon,
        to: router.SelfTest(),
      },
    ],
  },
  {
    id: 'background',
    label: 'Background',
    icon: CloudDownloadIcon,
    items: [
      {
        place: 'Downloads',
        label: 'Downloads',
        icon: CloudDownloadIcon,
        to: router.Downloads(),
      },
      { place: 'Sync', label: 'Sync', icon: RefreshCwIcon, to: router.Sync() },
    ],
  },
  {
    id: 'device',
    label: 'Device',
    icon: SmartphoneIcon,
    items: [
      {
        place: 'Haptics',
        label: 'Haptics',
        icon: VibrateIcon,
        to: router.Haptics(),
      },
      {
        place: 'Location',
        label: 'Location',
        icon: MapPinIcon,
        to: router.Location(),
      },
      {
        place: 'Notifications',
        label: 'Notifications',
        icon: BellIcon,
        to: router.Notifications(),
      },
      { place: 'Share', label: 'Share', icon: Share2Icon, to: router.Share() },
    ],
  },
  {
    id: 'account',
    label: 'Account',
    icon: UserRoundIcon,
    end: true,
    items: [
      {
        place: 'Auth',
        label: 'Sign-in',
        icon: UserRoundIcon,
        to: router.Auth(),
      },
    ],
  },
];

const groupOf = (place: string): Group =>
  GROUPS.find((group) => group.items.some((item) => item.place === place)) ??
  GROUPS[0]!;

export function Shell({
  account,
  children,
}: {
  /** The Account Switcher's avatar, at the rail's foot. */
  readonly account: ReactNode;
  readonly children: ReactNode;
}) {
  const { route } = useRouter<typeof router.route.Type>();
  const entries: ReadonlyArray<AppShellEntry> = GROUPS.map((group) => ({
    id: group.id,
    label: group.label,
    icon: <group.icon aria-hidden />,
    link: <Router.Link to={group.items[0]!.to} />,
    ...(group.end === true ? { end: true } : {}),
    nested: () => (
      <Nested title={group.label}>
        {group.items.map((item) => (
          <NestedItem
            key={item.place}
            link={<Router.Link to={item.to} />}
            current={route._tag === item.place}
            start={<item.icon aria-hidden className="size-4" />}
          >
            {item.label}
          </NestedItem>
        ))}
      </Nested>
    ),
  }));
  return (
    <AppShell
      aria-label="Hybrid"
      entries={entries}
      current={groupOf(route._tag).id}
      foot={account}
      className="h-dvh"
    >
      {children}
    </AppShell>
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
      title={title}
      {...(subtitle === undefined ? {} : { subtitle })}
      end={<ThemeToggle />}
    >
      <ShellUpdate shell={shell} />
      {children}
    </Page>
  );
}
