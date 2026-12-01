import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useState,
} from 'react';
import { RectangleHorizontalIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { StackScreen, useWide } from '@kestack/web-platform/ui/blocks/stack';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { VideoScreenShape } from '../../logic/shared/index.ts';
import {
  cutsOf,
  isTab,
  layoutOf,
  metaLineOf,
  placeOf,
  playerOf,
  shownTabOf,
  summaryOf,
  titleOf,
  transcriptOf,
} from '../../logic/shared/selectors/index.ts';
import { Cuts } from './cuts.tsx';
import { useKeep } from './keep.ts';
import { Player, SKIP } from './player.ts';
import { Resumed } from './resume.tsx';
import { NoSummary, Summary } from './summary.tsx';
import { Transcript } from './transcript.tsx';

export type WatchBar = {
  readonly start: ReactNode;
  readonly title: ReactNode;
  readonly subtitle: ReactNode;
  readonly end: ReactNode;
};

export type WatchProps = ViewPropsOf<typeof VideoScreenShape> & {
  readonly bar: WatchBar;
  readonly clip: ReactNode;
};

const SPLIT = 960;

const BROKEN =
  'The short video didn’t load, so it can’t play. The summary, transcript and cuts still work.';

const useSplit = () => {
  const [split, setSplit] = useState(false);
  const measure = useCallback((element: HTMLDivElement | null) => {
    if (element === null) return;
    const read = () => setSplit(element.getBoundingClientRect().width >= SPLIT);
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [split, measure] as const;
};

const TYPING = 'input, textarea, select, [contenteditable], [role="menu"]';

const keyed = (
  event: KeyboardEvent<HTMLElement>,
  player: Player,
  onTheater: () => void,
) => {
  if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey)
    return;
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest(TYPING)) return;
  const pressable = target?.closest('button, a, video, [role="tab"]') ?? null;
  switch (event.key) {
    case 'k':
      player.toggle();
      break;
    case ' ':
      if (pressable !== null) return;
      player.toggle();
      break;
    case 'j':
      player.skip(-SKIP);
      break;
    case 'l':
      player.skip(SKIP);
      break;
    case 't':
      onTheater();
      break;
    default:
      return;
  }
  event.preventDefault();
};

export function Watch(self: WatchProps) {
  const [player] = useState(() => new Player());
  const [broken, setBroken] = useState<string | null>(null);
  const [split, measure] = useSplit();
  const wide = useWide();
  const theater = split && layoutOf(self) === 'theater';
  const shown = playerOf(self);
  const place = placeOf(self);
  const { send } = self;
  const keep = useKeep({
    player,
    place,
    tuning: { speed: shown.speed, volume: shown.volume, muted: shown.muted },
    onPlace: (kept) => send({ _tag: 'PlaceKept', ...kept }),
    onTuning: (tuning) => send({ _tag: 'PlayerChanged', ...tuning }),
  });
  const toTheater = () => {
    if (split)
      send({ _tag: 'LayoutChanged', layout: theater ? 'split' : 'theater' });
  };
  const tab = shownTabOf(self, split);
  const summary = summaryOf(self);
  const meta = metaLineOf(self);
  const title = titleOf(self);
  const summaryBody = (headed: boolean) =>
    summary === null ? (
      <NoSummary />
    ) : (
      <Summary summary={summary} player={player} headed={headed} />
    );
  return (
    <StackScreen
      scroll={false}
      barClassName={split ? 'max-w-[96rem]' : ''}
      swipe={self.model.sheet === 'none' && self.model.playing === null}
      start={self.bar.start}
      title={wide ? self.bar.title : undefined}
      subtitle={wide ? self.bar.subtitle : undefined}
      end={
        <>
          {self.bar.end}
          {split && (
            <Button
              variant={theater ? 'secondary' : 'ghost'}
              size="icon"
              aria-label="Theater"
              aria-pressed={theater}
              onClick={toTheater}
            >
              <RectangleHorizontalIcon aria-hidden />
            </Button>
          )}
        </>
      }
    >
      <div
        ref={measure}
        data-layout={theater ? 'theater' : 'split'}
        data-split={split || undefined}
        onKeyDown={(event) => keyed(event, player, toTheater)}
        className={cn(
          'group/watch mx-auto flex min-h-0 w-full flex-1 flex-col',
          split &&
            'grid max-w-[96rem] grid-cols-[minmax(0,1fr)_22rem] grid-rows-[auto_minmax(0,1fr)] gap-x-8 pr-[max(2rem,env(safe-area-inset-right))] pl-[max(2rem,env(safe-area-inset-left))]',
        )}
      >
        <div
          className={cn(
            'shrink-0',
            split && 'col-start-1 row-start-1 pt-2',
            theater && 'col-span-2',
            wide && !split && 'px-4 pt-2 @3xl/screen:px-8',
          )}
        >
          <div
            data-zone-gesture="disabled"
            className={cn(
              'relative flex justify-center bg-black',
              wide && 'overflow-hidden rounded-lg',
            )}
          >
            {shown.url === null || shown.url === broken ? (
              <div
                className={cn(
                  'flex aspect-video w-full items-center justify-center bg-muted px-6',
                  wide ? 'max-h-[60dvh]' : 'max-h-[50dvh]',
                )}
              >
                <p
                  role="status"
                  className="max-w-sm text-center text-caption text-balance text-muted-foreground"
                >
                  {shown.url === null ? shown.unplayable : BROKEN}
                </p>
              </div>
            ) : (
              <video
                key={shown.url}
                ref={player.attach}
                src={shown.url}
                onError={() => setBroken(shown.url)}
                poster={shown.poster ?? undefined}
                aria-label={title ?? 'The short video'}
                controls
                playsInline
                preload="metadata"
                className={cn(
                  'block aspect-video w-full bg-black',
                  theater
                    ? 'max-h-[calc(100dvh-15rem)]'
                    : wide
                      ? 'max-h-[60dvh]'
                      : 'max-h-[50dvh]',
                )}
              />
            )}
            <Resumed
              at={keep.resumed}
              onStartOver={keep.startOver}
              onDone={keep.dismiss}
            />
          </div>
          {wide ? (
            meta !== null && (
              <p className="pt-2.5 pb-1 text-caption text-muted-foreground tabular-nums">
                {meta}
              </p>
            )
          ) : (
            <div className="px-4 pt-3 pb-2 @3xl/screen:px-8">
              {title !== null && (
                <h1 className="line-clamp-2 text-bar text-pretty">{title}</h1>
              )}
              {meta !== null && (
                <p className="mt-0.5 text-caption text-muted-foreground tabular-nums">
                  {meta}
                </p>
              )}
            </div>
          )}
        </div>
        {split && (
          <div className="col-start-1 row-start-2 -mx-8 min-h-0 overflow-y-auto overscroll-contain px-8 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            {summaryBody(true)}
          </div>
        )}
        <Tabs
          value={tab}
          onValueChange={(value) => {
            if (isTab(value)) send({ _tag: 'TabChanged', tab: value });
          }}
          className={cn(
            'min-h-0 flex-1 gap-0',
            split && 'col-start-2 pt-2',
            split && (theater ? 'row-start-2' : 'row-span-2 row-start-1'),
          )}
        >
          <TabsList variant="line" aria-label="This video" className="shrink-0">
            {!split && <TabsTab value="summary">Summary</TabsTab>}
            <TabsTab value="transcript">Transcript</TabsTab>
            <TabsTab value="cuts">
              Cuts
              <span className="text-muted-foreground tabular-nums">
                {cutsOf(self).length}
              </span>
            </TabsTab>
          </TabsList>
          {!split && (
            <TabsPanel value="summary" className="relative min-h-0 flex-1">
              <div className="absolute inset-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] @3xl/screen:px-8">
                {summaryBody(false)}
              </div>
            </TabsPanel>
          )}
          <TabsPanel
            value="transcript"
            keepMounted
            className="relative min-h-0 flex-1"
          >
            <Transcript
              lines={transcriptOf(self)}
              player={player}
              place={place}
              active={tab === 'transcript'}
              resumed={keep.resumed}
              keeper={keep.keeper}
            />
          </TabsPanel>
          <TabsPanel
            value="cuts"
            keepMounted
            className="relative min-h-0 flex-1"
          >
            <Cuts
              {...self}
              player={player}
              place={place}
              active={tab === 'cuts'}
              keeper={keep.keeper}
            />
          </TabsPanel>
        </Tabs>
      </div>
      {self.clip}
    </StackScreen>
  );
}
