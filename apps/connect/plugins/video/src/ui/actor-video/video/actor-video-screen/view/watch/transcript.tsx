import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type { Line } from '@kestack/connect-plugin-video/api';
import {
  List,
  ListItem,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { clock } from '../../../../logic/shared/index.ts';
import type { Place } from '../../logic/shared/index.ts';
import type { Keeper } from './keep.ts';
import { type Player, usePlaying } from './player.ts';
import { useWindowed } from './windowed.ts';

const SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
]);

const behavior = (): ScrollBehavior =>
  matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

const LINE = cn(
  rowClass(),
  'grid grid-cols-[3rem_minmax(0,1fr)] items-baseline gap-x-3',
);

const guess = (text: string) => {
  const wide = innerWidth >= 1024;
  const column = wide ? 300 : Math.max(160, innerWidth - 96);
  const rows = Math.max(1, Math.ceil((text.length * 8) / column));
  return 20 + 24 * rows;
};

export function Transcript({
  lines,
  player,
  place,
  active,
  resumed,
  keeper,
}: {
  readonly lines: ReadonlyArray<Line>;
  readonly player: Player;
  readonly place: Place | null;
  readonly active: boolean;
  readonly resumed: number | null;
  readonly keeper: Keeper;
}) {
  const playing = usePlaying(player, lines);
  const [following, setFollowing] = useState(true);
  const asked = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);
  const keyOf = useCallback((index: number) => String(index), []);
  const estimate = useCallback(
    (index: number) => guess(lines[index]?.text ?? ''),
    [lines],
  );
  const rows = useWindowed({
    count: lines.length,
    keyOf,
    estimate,
    scroller,
    live: active,
    onTop: active ? keeper.transcriptRow : undefined,
  });
  const followed = active && following;

  useEffect(() => keeper.following(following), [following, keeper]);

  const opened = useRef(false);
  useLayoutEffect(() => {
    if (opened.current || place === null || !active || lines.length === 0)
      return;
    opened.current = true;
    setFollowing(place.following);
    if (!place.following)
      rows.hold(Math.min(place.transcriptRow, lines.length - 1));
  }, [place, active, lines.length]);

  useEffect(() => {
    if (resumed !== null) asked.current = true;
  }, [resumed]);

  useEffect(() => {
    if (!followed || playing < 0) return;
    if (!(player.playing() || asked.current)) return;
    asked.current = false;
    rows.show(playing, behavior());
  }, [playing, followed]);

  useEffect(() => {
    const holder = scroller.current;
    if (holder === null) return;
    const away = () => setFollowing(false);
    const key = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.has(event.key) && event.target === holder) away();
    };
    holder.addEventListener('wheel', away, { passive: true });
    holder.addEventListener('touchmove', away, { passive: true });
    holder.addEventListener('keydown', key);
    return () => {
      holder.removeEventListener('wheel', away);
      holder.removeEventListener('touchmove', away);
      holder.removeEventListener('keydown', key);
    };
  }, []);

  const backToNow = () => {
    asked.current = true;
    setFollowing(true);
    if (playing >= 0) rows.show(playing, behavior());
  };

  return (
    <div className="relative h-full">
      <div
        ref={scroller}
        tabIndex={-1}
        className="absolute inset-0 overflow-y-auto overscroll-contain px-4 pt-2 pb-[calc(4.5rem+env(safe-area-inset-bottom))] outline-none @3xl/screen:px-8 group-data-split/watch:-mx-8"
      >
        {lines.length === 0 ? (
          <p className="py-3 text-body text-muted-foreground">
            Nothing was said.
          </p>
        ) : (
          <div
            ref={rows.list}
            style={{ paddingTop: rows.before, paddingBottom: rows.after }}
          >
            <List aria-label="Transcript">
              {lines.slice(rows.start, rows.end).map((line, at) => {
                const index = rows.start + at;
                const current = index === playing;
                return (
                  <ListItem key={index} divider="none">
                    <button
                      type="button"
                      {...ROW_DATA}
                      ref={rows.measure}
                      data-index={index}
                      aria-current={current || undefined}
                      onClick={() => {
                        asked.current = true;
                        setFollowing(true);
                        player.seek(line.start);
                      }}
                      className={LINE}
                    >
                      <span className="text-caption text-muted-foreground tabular-nums">
                        {clock(line.start)}
                      </span>
                      <span
                        className={cn(
                          'text-body text-pretty transition-colors duration-150 ease-out motion-reduce:transition-none',
                          current ? 'text-foreground' : 'text-muted-foreground',
                        )}
                      >
                        {line.text}
                      </span>
                    </button>
                  </ListItem>
                );
              })}
            </List>
          </div>
        )}
      </div>
      {!following && lines.length > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] flex justify-center">
          <Button
            variant="secondary"
            onClick={backToNow}
            className="pointer-events-auto"
          >
            Back to now
          </Button>
        </div>
      )}
    </div>
  );
}
