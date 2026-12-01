import { type ComponentProps, type ReactNode, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { RectangleHorizontalIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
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
  tabOf,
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
  readonly title: ReactNode;
  readonly subtitle: ReactNode;
  readonly end: ReactNode;
};

export type WatchProps = ViewPropsOf<typeof VideoScreenShape> & {
  readonly bar: WatchBar;
  readonly clip: ReactNode;
};

const BROKEN =
  'The short video didn’t load, so it can’t play. The summary, transcript and cuts still work.';

const LAYOUT =
  'group/watch mx-auto flex min-h-0 w-full flex-1 flex-col @4xl/page:grid @4xl/page:max-w-[96rem] @4xl/page:grid-cols-[minmax(0,1fr)_22rem] @4xl/page:grid-rows-[auto_minmax(0,1fr)] @4xl/page:gap-x-8 @4xl/page:pr-[max(2rem,env(safe-area-inset-right))] @4xl/page:pl-8';

const PLAYER_BLOCK =
  'shrink-0 @xl/page:px-4 @xl/page:pt-2 @3xl/page:px-8 @4xl/page:col-start-1 @4xl/page:row-start-1 @4xl/page:px-0 @4xl/page:group-data-[layout=theater]/watch:col-span-2';

const PLAYER_HEIGHT =
  'max-h-[50dvh] @3xl/page:max-h-[60dvh] @4xl/page:group-data-[layout=theater]/watch:max-h-[calc(100dvh-15rem)]';

const BESIDE =
  'hidden min-h-0 overflow-y-auto overscroll-contain @4xl/page:col-start-1 @4xl/page:row-start-2 @4xl/page:-mx-8 @4xl/page:block @4xl/page:px-8 @4xl/page:pt-4 @4xl/page:pb-[calc(1.5rem+env(safe-area-inset-bottom))]';

const TABS_COLUMN =
  'flex min-h-0 flex-1 flex-col @4xl/page:col-start-2 @4xl/page:pt-2 @4xl/page:group-data-[layout=split]/watch:row-span-2 @4xl/page:group-data-[layout=split]/watch:row-start-1 @4xl/page:group-data-[layout=theater]/watch:row-start-2';

const PANEL = 'relative min-h-0 flex-1 flex-col';

const SHOWN: Readonly<Record<'transcript' | 'cuts', string>> = {
  transcript:
    'hidden group-data-[tab=transcript]/watch:flex @4xl/page:group-data-[tab=summary]/watch:flex',
  cuts: 'hidden group-data-[tab=cuts]/watch:flex',
};

const drawnAlways: NonNullable<ComponentProps<typeof TabsPanel>['render']> = (
  part,
) => <div {...part} hidden={undefined} />;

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
  const layout = layoutOf(self);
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
  const toTheater = () =>
    send({
      _tag: 'LayoutChanged',
      layout: layout === 'theater' ? 'split' : 'theater',
    });
  const pick = (value: unknown) => {
    if (isTab(value)) send({ _tag: 'TabChanged', tab: value });
  };
  const tab = tabOf(self);
  const summary = summaryOf(self);
  const meta = metaLineOf(self);
  const title = titleOf(self);
  const cuts = (
    <span className="text-muted-foreground tabular-nums">
      {cutsOf(self).length}
    </span>
  );
  const summaryBody = (headed: boolean) =>
    summary === null ? (
      <NoSummary />
    ) : (
      <Summary summary={summary} player={player} headed={headed} />
    );
  return (
    <Page
      title={self.bar.title}
      subtitle={self.bar.subtitle}
      scroll={false}
      end={
        <>
          {self.bar.end}
          <Button
            variant={layout === 'theater' ? 'secondary' : 'ghost'}
            size="icon"
            aria-label="Theater"
            aria-pressed={layout === 'theater'}
            onClick={toTheater}
            className="hidden @4xl/page:inline-flex"
          >
            <RectangleHorizontalIcon aria-hidden />
          </Button>
        </>
      }
    >
      <div
        data-layout={layout}
        data-tab={tab}
        onKeyDown={(event) => keyed(event, player, toTheater)}
        className={LAYOUT}
      >
        <div className={PLAYER_BLOCK}>
          <div
            data-zone-gesture="disabled"
            className="relative flex justify-center bg-black @xl/page:overflow-hidden @xl/page:rounded-lg"
          >
            {shown.url === null || shown.url === broken ? (
              <div
                className={cn(
                  'flex aspect-video w-full items-center justify-center bg-muted px-6',
                  PLAYER_HEIGHT,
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
                  PLAYER_HEIGHT,
                )}
              />
            )}
            <Resumed
              at={keep.resumed}
              onStartOver={keep.startOver}
              onDone={keep.dismiss}
            />
          </div>
          {meta !== null && (
            <p className="px-4 pt-2.5 pb-1 text-caption text-muted-foreground tabular-nums @xl/page:px-0">
              {meta}
            </p>
          )}
        </div>
        <div data-beside className={BESIDE}>
          {summaryBody(true)}
        </div>
        <div className={TABS_COLUMN}>
          <Tabs
            value={shownTabOf(self, true)}
            onValueChange={pick}
            className="hidden shrink-0 gap-0 @4xl/page:flex"
          >
            <TabsList variant="line" aria-label="This video">
              <TabsTab value="transcript">Transcript</TabsTab>
              <TabsTab value="cuts">Cuts{cuts}</TabsTab>
            </TabsList>
          </Tabs>
          <Tabs
            value={tab}
            onValueChange={pick}
            className="min-h-0 flex-1 gap-0"
          >
            <TabsList
              data-under
              variant="line"
              aria-label="This video"
              className="shrink-0 @4xl/page:hidden"
            >
              <TabsTab value="summary">Summary</TabsTab>
              <TabsTab value="transcript">Transcript</TabsTab>
              <TabsTab value="cuts">Cuts{cuts}</TabsTab>
            </TabsList>
            <TabsPanel
              value="summary"
              className={cn(PANEL, '@4xl/page:hidden')}
            >
              <div className="absolute inset-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] @3xl/page:px-8">
                {summaryBody(false)}
              </div>
            </TabsPanel>
            <TabsPanel
              value="transcript"
              keepMounted
              render={drawnAlways}
              className={cn(PANEL, SHOWN.transcript)}
            >
              <Transcript
                lines={transcriptOf(self)}
                player={player}
                place={place}
                active={tab === 'transcript' || tab === 'summary'}
                resumed={keep.resumed}
                keeper={keep.keeper}
              />
            </TabsPanel>
            <TabsPanel
              value="cuts"
              keepMounted
              render={drawnAlways}
              className={cn(PANEL, SHOWN.cuts)}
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
      </div>
      {self.clip}
    </Page>
  );
}
