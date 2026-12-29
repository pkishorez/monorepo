import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Code } from '@kestack/web-platform/ui/blocks/code';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { PauseIcon, PlayIcon } from 'lucide-react';
import { keptFilm } from '../../../../../films/library.ts';
import { useTheme } from '../../../../theme.ts';
import type { FilmShape } from '../shape.ts';
import { clockText, screenElement, videoFile } from '../shared/index.ts';
import { Chapters } from './chapters.tsx';
import { Timeline } from './timeline.tsx';

export function Body(self: ViewPropsOf<typeof FilmShape>) {
  const { root, model, send } = self;
  const { scheme } = useTheme();
  const { score, code } = keptFilm(model.film);
  const live = self._tag === 'Live' ? self.state : null;
  const why = self._tag === 'Saved' ? self.state.why : null;
  return (
    <div {...root} className="space-y-5 pt-1 pb-6 sm:pt-3">
      <div
        style={{ aspectRatio: score.ratio }}
        className="relative mx-auto max-h-[calc(100dvh-14rem)] max-w-full overflow-hidden rounded-card ring-1 ring-foreground/8"
      >
        <Skeleton className="absolute inset-0 rounded-none" />
        {live && (
          <div id={screenElement(model.film)} className="absolute inset-0" />
        )}
        {self._tag === 'Saved' && (
          <video
            key={scheme}
            src={videoFile(model.film, scheme)}
            controls
            playsInline
            aria-label={score.title}
            className="absolute inset-0 size-full"
          />
        )}
      </div>

      <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2">
        {live && (
          <>
            <Button
              className="min-w-24"
              onClick={() =>
                send({ _tag: live.playing ? 'PauseAsked' : 'PlayAsked' })
              }
            >
              {live.playing ? (
                <PauseIcon aria-hidden />
              ) : (
                <PlayIcon aria-hidden />
              )}
              {live.playing ? 'Pause' : 'Play'}
            </Button>
            <span className="text-label text-muted-foreground tabular-nums">
              {clockText(live.t)} / {clockText(score.seconds)}
            </span>
          </>
        )}
        {why !== null && (
          <p className="min-w-0 flex-1 basis-60 text-label text-pretty text-muted-foreground">
            This is the saved video. {why}
          </p>
        )}
        <SegmentedControl<string>
          size="sm"
          className="ml-auto"
          aria-label="How to play it"
          value={self._tag === 'Saved' ? 'video' : 'live'}
          onValueChange={(form: string | null) => {
            if (form === 'live') send({ _tag: 'LiveAsked' });
            if (form === 'video') send({ _tag: 'VideoAsked' });
          }}
        >
          <SegmentedControlItem value="live">Live</SegmentedControlItem>
          <SegmentedControlItem value="video">Video</SegmentedControlItem>
        </SegmentedControl>
      </div>

      {live && (
        <Chapters
          film={model.film}
          t={live.t}
          onPick={(t) => send({ _tag: 'Sought', t })}
        />
      )}

      {live && (
        <Timeline
          film={model.film}
          t={live.t}
          seconds={score.seconds}
          onSeek={(t) => send({ _tag: 'Sought', t })}
        />
      )}

      <Code language="ts">{code}</Code>
    </div>
  );
}
