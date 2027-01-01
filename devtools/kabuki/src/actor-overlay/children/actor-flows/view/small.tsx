import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CircleAlertIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  SkipForwardIcon,
  SquareIcon,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button, Pressable } from '@kestack/web-platform/ui/components/button';
import {
  cn,
  SPRING,
  useReduceMotion,
} from '@kestack/web-platform/ui/foundations';
import {
  currentLine,
  flowSaid,
  isComponent,
  isPaused,
  isPlaying,
  nextFlow,
  partAfter,
  partBefore,
  partRows,
} from '../shared/index.ts';
import type { FlowsShape, Line } from '../shape.ts';
import { NextSpeed } from './speed.tsx';
import { Steps } from './steps.tsx';

type Self = ViewPropsOf<typeof FlowsShape>;

function Mark({ mark, share }: Pick<Line, 'mark' | 'share'>) {
  if (mark === 'None') return null;
  if (mark === 'Failed')
    return (
      <CircleAlertIcon
        aria-label="Failed"
        className="size-5.5 shrink-0 text-destructive"
      />
    );
  const isDone = mark === 'Done';
  return (
    <svg
      aria-hidden
      viewBox="0 0 22 22"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5.5 shrink-0"
    >
      <circle
        cx="11"
        cy="11"
        r="9"
        strokeWidth="2.4"
        className="stroke-foreground/20"
      />
      <circle
        cx="11"
        cy="11"
        r="9"
        strokeWidth="2.4"
        pathLength={1}
        transform="rotate(-90 11 11)"
        style={{ strokeDasharray: `${share} 2` }}
        className={cn(
          'stroke-foreground transition-[stroke-dasharray] duration-200 ease-out motion-reduce:transition-none',
          share === 0 && 'opacity-0',
        )}
      />
      <circle
        cx="11"
        cy="11"
        r="10.5"
        className={cn(
          'origin-center fill-success transition-[scale] duration-350 ease-land motion-reduce:transition-none',
          !isDone && 'scale-0',
        )}
      />
      <path
        d="m6.8 11.3 2.9 2.9 5.6-5.9"
        strokeWidth="2.2"
        pathLength={1}
        strokeDasharray="1 2"
        style={{ strokeDashoffset: isDone ? 0 : 1 }}
        className={cn(
          'stroke-popover transition-[stroke-dashoffset] delay-100 duration-200 ease-out motion-reduce:transition-none',
          !isDone && 'opacity-0',
        )}
      />
    </svg>
  );
}

function Now(self: Self) {
  const { key, text, mark, share } = currentLine(self);
  const far = useReduceMotion() ? 0 : 28;
  const { isListed } = self.model;
  return (
    <Pressable
      aria-expanded={isListed}
      aria-label={`${text}, ${isComponent(self) ? 'all states' : 'all steps'}`}
      onClick={() => self.send({ _tag: 'ListTurned', isOn: !isListed })}
      className="flex h-11 shrink-0 items-center gap-2 pe-3.5 ps-3.5 text-start text-label"
    >
      <span className="relative h-full min-w-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false}>
          <motion.span
            key={key}
            initial={{ y: far, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -far, opacity: 0 }}
            transition={SPRING}
            className="absolute inset-0 flex items-center gap-2.5"
          >
            <Mark mark={mark} share={share} />
            <span className="truncate">{text}</span>
          </motion.span>
        </AnimatePresence>
      </span>
      <ChevronUpIcon
        aria-hidden
        className={cn(
          'size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out motion-reduce:transition-none',
          isListed
            ? 'rotate-180 group-data-[opens=down]/player:rotate-0'
            : 'group-data-[opens=down]/player:rotate-180',
        )}
      />
    </Pressable>
  );
}

function Play(self: Self) {
  const paused = isPaused(self);
  const [name, Icon, message] = !isPlaying(self)
    ? (['Again', RotateCcwIcon, 'Played'] as const)
    : paused
      ? (['Play', PlayIcon, 'Resumed'] as const)
      : (['Pause', PauseIcon, 'Paused'] as const);
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={name}
      title={name}
      onClick={() => self.send({ _tag: message })}
    >
      <Icon aria-hidden />
    </Button>
  );
}

function Back(self: Self) {
  const to = partBefore(self);
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Back"
      title="Back"
      disabled={to === null}
      onClick={() => to !== null && self.send({ _tag: 'Sought', to })}
    >
      <ChevronLeftIcon aria-hidden />
    </Button>
  );
}

function Forward(self: Self) {
  const to = partAfter(self);
  const next = to === null ? nextFlow(self) : null;
  const name = next === null ? 'Forward' : `Next: ${next.name}`;
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={name}
      title={name}
      disabled={to === null && next === null}
      onClick={() =>
        self.send(to === null ? { _tag: 'NextPlayed' } : { _tag: 'Sought', to })
      }
    >
      {next === null ? (
        <ChevronRightIcon aria-hidden />
      ) : (
        <SkipForwardIcon aria-hidden />
      )}
    </Button>
  );
}

const SURFACE_CLASS =
  'rounded-sheet border border-border bg-popover shadow-popup';

function All(self: Self) {
  const isOfStates = isComponent(self);
  const away = { opacity: 0, scale: useReduceMotion() ? 1 : 0.96 };
  return (
    <motion.div
      data-slot="small-player-list"
      initial={away}
      animate={{ opacity: 1, scale: 1 }}
      exit={away}
      transition={SPRING}
      className={cn(
        SURFACE_CLASS,
        'max-h-80 min-h-0 origin-bottom overflow-y-auto overscroll-contain px-4 py-1 group-data-[opens=down]/player:origin-top',
      )}
    >
      <Steps
        label={isOfStates ? 'States' : 'Steps'}
        title={isOfStates ? 'Show this state' : 'Play from here'}
        rows={partRows(self).map((row) => ({ ...row, about: null }))}
        card={false}
        onPlayFrom={(to) => self.send({ _tag: 'Sought', to })}
      />
    </motion.div>
  );
}

export function Small(self: Self) {
  return (
    <div className="flex min-h-0 flex-col gap-2 group-data-[opens=down]/player:flex-col-reverse">
      <AnimatePresence>
        {self.model.isListed && <All key="all" {...self} />}
      </AnimatePresence>
      <div
        className={cn(
          SURFACE_CLASS,
          'flex shrink-0 flex-col overflow-hidden group-data-[opens=down]/player:flex-col-reverse',
        )}
      >
        <Now {...self} />
        <div className="flex shrink-0 items-center p-1 pe-(--expand-room) group-data-[opens=down]/player:pb-0 group-data-[opens=up]/player:pt-0">
          <Back {...self} />
          <Play {...self} />
          <Forward {...self} />
          {isPlaying(self) && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Stop"
              title="Stop, and use the app"
              onClick={() => self.send({ _tag: 'Stopped' })}
            >
              <SquareIcon aria-hidden />
            </Button>
          )}
          <span
            role="status"
            className="min-w-0 flex-1 truncate ps-1 text-caption text-muted-foreground tabular-nums"
          >
            {flowSaid(self)}
          </span>
          <NextSpeed {...self} />
        </div>
      </div>
    </div>
  );
}
