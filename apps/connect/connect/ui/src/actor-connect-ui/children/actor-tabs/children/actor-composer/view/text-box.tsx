import { useRef } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';
import { useEdges } from './use-edges.ts';

const FADES_CLASS =
  '[--cut:0px] [--fade-over:0px] [--fade-under:0px] group-data-under/text:[--cut:0.75rem] group-data-big/text:[--cut:0px] group-data-over/text:[--fade-over:1.25rem] group-data-big/text:group-data-under/text:[--fade-under:1.5rem] [mask-image:linear-gradient(transparent_0.125rem,black_calc(0.125rem+var(--fade-over)),black_calc(100%-var(--cut)-var(--fade-under)),transparent_calc(100%-var(--cut)))]';

export const SCROLLER_CLASS = cn(
  'block size-full max-h-none min-h-0 overflow-y-auto overscroll-contain pt-4.75 pr-0 pb-2.5 pl-4.5 text-[1.0625rem]/6.5 tracking-[-0.006em] [field-sizing:fixed] [scrollbar-width:none] transition-transform duration-280 ease-out group-not-data-tall/text:translate-x-8 motion-reduce:transition-none group-data-tall/text:pr-5 pointer-fine:pt-4.75 pointer-fine:pr-0 pointer-fine:pb-2.5 pointer-fine:pl-4.5 pointer-fine:group-data-tall/text:pr-5 [&::-webkit-scrollbar]:hidden',
  FADES_CLASS,
);

export function TextBox({
  isLow,
  isTall,
  isBig,
  text,
  children,
}: {
  readonly isLow: boolean;
  readonly isTall: boolean;
  readonly isBig: boolean;
  readonly text: string;
  readonly children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEdges(box, text);
  return (
    <div
      ref={box}
      data-tall={isTall || undefined}
      data-big={isBig || undefined}
      data-low={isLow || undefined}
      className="group/text relative h-16 min-w-0 self-start not-data-tall:[mask-image:linear-gradient(to_right,black_calc(100%-0.5rem),transparent)] data-tall:absolute data-tall:inset-x-0 data-tall:top-0 data-tall:h-20.5 data-tall:data-big:h-33.5 data-low:top-auto! data-low:bottom-16"
    >
      {children}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute top-5 right-2 bottom-3 w-1 rounded-full bg-foreground/8 opacity-0 transition-opacity duration-200',
          isBig && 'group-data-overflows/text:opacity-100',
        )}
      >
        <div className="absolute inset-x-0 top-(--thumb-at) h-(--thumb) rounded-full bg-foreground/45" />
      </div>
    </div>
  );
}
