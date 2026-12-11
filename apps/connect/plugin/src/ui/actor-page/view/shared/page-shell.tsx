import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeftIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Line } from '../../logic/shared/index.js';
import { GUTTER, HAIRLINE } from './classes.js';
import { PageContext } from './page-context.js';
import { StatusLine } from './status-line.js';

export interface PageShellProps {
  readonly end?: ReactNode;
  readonly inner?: {
    readonly title: string;
    readonly line: string | Line;
    readonly back: string;
    readonly onBack: () => void;
  };
  readonly dock?: ReactNode;
  readonly children?: ReactNode;
}

function InnerTitle({
  title,
  line,
  back,
  onBack,
}: NonNullable<PageShellProps['inner']>) {
  return (
    <div className="flex min-w-0 items-start gap-0.5">
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Back to ${back}`}
        onClick={onBack}
        className="-mt-1.5 -ml-3 shrink-0 pointer-fine:-mt-0.5"
      >
        <ChevronLeftIcon aria-hidden />
      </Button>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[1.375rem]/8 font-semibold tracking-[-0.012em]">
          {title}
        </h1>
        <div role="status">
          <StatusLine
            line={typeof line === 'string' ? { tone: null, text: line } : line}
          />
        </div>
      </div>
    </div>
  );
}

const useEdges = () => {
  const { scrolled } = useContext(PageContext);
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);
  const measure = useCallback(() => {
    const at = scroller.current;
    if (at === null) return;
    scrolled(at.scrollTop > 2);
    setOver(at.scrollHeight - at.scrollTop - at.clientHeight > 2);
  }, [scrolled]);
  useEffect(() => {
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(measure);
    if (scroller.current !== null) watch.observe(scroller.current);
    if (content.current !== null) watch.observe(content.current);
    return () => watch.disconnect();
  }, [measure]);
  useEffect(() => () => scrolled(false), [scrolled]);
  return { scroller, content, over, measure };
};

const useFadeBetween = (
  computer: string | null,
  scroller: RefObject<HTMLDivElement | null>,
  content: RefObject<HTMLDivElement | null>,
) => {
  const shown = useRef(computer);
  useLayoutEffect(() => {
    if (shown.current === computer) return;
    shown.current = computer;
    if (scroller.current !== null) scroller.current.scrollTop = 0;
    content.current?.animate?.(
      { opacity: [0, 1] },
      { duration: 200, easing: 'ease-out' },
    );
  }, [computer, scroller, content]);
};

export function PageShell({ end, inner, dock, children }: PageShellProps) {
  const page = useContext(PageContext);
  const { scroller, content, over, measure } = useEdges();
  useFadeBetween(page.computer, scroller, content);
  const docked = dock !== undefined && dock !== null;
  const within = inner !== undefined;
  const { within: tell } = page;
  useLayoutEffect(() => {
    tell(within);
    return () => tell(false);
  }, [tell, within]);
  return (
    <div className="flex h-full min-h-0 flex-col">
      {page.title !== null &&
        within &&
        createPortal(<InnerTitle {...inner} />, page.title)}
      {page.end !== null && createPortal(end, page.end)}
      <div
        ref={scroller}
        onScroll={measure}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div
          ref={content}
          className={`${GUTTER} flex min-h-full flex-col pt-3 ${docked ? 'pb-6' : 'pb-[calc(2rem+var(--safe-bottom,env(safe-area-inset-bottom)))]'}`}
        >
          {children}
        </div>
      </div>
      {docked && (
        <footer
          data-over={over || undefined}
          className={`relative shrink-0 bg-background pt-2 pb-[calc(0.75rem+var(--safe-bottom,env(safe-area-inset-bottom)))] ${HAIRLINE} after:top-0 after:border-t-(length:--hairline) data-over:after:opacity-100`}
        >
          <div className={`${GUTTER} flex flex-col gap-2`}>{dock}</div>
        </footer>
      )}
    </div>
  );
}
