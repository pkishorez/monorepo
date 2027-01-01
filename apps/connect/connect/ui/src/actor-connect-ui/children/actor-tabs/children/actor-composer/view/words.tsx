import { useRef } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';
import { SCROLLER_CLASS } from './text-box.tsx';
import { usePinned } from './use-pinned.ts';

export function Words({
  sure,
  draft,
  waiting,
  isBig,
  onPress,
}: {
  readonly sure: string;
  readonly draft: string;
  readonly waiting: string;
  readonly isBig: boolean;
  readonly onPress: () => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const isEmpty = sure === '' && draft === '';
  usePinned(scroller, `${sure} ${draft}`, isBig);
  return (
    <div
      ref={scroller}
      data-scroller=""
      className={cn(SCROLLER_CLASS, 'cursor-pointer')}
      onClick={onPress}
    >
      {isEmpty ? (
        <p className="text-muted-foreground">{waiting}</p>
      ) : (
        <p aria-live="polite">
          {sure}
          {draft !== '' && (
            <span className="text-foreground/45">
              {sure === '' ? draft : ` ${draft}`}
            </span>
          )}
        </p>
      )}
    </div>
  );
}
