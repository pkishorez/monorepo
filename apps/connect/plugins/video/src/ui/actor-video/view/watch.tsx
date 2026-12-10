import { ArrowLeftIcon } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import type { Summary, Transcript } from '../../../actions.ts';
import type { Pane, Shown } from '../logic/shared/index.ts';
import { durationOf } from './format.ts';
import { type Version, Versions } from './player.tsx';

const FOLLOW_AFTER_SCROLL = 4000;

const activeOf = (lines: Transcript['lines'], time: number) => {
  let found = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i]!.start <= time + 0.05) found = i;
    else break;
  }
  return found;
};

function Waiting({ why }: { readonly why: string | null }) {
  if (why !== null)
    return (
      <p className="px-1 py-6 text-body text-pretty text-muted-foreground">
        {why}
      </p>
    );
  return (
    <div aria-busy className="flex flex-col gap-3 py-2">
      {[0.9, 0.7, 0.8, 0.5].map((width) => (
        <Skeleton
          key={width}
          className="h-4 rounded-full"
          style={{ width: `${width * 100}%` }}
        />
      ))}
    </div>
  );
}

function Lines({
  transcript,
  time,
  onSeek,
}: {
  readonly transcript: Transcript | null;
  readonly time: number;
  readonly onSeek: (seconds: number) => void;
}) {
  const list = useRef<HTMLOListElement>(null);
  const touched = useRef(0);
  const lines = transcript?.ready === true ? transcript.lines : [];
  const active = activeOf(lines, time);
  useEffect(() => {
    if (active < 0 || Date.now() - touched.current < FOLLOW_AFTER_SCROLL)
      return;
    const item = list.current?.children[active];
    if (!(item instanceof HTMLElement)) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    item.scrollIntoView({
      block: 'center',
      behavior: reduce.matches ? 'auto' : 'smooth',
    });
  }, [active]);
  if (transcript === null || !transcript.ready)
    return <Waiting why={transcript?.why ?? null} />;
  return (
    <ol
      ref={list}
      aria-label="Transcript"
      onWheel={() => (touched.current = Date.now())}
      onTouchMove={() => (touched.current = Date.now())}
      className="flex flex-col"
    >
      {lines.map((line, index) => (
        <li key={`${line.start}-${index}`}>
          <button
            type="button"
            aria-current={index === active ? 'true' : undefined}
            onClick={() => {
              touched.current = 0;
              onSeek(line.start);
            }}
            className={`-mx-2 flex w-[calc(100%+1rem)] gap-3 rounded-lg px-2 py-2 text-left outline-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/[0.06] pointer-fine:hover:bg-foreground/[0.04] ${index === active ? 'text-foreground' : 'text-muted-foreground'}`}
          >
            <span className="w-10 shrink-0 pt-px text-caption text-muted-foreground tabular-nums">
              {durationOf(line.start)}
            </span>
            <span className="text-body text-pretty">{line.text}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function Marks({
  title,
  marks,
  version,
  onSeek,
}: {
  readonly title: string;
  readonly marks: Summary['chapters'];
  readonly version: Version;
  readonly onSeek: (seconds: number) => void;
}) {
  if (marks.length === 0) return null;
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-caption font-medium text-muted-foreground">
        {title}
      </h3>
      <ol className="flex flex-col">
        {marks.map((mark) => {
          const at = version === 'trimmed' ? mark.at : mark.atOriginal;
          return (
            <li key={`${mark.text}-${mark.at}`}>
              <button
                type="button"
                onClick={() => onSeek(at)}
                className="-mx-2 flex w-[calc(100%+1rem)] gap-3 rounded-lg px-2 py-2 text-left outline-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/[0.06] pointer-fine:hover:bg-foreground/[0.04]"
              >
                <span className="w-10 shrink-0 pt-px text-caption text-muted-foreground tabular-nums">
                  {durationOf(at)}
                </span>
                <span className="text-body text-pretty">{mark.text}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function About({
  video,
  summary,
  version,
  onSeek,
}: {
  readonly video: Shown;
  readonly summary: Summary | null;
  readonly version: Version;
  readonly onSeek: (seconds: number) => void;
}) {
  if (summary === null) return <Waiting why={null} />;
  if (!summary.ready)
    return <Waiting why={video.edit?.missing ?? summary.why} />;
  return (
    <div className="flex flex-col gap-5 py-1">
      <p className="text-body text-pretty">{summary.overview}</p>
      <Marks
        title="Key points"
        marks={summary.points}
        version={version}
        onSeek={onSeek}
      />
      <Marks
        title="Chapters"
        marks={summary.chapters}
        version={version}
        onSeek={onSeek}
      />
    </div>
  );
}

export function Watch({
  video,
  open,
  version,
  pane,
  screen,
  time,
  transcript,
  summary,
  onClose,
  onVersion,
  onPane,
  onSeek,
}: {
  readonly video: Shown | null;
  readonly open: boolean;
  readonly version: Version;
  readonly pane: Pane;
  readonly screen: ReactNode;
  readonly time: number;
  readonly transcript: Transcript | null;
  readonly summary: Summary | null;
  readonly onClose: () => void;
  readonly onVersion: (version: Version) => void;
  readonly onPane: (pane: Pane) => void;
  readonly onSeek: (seconds: number) => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next: boolean) => {
        if (!next) onClose();
      }}
    >
      <DialogContent className="inset-0 m-0 h-dvh max-h-none w-full max-w-none gap-0 overflow-hidden rounded-none border-0 bg-background p-0 shadow-none">
        <div className="flex h-full flex-col pt-[var(--safe-top,env(safe-area-inset-top))] pb-[var(--safe-bottom,env(safe-area-inset-bottom))]">
          <header className="flex shrink-0 items-center gap-2 px-3 py-2 pl-[max(0.75rem,var(--safe-left,env(safe-area-inset-left)))] pr-[max(0.75rem,var(--safe-right,env(safe-area-inset-right)))]">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Back to the player"
              onClick={onClose}
            >
              <ArrowLeftIcon aria-hidden />
            </Button>
            <DialogTitle className="min-w-0 flex-1 truncate text-control font-medium">
              {video?.title ?? video?.url ?? ''}
            </DialogTitle>
          </header>
          <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)] lg:grid-rows-1 lg:gap-6 lg:px-6 lg:pb-6">
            <div className="flex min-h-0 flex-col gap-3">
              {screen}
              {video !== null && (
                <div className="px-4 lg:px-0">
                  <Versions
                    video={video}
                    version={version}
                    onVersion={onVersion}
                  />
                </div>
              )}
            </div>
            <aside className="flex min-h-0 flex-col gap-3 pt-3 lg:pt-0">
              <div className="px-4 lg:px-0">
                <SegmentedControl<Pane>
                  aria-label="Beside the video"
                  value={pane}
                  onValueChange={(next) => next !== null && onPane(next)}
                  className="w-full"
                >
                  <SegmentedControlItem value="transcript">
                    Transcript
                  </SegmentedControlItem>
                  <SegmentedControlItem value="summary">
                    Summary
                  </SegmentedControlItem>
                </SegmentedControl>
              </div>
              <div
                key={pane}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 lg:px-0"
              >
                {video === null ? null : pane === 'transcript' ? (
                  <Lines transcript={transcript} time={time} onSeek={onSeek} />
                ) : (
                  <About
                    video={video}
                    summary={summary}
                    version={version}
                    onSeek={onSeek}
                  />
                )}
              </div>
            </aside>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
