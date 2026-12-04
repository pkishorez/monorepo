import { type ReactNode, useId } from 'react';
import type { Summary as SummaryData } from '@kestack/connect-plugin-video/api';
import {
  List,
  ListItem,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { cn } from '@kestack/web-platform/ui/foundations';
import { clock } from '../../../../logic/shared/index.ts';
import { type Player, usePlayingAt } from './player.ts';

const MOMENT = cn(
  rowClass(),
  'grid grid-cols-[3rem_minmax(0,1fr)] items-baseline gap-x-3',
);

const TIME = 'text-caption text-muted-foreground tabular-nums';

function Part({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const heading = useId();
  return (
    <section aria-labelledby={heading} className="flex flex-col gap-2">
      <h2
        id={heading}
        className="text-caption font-medium text-muted-foreground"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Chapters({
  chapters,
  player,
}: {
  readonly chapters: SummaryData['chapters'];
  readonly player: Player;
}) {
  const playing = usePlayingAt(player, chapters);
  if (chapters.length === 0) return null;
  return (
    <Part title="Chapters">
      <List navigable aria-label="Chapters">
        {chapters.map((chapter, index) => {
          const current = index === playing;
          return (
            <ListItem key={`${chapter.at}-${index}`} divider="none">
              <button
                type="button"
                {...ROW_DATA}
                aria-current={current ? 'time' : undefined}
                onClick={() => player.seek(chapter.at)}
                className={MOMENT}
              >
                <span className={TIME}>{clock(chapter.at)}</span>
                <span
                  className={cn(
                    'text-control text-pretty',
                    current ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {chapter.title}
                </span>
              </button>
            </ListItem>
          );
        })}
      </List>
    </Part>
  );
}

export function Summary({
  summary,
  player,
  headed,
  className,
}: {
  readonly summary: SummaryData;
  readonly player: Player;
  readonly headed: boolean;
  readonly className?: string;
}) {
  const overview = (
    <p className="max-w-prose text-body text-pretty whitespace-pre-line">
      {summary.overview}
    </p>
  );
  return (
    <div className={cn('flex flex-col gap-7', className)}>
      {headed ? <Part title="Summary">{overview}</Part> : overview}
      <Chapters chapters={summary.chapters} player={player} />
      {summary.points.length > 0 && (
        <Part title="Key points">
          <List navigable aria-label="Key points" className="max-w-prose">
            {summary.points.map((point, index) => (
              <ListItem key={`${point.at}-${index}`} divider="none">
                <button
                  type="button"
                  {...ROW_DATA}
                  onClick={() => player.seek(point.at)}
                  className={MOMENT}
                >
                  <span className={TIME}>{clock(point.at)}</span>
                  <span className="text-body text-pretty">{point.text}</span>
                </button>
              </ListItem>
            ))}
          </List>
        </Part>
      )}
    </div>
  );
}

export function NoSummary() {
  return (
    <p className="text-body text-muted-foreground">
      This video has no summary yet.
    </p>
  );
}
