import { useContext } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import { DockSlotContext, UnderContext } from '../../shared/index.ts';
import {
  ACTIONS_CLASS,
  DOCK_SLOT_CLASS,
  HEADER_CLASS,
  ROW_CLASS,
  SUBTITLE_CLASS,
  TITLE_CLASS,
  TITLE_TEXT_CLASS,
} from './styles.ts';

/*
 * A screen's header: one row, 52px at every pointer, that holds whatever
 * the app puts in it, in order. A `SidebarTrigger` or a back button
 * first, then a `HeaderTitle`, then `HeaderActions`. It is a plain element
 * in the flow: put it above what scrolls, and it stays, as only what is
 * under it scrolls. Its hairline shows once something has scrolled under
 * it, as `under` says, or as the `Page` it is in says.
 */

export type HeaderProps = ComponentProps<'header'> & {
  /** Whether something has scrolled under it, which shows its hairline. A `Page` around it says so itself. */
  readonly under?: boolean;
};

/** The header: a row of what it is given, under the notch. */
export function Header({ under, className, children, ...props }: HeaderProps) {
  const fromPage = useContext(UnderContext);
  const dockSlot = useContext(DockSlotContext);
  const shows = under ?? fromPage ?? false;
  return (
    <header
      {...props}
      data-under={shows || undefined}
      className={cn(HEADER_CLASS, className)}
    >
      <div className={ROW_CLASS}>
        {children}
        {dockSlot && <div ref={dockSlot} className={DOCK_SLOT_CLASS} />}
      </div>
    </header>
  );
}

export type HeaderTitleProps = Omit<ComponentProps<'div'>, 'title'> & {
  /** A line under the title, such as where its data is from. */
  readonly subtitle?: ReactNode;
  /** The title: the screen's one `h1`. */
  readonly children: ReactNode;
};

/** The title, the screen's `h1`, taking the room left; on the 16px gutter when it comes first. */
export function HeaderTitle({
  subtitle,
  className,
  children,
  ...props
}: HeaderTitleProps) {
  return (
    <div {...props} className={cn(TITLE_CLASS, className)}>
      <h1 className={TITLE_TEXT_CLASS}>{children}</h1>
      {subtitle !== undefined && subtitle !== null && (
        <span className={SUBTITLE_CLASS}>{subtitle}</span>
      )}
    </div>
  );
}

/** The header's own buttons, at its end: `ghost` `size="icon"` Buttons. */
export function HeaderActions({ className, ...props }: ComponentProps<'div'>) {
  return <div {...props} className={cn(ACTIONS_CLASS, className)} />;
}
