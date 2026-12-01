import { renderElement } from '@ui-sdk/react/primitive';
import type { RenderProp } from '@ui-sdk/react/primitive';
import {
  createContext,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import { useWide } from '../../shared/index.ts';
import {
  ACCOUNT_CLASS,
  ACCOUNT_NAME_CLASS,
  AVATAR_CLASS,
  BADGE_CLASS,
  FOOT_SPACER_CLASS,
  HEADER_CLASS,
  LINK_CLASS,
  LINK_LABEL_CLASS,
  MAIN_CLASS,
  NAV_CLASS,
  SECTION_CLASS,
  SECTION_TITLE_CLASS,
  SHELL_CLASS,
} from './styles.ts';

/*
 * The App's frame from WIDE: a sidebar of where the App goes, then the
 * App's Stack beside it. Below WIDE it draws only the Stack, a phone's
 * stack of screens, and the sidebar's job is Home's. While a column is on
 * screen (a `StackScreen column`, a `StackAside`, a `SidebarPanel` as a
 * column) the sidebar is a 56px rail of icons; the columns say so
 * themselves, so no screen ever toggles it.
 */

type Shared = {
  /** Whether the nav is drawn now: WIDE. */
  readonly nav: boolean;
  /** Whether it is the rail now. */
  readonly rail: boolean;
  /** Tells the Shell a column is on screen, until the returned undo runs. */
  readonly column: () => () => void;
};

const ShellContext = createContext<Shared | null>(null);

/** `nav`: whether a Shell's sidebar or rail is drawn now (a Shell around, and WIDE). */
export function useShell(): { readonly nav: boolean } {
  const nav = useContext(ShellContext)?.nav ?? false;
  return useMemo(() => ({ nav }), [nav]);
}

/** Whether a Shell is around, at any width: the Stack inside it fills it rather than the screen. */
export const useInShell = (): boolean => useContext(ShellContext) !== null;

/** For a column: while `on`, the Shell around draws its rail. Nothing without a Shell. */
export function useShellColumn(on: boolean): void {
  const column = useContext(ShellContext)?.column;
  useLayoutEffect(() => {
    if (!on || !column) return;
    return column();
  }, [on, column]);
}

export type ShellProps = {
  /** The App sidebar's contents: a ShellHeader, ShellSections, a ShellAccount. */
  readonly nav: ReactNode;
  /** What a screen reader calls it: "Connect". */
  readonly 'aria-label': string;
  /** Added to the frame, as a height for a Shell that doesn't fill the screen. */
  readonly className?: string;
  /** The app's Stack. */
  readonly children: ReactNode;
};

/** The App's frame: its sidebar from WIDE, a rail while a column is on screen, and the Stack beside it. */
export function Shell({ nav, className, children, ...props }: ShellProps) {
  const wide = useWide();
  const [columns, setColumns] = useState(0);
  const column = useCallback(() => {
    setColumns((count) => count + 1);
    return () => setColumns((count) => count - 1);
  }, []);
  const rail = columns > 0;
  const shared = useMemo<Shared>(
    () => ({ nav: wide, rail, column }),
    [wide, rail, column],
  );
  return (
    <ShellContext value={shared}>
      <div className={cn(SHELL_CLASS, className)}>
        <nav
          aria-label={props['aria-label']}
          data-rail={rail || undefined}
          className={NAV_CLASS}
        >
          {nav}
        </nav>
        <div className={MAIN_CLASS}>{children}</div>
      </div>
    </ShellContext>
  );
}

/** The wordmark at the top of the sidebar; not drawn in the rail. */
export function ShellHeader({ children }: { readonly children: ReactNode }) {
  return (
    <div data-shell-header className={HEADER_CLASS}>
      {children}
    </div>
  );
}

/** Links under a title: "Plugins", "Computers". In the rail the title is for screen readers. */
export function ShellSection({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const heading = useId();
  return (
    <section aria-labelledby={heading} className={SECTION_CLASS}>
      <h2 id={heading} className={SECTION_TITLE_CLASS}>
        {title}
      </h2>
      {children}
    </section>
  );
}

export type ShellLinkProps = Omit<ComponentProps<'a'>, 'children'> & {
  /** A 16px Lucide icon. */
  readonly icon: ReactNode;
  /** A StatusDot, only for a state worth saying. */
  readonly badge?: ReactNode;
  /** Whether it is where the reader is: `aria-current="page"`. */
  readonly current?: boolean;
  /** A router's link. */
  readonly render?: RenderProp;
  /** The label; the rail's accessible name and `title`. */
  readonly children: string;
};

/** One place the App goes: its icon, its label and a badge; the icon alone in the rail. */
export function ShellLink({
  icon,
  badge,
  current = false,
  render,
  className,
  children,
  ...props
}: ShellLinkProps) {
  const rail = useContext(ShellContext)?.rail ?? false;
  return renderElement(
    'a',
    {
      ...props,
      title: rail ? children : props.title,
      'aria-current': current ? 'page' : undefined,
      className: cn(LINK_CLASS, className),
      children: (
        <>
          {icon}
          <span className={LINK_LABEL_CLASS}>{children}</span>
          {badge !== undefined && badge !== null && badge !== false && (
            <span className={BADGE_CLASS}>{badge}</span>
          )}
        </>
      ),
    },
    render,
  );
}

export type ShellAccountProps = Omit<ComponentProps<'a'>, 'children'> & {
  /** The letter in the avatar. */
  readonly initial: string;
  /** Who is signed in; the rail's accessible name and `title`. */
  readonly name: string;
  /** Whether the account's screen is where the reader is. */
  readonly current?: boolean;
  /** A router's link. */
  readonly render?: RenderProp;
};

/** The account at the foot of the sidebar: an avatar and a name; the avatar alone in the rail. */
export function ShellAccount({
  initial,
  name,
  current = false,
  render,
  className,
  ...props
}: ShellAccountProps) {
  const rail = useContext(ShellContext)?.rail ?? false;
  return (
    <>
      <div aria-hidden className={FOOT_SPACER_CLASS} />
      {renderElement(
        'a',
        {
          ...props,
          title: rail ? name : props.title,
          'aria-current': current ? 'page' : undefined,
          className: cn(ACCOUNT_CLASS, className),
          children: (
            <>
              <span aria-hidden className={AVATAR_CLASS}>
                {initial}
              </span>
              <span className={ACCOUNT_NAME_CLASS}>{name}</span>
            </>
          ),
        },
        render,
      )}
    </>
  );
}
