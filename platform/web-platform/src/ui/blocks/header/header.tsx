import { useContext } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  DockSlotContext,
  UnderContext,
} from '../../components/shared/index.ts';
import {
  ACTIONS_CLASS,
  DOCK_SLOT_CLASS,
  HEADER_CLASS,
  LARGE_TITLE_CLASS,
  LARGE_TITLE_TEXT_CLASS,
  ROW_CLASS,
  SUBTITLE_CLASS,
  TITLE_CLASS,
  TITLE_TEXT_CLASS,
} from './styles.ts';

export type HeaderProps = ComponentProps<'header'> & {
  /**
   * Whether something has scrolled under it, which shows its hairline.
   *
   * A `Page` around it says so itself.
   */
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
  /** Large, on the page an app opens on. */
  readonly large?: boolean;
  /** The title: the screen's one `h1`. */
  readonly children: ReactNode;
};

/** The title, the screen's `h1`, taking the room left; on the 16px gutter when it comes first. */
export function HeaderTitle({
  subtitle,
  large = false,
  className,
  children,
  ...props
}: HeaderTitleProps) {
  return (
    <div
      {...props}
      className={cn(TITLE_CLASS, large && LARGE_TITLE_CLASS, className)}
    >
      <h1 className={large ? LARGE_TITLE_TEXT_CLASS : TITLE_TEXT_CLASS}>
        {children}
      </h1>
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
