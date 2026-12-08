import type { ReactNode } from 'react';
import { Router } from '@kestack/kabuki/routing';
import { NestedItem } from '@kestack/web-platform/ui/blocks/app-shell';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import {
  CopyIcon,
  GlobeIcon,
  LogOutIcon,
  MailIcon,
  MoonIcon,
  SunIcon,
  UsersIcon,
} from 'lucide-react';
import { router } from '../../../logic/shared/index.ts';
import { Theme, ThemeToggle, Wordmark } from '../../../view/shared/index.ts';
import { initialOf, type Section, type Who } from '../logic/shared/index.ts';

const SECTIONS = [
  {
    section: 'Letters',
    to: router.Author(),
    icon: <MailIcon aria-hidden />,
  },
  {
    section: 'People',
    to: router.Author.People(),
    icon: <UsersIcon aria-hidden />,
  },
] as const;

const TAB_CLASS =
  'flex h-14 flex-col items-center justify-center gap-1 text-[0.6875rem] leading-none font-medium text-muted-foreground transition-colors duration-150 ease-out outline-none select-none touch-manipulation [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:text-foreground [&_svg]:size-5.5';

const pageOf = (handle: string) =>
  `${typeof location === 'undefined' ? '' : location.origin}/@${handle}`;

function PublicPage({ handle }: { readonly handle: string }) {
  const url = pageOf(handle);
  return (
    <section
      aria-label="Your public page"
      className="mx-2 flex flex-col gap-1 rounded-md bg-muted/60 py-2 pr-1 pl-3"
    >
      <span className="text-caption text-muted-foreground">
        Your public page
      </span>
      <div className="flex items-center gap-1">
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="min-w-0 flex-1 truncate text-label underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
        >
          @{handle}
        </a>
        <CopyButton
          size="icon-sm"
          text={url}
          label="Copy the link to your public page"
        />
      </div>
    </section>
  );
}

function Avatar({ who }: { readonly who: Who }) {
  return (
    <span
      aria-hidden
      className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-label text-foreground"
    >
      {initialOf(who)}
    </span>
  );
}

interface Account {
  readonly who: Who;
  readonly location: ReactNode;
  readonly handle: string | null;
  readonly signingOut: boolean;
  readonly onSignOut: () => void;
}

function Sidebar({
  section,
  who,
  location,
  handle,
  signingOut,
  onSignOut,
}: Account & { readonly section: Section }) {
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r-(length:--hairline) border-border md:flex">
      <div className="flex h-13 shrink-0 items-center px-4">
        <Wordmark />
      </div>
      <nav
        aria-label="Just in Case"
        className="flex flex-col gap-0.5 px-2 pt-3"
      >
        {SECTIONS.map(({ section: each, to, icon }) => (
          <NestedItem
            key={each}
            link={<Router.Link to={to} />}
            current={section === each}
            start={<span className="[&_svg]:size-4">{icon}</span>}
          >
            {each}
          </NestedItem>
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-1 pt-3">
        {location}
        {handle !== null && <PublicPage handle={handle} />}
      </div>
      <div className="flex items-center gap-2.5 px-3 py-3">
        <Avatar who={who} />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-label">{who.name}</span>
          <span className="truncate text-caption text-muted-foreground">
            {who.email}
          </span>
        </div>
        <div className="flex shrink-0 items-center">
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Sign out"
            title="Sign out"
            className="text-muted-foreground"
            disabled={signingOut}
            onClick={onSignOut}
          >
            <LogOutIcon aria-hidden />
          </Button>
        </div>
      </div>
    </aside>
  );
}

function AccountTab({ who, handle, signingOut, onSignOut }: Account) {
  const { scheme, setTheme } = Theme.useTheme();
  const dark = scheme === 'dark';
  return (
    <Menu>
      <MenuTrigger
        aria-label={`Account. Signed in as ${who.email}`}
        className={TAB_CLASS}
      >
        <span
          aria-hidden
          className="grid size-5.5 place-items-center rounded-full bg-muted text-[0.6875rem] text-foreground"
        >
          {initialOf(who)}
        </span>
        You
      </MenuTrigger>
      <MenuContent side="top" align="end" sideOffset={6} className="w-64">
        <MenuGroup>
          <MenuGroupLabel>
            <span className="block truncate text-foreground">{who.name}</span>
            <span className="block truncate">{who.email}</span>
          </MenuGroupLabel>
        </MenuGroup>
        <MenuSeparator />
        {handle !== null && (
          <>
            <MenuItem
              onClick={() =>
                window.open(pageOf(handle), '_blank', 'noreferrer')
              }
            >
              <GlobeIcon aria-hidden />
              Your public page
            </MenuItem>
            <MenuItem
              onClick={() =>
                void navigator.clipboard?.writeText(pageOf(handle))
              }
            >
              <CopyIcon aria-hidden />
              Copy its link
            </MenuItem>
            <MenuSeparator />
          </>
        )}
        <MenuItem onClick={() => setTheme(dark ? 'light' : 'dark')}>
          {dark ? <SunIcon aria-hidden /> : <MoonIcon aria-hidden />}
          {dark ? 'Use light theme' : 'Use dark theme'}
        </MenuItem>
        <MenuItem disabled={signingOut} onClick={onSignOut}>
          <LogOutIcon aria-hidden />
          {signingOut ? 'Signing out…' : 'Sign out'}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

function TabBar({
  section,
  ...account
}: Account & { readonly section: Section }) {
  return (
    <nav
      aria-label="Just in Case"
      className="grid shrink-0 grid-cols-3 border-t-(length:--hairline) border-border bg-background pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] md:hidden"
    >
      {SECTIONS.map(({ section: each, to, icon }) => (
        <Router.Link
          key={each}
          to={to}
          aria-current={section === each ? 'page' : undefined}
          className={TAB_CLASS}
        >
          {icon}
          {each}
        </Router.Link>
      ))}
      <AccountTab {...account} />
    </nav>
  );
}

export function Shell({
  section,
  children,
  ...account
}: Account & {
  readonly section: Section;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background md:flex-row">
      <Sidebar section={section} {...account} />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</main>
      <TabBar section={section} {...account} />
    </div>
  );
}
