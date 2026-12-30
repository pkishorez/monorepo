import { useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import { Spinner } from '../spinner/index.ts';
import {
  AROUND_CLASS,
  AROUND_LEAVING_CLASS,
  COMING_CLASS,
  COMING_LATE_CLASS,
  CONTENT_CLASS,
  CONTENT_LEAVING_CLASS,
  COVERING_CLASS,
  COVER_CLASS,
  WHOLE_PAGE_CLASS,
  LEAVING_CLASS,
  MARKS_CLASS,
  MARK_LEAVING_CLASS,
  PAIR_CLASS,
  ROOT_CLASS,
} from './styles.ts';

type Phase = 'waiting' | 'coming' | 'shown' | 'leaving' | 'gone';

export type LoaderProps = {
  /** Whether anything in `children` is still on its way. */
  readonly isLoading: boolean;
  /** What screen readers hear, such as "Opening Todos". */
  readonly label: string;
  /** Drawn from the first frame, for a page that follows one already showing it, such as a native splash screen. */
  readonly startsShown?: boolean;
  /** Covers the whole page, dialogs and toasts included, for the one at the root of an app. */
  readonly isWholePage?: boolean;
  /** More on the cover, around the dots, such as a line at its foot. */
  readonly around?: ReactNode;
  /** Added last, so it wins over the loader's own classes. */
  readonly className?: string;
  /** What it covers: mounted all along, so it gets ready behind the cover. */
  readonly children: ReactNode;
};

const next = (phase: Phase, isLoading: boolean): Phase => {
  if (isLoading)
    return phase === 'leaving' || phase === 'gone' ? 'coming' : phase;
  if (phase === 'waiting') return 'gone';
  return phase === 'shown' ? 'leaving' : phase;
};

const onTop = (cover: HTMLDivElement | null) => {
  cover?.togglePopover?.(true);
};

/**
 * Covers a place until everything in it is ready, then lets go of it.
 *
 * The first wait shows nothing for half a second, so what is quick is simply
 * there. A later one, such as an update, covers what was shown right away.
 * Its dots fade in, and once they do they stay long enough to be seen, so a
 * wait that ends just then never flickers.
 */
export function Loader({
  isLoading,
  label,
  startsShown = false,
  isWholePage = false,
  around,
  className,
  children,
}: LoaderProps) {
  const [phase, setPhase] = useState<Phase>(() =>
    isLoading ? (startsShown ? 'shown' : 'waiting') : 'gone',
  );
  const [isFirst, setIsFirst] = useState(!startsShown);
  const now = next(phase, isLoading);
  if (now !== phase) setPhase(now);
  if (isFirst && (now === 'leaving' || now === 'gone')) setIsFirst(false);
  const isLeaving = now === 'leaving';
  return (
    <div aria-busy={isLoading} className={cn(ROOT_CLASS, className)}>
      <div
        inert={isLoading}
        onAnimationEnd={({ target, currentTarget }) => {
          if (target === currentTarget && isLeaving) setPhase('gone');
        }}
        className={cn(CONTENT_CLASS, isLeaving && CONTENT_LEAVING_CLASS)}
      >
        {children}
      </div>
      {now !== 'gone' && (
        <div
          {...(isWholePage && { popover: 'manual', ref: onTop })}
          role="status"
          aria-label={label}
          aria-hidden={isLeaving}
          className={cn(
            COVER_CLASS,
            isWholePage && WHOLE_PAGE_CLASS,
            isLeaving ? LEAVING_CLASS : COVERING_CLASS,
          )}
        >
          <div
            onAnimationStart={({ target, currentTarget }) => {
              if (target === currentTarget && now === 'waiting')
                setPhase('coming');
            }}
            onAnimationEnd={({ target, currentTarget }) => {
              if (target === currentTarget && !isLeaving) setPhase('shown');
            }}
            className={cn(
              MARKS_CLASS,
              (now === 'waiting' || now === 'coming') &&
                (isFirst ? COMING_LATE_CLASS : COMING_CLASS),
            )}
          >
            <div
              className={cn(AROUND_CLASS, isLeaving && AROUND_LEAVING_CLASS)}
            >
              {around}
            </div>
            <div className={cn(isLeaving && MARK_LEAVING_CLASS)}>
              <Spinner aria-hidden className={PAIR_CLASS} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
