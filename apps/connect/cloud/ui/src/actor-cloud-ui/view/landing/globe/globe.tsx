import {
  BookmarkIcon,
  CalendarIcon,
  ImageIcon,
  LaptopIcon,
  ListTodoIcon,
  MonitorIcon,
  MusicIcon,
  PlayIcon,
  ServerIcon,
  SparklesIcon,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { useReduceMotion } from '@kestack/web-platform/ui/foundations';
import { startGlobe } from './run.ts';
import type { RunningGlobe } from './run.ts';
import { STOPS } from './story.ts';

type Drawn = {
  readonly Icon: LucideIcon;
  readonly apps: ReadonlyArray<LucideIcon>;
};

const COMPUTERS: ReadonlyArray<Drawn> = [
  { Icon: MonitorIcon, apps: [ListTodoIcon, BookmarkIcon] },
  { Icon: ServerIcon, apps: [ImageIcon] },
  { Icon: LaptopIcon, apps: [SparklesIcon, MusicIcon, CalendarIcon] },
  { Icon: MonitorIcon, apps: [PlayIcon, ListTodoIcon] },
  { Icon: ServerIcon, apps: [SparklesIcon] },
  { Icon: LaptopIcon, apps: [BookmarkIcon, ImageIcon] },
];

export function Globe({
  phone,
  part,
  className,
}: {
  readonly phone: RefObject<HTMLDivElement | null>;
  readonly part: number | null | undefined;
  readonly className?: string;
}) {
  const isStill = useReduceMotion();
  const stage = useRef<HTMLDivElement>(null);
  const globe = useRef<RunningGlobe>(null);
  useEffect(() => {
    const running = startGlobe(stage.current!, isStill);
    globe.current = running;
    return running.stop;
  }, [isStill]);
  useEffect(() => globe.current?.fill(part), [part, isStill]);
  return (
    <div
      ref={stage}
      aria-hidden
      className={`relative touch-none overflow-hidden select-none ${className}`}
    >
      <div data-part="ball" className="absolute rounded-full bg-background" />
      <canvas
        data-part="sky"
        className="absolute inset-0 size-full mask-b-from-85%"
      />
      {COMPUTERS.map(({ Icon, apps }, index) => (
        <div
          key={STOPS[index]!.lon}
          data-part="computer"
          className="invisible absolute top-0 left-0 size-0"
        >
          <div
            data-part="shadow"
            className="absolute -top-1 -left-3 h-2 w-6 rounded-full bg-black/60 blur-xs"
          />
          <div data-part="body" className="absolute origin-top-left">
            <div
              data-part="capsule"
              className="absolute bottom-0.5 -left-3.5 flex h-7 items-center rounded-full bg-foreground pr-1 text-background"
            >
              <span className="grid size-7 place-items-center">
                <Icon className="size-3.5" />
              </span>
              {apps.map((App, app) => (
                <span
                  key={app}
                  className="mr-0.5 grid size-5 place-items-center rounded-full bg-background/15"
                >
                  <App className="size-2.5" strokeWidth={2.5} />
                </span>
              ))}
            </div>
          </div>
        </div>
      ))}
      <div
        ref={phone}
        data-part="phone"
        className="absolute grid h-21 w-11 grid-cols-2 content-center justify-center gap-1 rounded-[0.8rem] border border-foreground/25 bg-popover p-1.5 shadow-popup"
      >
        <span className="absolute inset-x-0 top-1 mx-auto h-0.5 w-3 rounded-full bg-foreground/30" />
        {COMPUTERS.map(({ apps }, index) => {
          const App = apps[0]!;
          return (
            <span
              key={STOPS[index]!.lon}
              className="relative grid size-3.5 place-items-center rounded-[0.25rem] bg-foreground/10"
            >
              <span
                data-part="app"
                className="absolute inset-0 grid place-items-center rounded-[0.25rem] bg-foreground text-background opacity-0"
              >
                <App className="size-2" strokeWidth={2.75} />
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
