import { ChevronLeftIcon } from 'lucide-react';
import { animate, motion } from 'motion/react';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react';
import { createPortal } from 'react-dom';
import {
  GestureProvider,
  GestureZone,
  useBackSwipe,
} from '@kestack/use-gesture';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Button } from '@kestack/web-platform/ui/components/button';

const COMES = { type: 'spring', visualDuration: 0.22, bounce: 0 } as const;

const OVER =
  '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

export const StackHost = createContext<HTMLElement | null>(null);

const open: Array<object> = [];

const isStill = () =>
  window.matchMedia === undefined ||
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface StackPageProps {
  readonly title: string;
  readonly back: string;
  readonly onBack: () => void;
  readonly scroll?: boolean;
  readonly children: ReactNode;
}

function Sliding({
  title,
  back,
  onBack,
  scroll = true,
  children,
}: StackPageProps) {
  const sheet = useRef<HTMLDivElement>(null);
  const latest = useRef(onBack);
  useLayoutEffect(() => {
    latest.current = onBack;
  });
  const width = () => sheet.current?.clientWidth || innerWidth;
  const swipe = useBackSwipe({ width, onBack: () => latest.current() });
  const { x } = swipe;
  const leave = useRef(swipe.back);
  useLayoutEffect(() => {
    leave.current = swipe.back;
  });

  useLayoutEffect(() => {
    if (isStill()) return;
    x.jump(sheet.current?.clientWidth || innerWidth);
    const run = animate(x, 0, COMES);
    return () => run.stop();
  }, [x]);

  useEffect(() => {
    const before = document.activeElement;
    const self = {};
    open.push(self);
    sheet.current?.focus({ preventScroll: true });
    const pressed = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' &&
        open.at(-1) === self &&
        !event.isComposing &&
        document.querySelector(OVER) === null
      )
        leave.current();
    };
    addEventListener('keydown', pressed);
    return () => {
      open.splice(open.indexOf(self), 1);
      removeEventListener('keydown', pressed);
      if (before instanceof HTMLElement && before.isConnected)
        before.focus({ preventScroll: true });
    };
  }, []);

  return (
    <motion.div
      ref={sheet}
      tabIndex={-1}
      role="region"
      aria-label={title}
      style={{ x }}
      className="flex h-full flex-col bg-background outline-none"
    >
      <Header>
        <Button
          variant="ghost"
          flush="start"
          onClick={() => leave.current()}
          aria-label={`Back to ${back}`}
        >
          <ChevronLeftIcon aria-hidden />
          {back}
        </Button>
        <HeaderTitle>{title}</HeaderTitle>
      </Header>
      <div
        className={
          scroll
            ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain'
            : 'relative min-h-0 flex-1'
        }
      >
        {children}
      </div>
    </motion.div>
  );
}

export function StackPage(props: StackPageProps) {
  const host = useContext(StackHost);
  const page = (
    <GestureProvider>
      <GestureZone className="absolute inset-0 isolate z-10">
        <Sliding {...props} />
      </GestureZone>
    </GestureProvider>
  );
  return host === null ? page : createPortal(page, host);
}
