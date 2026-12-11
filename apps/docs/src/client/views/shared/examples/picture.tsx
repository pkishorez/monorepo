import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { ReactNode, RefObject } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { RotateCcwIcon } from 'lucide-react';

export const ENTER = { duration: 0.25, ease: [0.23, 1, 0.32, 1] } as const;
export const EXIT = { duration: 0.15, ease: [0.4, 0, 1, 1] } as const;
export const MOVE = { duration: 0.4, ease: [0.77, 0, 0.175, 1] } as const;
export const SPRING = { type: 'spring', duration: 0.35, bounce: 0 } as const;

type Run = {
  readonly from: number;
  readonly to: number;
  readonly ms: number;
  readonly id: number;
};

type Host = {
  readonly show: (run: Run | null) => void;
  readonly replayWith: (replay: () => void) => void;
};

const HostContext = createContext<Host | null>(null);

export const FlashAccent = createContext(false);

export function useSteps(durations: ReadonlyArray<number>, still: number) {
  const ref = useRef<HTMLDivElement>(null);
  const host = useContext(HostContext);
  const [at, setAt] = useState({ step: 0, round: 0 });
  const [replays, setReplays] = useState(0);
  useEffect(() => {
    host?.replayWith(() => setReplays((count) => count + 1));
  }, [host]);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAt({ step: still, round: 0 });
      host?.show(null);
      return;
    }
    if (replays > 0)
      setAt((previous) => ({ step: 0, round: previous.round + 1 }));
    const total = durations.reduce((sum, ms) => sum + ms, 0);
    const before = (step: number) =>
      durations.slice(0, step).reduce((sum, ms) => sum + ms, 0) / total;
    let step = 0;
    let visible = false;
    let runs = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      if (!visible) {
        host?.show({ from: before(step), to: before(step), ms: 0, id: ++runs });
        return;
      }
      host?.show({
        from: before(step),
        to: before(step + 1),
        ms: durations[step]!,
        id: ++runs,
      });
      timer = setTimeout(() => {
        step = (step + 1) % durations.length;
        setAt((previous) => ({
          step,
          round: step === 0 ? previous.round + 1 : previous.round,
        }));
        schedule();
      }, durations[step]);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      schedule();
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [durations, still, host, replays]);
  return [ref, at.step, at.round] as const;
}

export function PictureFrame({ children }: { readonly children: ReactNode }) {
  const [run, setRun] = useState<Run | null>(null);
  const replay = useRef<(() => void) | null>(null);
  const [host] = useState<Host>(() => ({
    show: setRun,
    replayWith: (next) => {
      replay.current = next;
    },
  }));
  return (
    <HostContext value={host}>
      <div className="relative">
        {children}
        {run && (
          <>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Play again from the start"
              title="Play again"
              onClick={() => replay.current?.()}
              className="absolute top-2 right-2 text-muted-foreground"
            >
              <RotateCcwIcon />
            </Button>
            <div
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-0.5 bg-border/60"
            >
              <motion.div
                key={run.id}
                className="h-full bg-foreground/40"
                initial={{ width: `${run.from * 100}%` }}
                animate={{ width: `${run.to * 100}%` }}
                transition={{ duration: run.ms / 1000, ease: 'linear' }}
              />
            </div>
          </>
        )}
      </div>
    </HostContext>
  );
}

export function Picture({
  caption,
  children,
}: {
  readonly caption?: string;
  readonly children: ReactNode;
}) {
  return (
    <figure className="my-8">
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <PictureFrame>{children}</PictureFrame>
      </div>
      {caption && (
        <figcaption className="mt-3 text-sm text-muted-foreground">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

export function Box({
  name,
  flash,
  compact = false,
  children,
  className,
}: {
  readonly name: string;
  readonly flash?: number | undefined;
  readonly compact?: boolean;
  readonly children?: ReactNode;
  readonly className?: string;
}) {
  return (
    <div
      className={`relative flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${compact ? 'h-8 text-[13px]' : 'h-10 text-sm'} ${className ?? ''}`}
    >
      <span className="font-medium">{name}</span>
      {children}
      <Flash at={flash} />
    </div>
  );
}

export function Flash({ at }: { readonly at?: number | undefined }) {
  const accent = useContext(FlashAccent);
  if (!at) return accent ? <span aria-hidden className="hidden" /> : null;
  return (
    <motion.span
      key={at}
      aria-hidden
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 0.8, ease: 'easeOut' }}
      className={`pointer-events-none absolute -inset-px rounded-[inherit] border-2 ${accent ? 'border-(--field-accent)' : 'border-foreground'}`}
    />
  );
}

export function Pill({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <span
      className={`rounded-full border border-border px-2 py-0.5 font-mono text-[11px] ${className ?? ''}`}
    >
      {children}
    </span>
  );
}

export function Message({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <span
      className={`inline-flex h-7 items-center rounded-md border border-foreground bg-background px-2 font-mono text-xs whitespace-nowrap ${className ?? ''}`}
    >
      {children}
    </span>
  );
}

export function Roll({
  value,
  className,
}: {
  readonly value: number | string;
  readonly className?: string;
}) {
  const previous = useRef(value);
  const up = typeof value !== 'number' || value >= Number(previous.current);
  useEffect(() => {
    previous.current = value;
  }, [value]);
  const offset = up ? 8 : -8;
  return (
    <span
      className={`relative inline-grid overflow-hidden tabular-nums ${className ?? ''}`}
    >
      <AnimatePresence initial={false} mode="popLayout" custom={offset}>
        <motion.span
          key={value}
          custom={offset}
          variants={{
            from: (y: number) => ({ y, opacity: 0 }),
            at: { y: 0, opacity: 1, transition: ENTER },
            gone: (y: number) => ({ y: -y, opacity: 0, transition: EXIT }),
          }}
          initial="from"
          animate="at"
          exit="gone"
          className="col-start-1 row-start-1"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export const ARROW =
  'M0 0 L0 15.5 L4.2 11.6 L7 17.8 L9.6 16.7 L6.9 10.6 L12.4 10.6 Z';

export const GLIDE = { type: 'spring', stiffness: 140, damping: 22 } as const;

export function useTargets(ref: RefObject<HTMLElement | null>) {
  const [targets, setTargets] = useState<
    Readonly<Record<string, { readonly x: number; readonly y: number }>>
  >({});
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const box = element.getBoundingClientRect();
      const next: Record<string, { x: number; y: number }> = {};
      for (const target of element.querySelectorAll<HTMLElement>(
        '[data-target]',
      )) {
        const at = target.getBoundingClientRect();
        next[target.dataset['target']!] = {
          x: at.left - box.left + at.width / 2,
          y: at.top - box.top + at.height / 2,
        };
      }
      setTargets(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return targets;
}

export function Cursor({
  at,
  pressed,
  clicks,
}: {
  readonly at: { readonly x: number; readonly y: number } | undefined;
  readonly pressed: boolean;
  readonly clicks: number;
}) {
  if (!at) return null;
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute top-0 left-0 z-10"
      initial={false}
      animate={{ x: at.x, y: at.y }}
      transition={GLIDE}
    >
      {clicks > 0 && (
        <motion.span
          key={clicks}
          className="absolute -top-3 -left-3 size-6 rounded-full border border-foreground"
          initial={{ scale: 0.3, opacity: 0.7 }}
          animate={{ scale: 1.4, opacity: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        />
      )}
      <motion.svg
        width={14}
        height={20}
        viewBox="-1 -1 14 20"
        className="overflow-visible drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]"
        style={{ originX: 0, originY: 0 }}
        initial={false}
        animate={{ scale: pressed ? 0.82 : 1 }}
        transition={
          pressed
            ? { duration: 0.1, ease: 'easeOut' }
            : { type: 'spring', stiffness: 500, damping: 24 }
        }
      >
        <path
          d={ARROW}
          strokeWidth={1.2}
          strokeLinejoin="round"
          className="fill-foreground stroke-background"
        />
      </motion.svg>
    </motion.div>
  );
}
