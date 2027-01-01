import { useRef } from 'react';
import type { ReactNode } from 'react';
import { ChevronUpIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { useEdges } from './use-edges.ts';

const GROWS_CLASS =
  'group/text relative overflow-clip transition-[height] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none';

const HEIGHTS = { none: 'h-0', two: 'h-20.5', four: 'h-33.5' } as const;

const FADES_CLASS =
  '[--cut:0px] [--fade-over:0px] [--fade-under:0px] group-data-under/text:[--cut:0.75rem] group-data-big/text:[--cut:0px] group-data-over/text:[--fade-over:1.25rem] group-data-big/text:group-data-under/text:[--fade-under:1.5rem] [mask-image:linear-gradient(transparent_0.125rem,black_calc(0.125rem+var(--fade-over)),black_calc(100%-var(--cut)-var(--fade-under)),transparent_calc(100%-var(--cut)))]';

export const SCROLLER_CLASS = cn(
  'block size-full max-h-none min-h-0 overflow-y-auto overscroll-contain pt-4.5 pr-12 pb-2.5 pl-5 text-[1.0625rem]/6.5 tracking-[-0.006em] [field-sizing:fixed] [scrollbar-width:none] pointer-fine:pt-4.5 pointer-fine:pr-12 pointer-fine:pb-2.5 pointer-fine:pl-5 [&::-webkit-scrollbar]:hidden',
  FADES_CLASS,
);

export function TextBox({
  isShown,
  isBig,
  text,
  onBig,
  children,
}: {
  readonly isShown: boolean;
  readonly isBig: boolean;
  readonly text: string;
  readonly onBig: () => void;
  readonly children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEdges(box, text);
  const height = !isShown ? 'none' : isBig ? 'four' : 'two';
  return (
    <div
      ref={box}
      data-big={isBig || undefined}
      className={cn(GROWS_CLASS, HEIGHTS[height])}
    >
      {children}
      {isShown && (
        <>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            haptic="light"
            aria-label={isBig ? 'Show two lines' : 'Show more of the text'}
            aria-expanded={isBig}
            className="absolute top-1.5 right-1.5 rounded-full text-muted-foreground"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onBig}
          >
            <ChevronUpIcon
              aria-hidden
              className={cn(
                'size-5! transition-[rotate] duration-[360ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
                isBig && 'rotate-180',
              )}
            />
          </Button>
          <div
            aria-hidden
            className={cn(
              'pointer-events-none absolute top-12.5 right-6.5 h-19 w-1 rounded-full bg-foreground/8 opacity-0 transition-opacity duration-200',
              isBig && 'group-data-overflows/text:opacity-100',
            )}
          >
            <div className="absolute inset-x-0 top-(--thumb-at) h-(--thumb) rounded-full bg-foreground/45" />
          </div>
        </>
      )}
    </div>
  );
}
