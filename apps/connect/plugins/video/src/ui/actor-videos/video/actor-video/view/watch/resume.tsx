import { useEffect, useRef, useState } from 'react';
import { RotateCcwIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { clock } from '../../../../logic/shared/index.ts';

const SHOWN_MS = 4000;

type Hold = 'hover' | 'focus' | 'hidden';

function useTimer(at: number | null, onDone: () => void) {
  const latest = useRef(onDone);
  latest.current = onDone;
  const [control] = useState(() => {
    let left = SHOWN_MS;
    let started = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const holds = new Set<Hold>();
    const run = () => {
      if (timer !== undefined || holds.size > 0) return;
      started = Date.now();
      timer = setTimeout(() => {
        timer = undefined;
        latest.current();
      }, left);
    };
    const pause = () => {
      if (timer === undefined) return;
      clearTimeout(timer);
      timer = undefined;
      left = Math.max(0, left - (Date.now() - started));
    };
    return {
      start: () => {
        pause();
        left = SHOWN_MS;
        run();
      },
      stop: () => {
        pause();
        holds.clear();
      },
      hold: (why: Hold) => {
        holds.add(why);
        pause();
      },
      release: (why: Hold) => {
        holds.delete(why);
        run();
      },
    };
  });
  useEffect(() => {
    if (at === null) return;
    control.start();
    const seen = () => {
      if (document.visibilityState === 'hidden') control.hold('hidden');
      else control.release('hidden');
    };
    document.addEventListener('visibilitychange', seen);
    return () => {
      control.stop();
      document.removeEventListener('visibilitychange', seen);
    };
  }, [at, control]);
  return control;
}

export function Resumed({
  at,
  onStartOver,
  onDone,
}: {
  readonly at: number | null;
  readonly onStartOver: () => void;
  readonly onDone: () => void;
}) {
  const [shown, setShown] = useState(at);
  if (at !== null && at !== shown) setShown(at);
  const timer = useTimer(at, onDone);
  const hidden = at === null;
  return (
    <div
      role="status"
      data-ui-theme="dark"
      aria-hidden={hidden || undefined}
      inert={hidden}
      onPointerEnter={() => timer.hold('hover')}
      onPointerLeave={() => timer.release('hover')}
      onFocus={() => timer.hold('focus')}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          timer.release('focus');
      }}
      className={cn(
        'absolute top-2 left-2 z-10 flex items-center gap-1 rounded-xl bg-black/75 p-0.5 pl-3 text-caption text-foreground tabular-nums transition-opacity duration-150 ease-out motion-reduce:transition-none',
        hidden ? 'pointer-events-none opacity-0' : 'opacity-100',
      )}
    >
      {shown !== null && <span>Resumed at {clock(shown)}</span>}
      <span aria-hidden className="text-muted-foreground">
        ·
      </span>
      <Button variant="ghost" size="sm" onClick={onStartOver}>
        <RotateCcwIcon aria-hidden />
        Start over
      </Button>
    </div>
  );
}
