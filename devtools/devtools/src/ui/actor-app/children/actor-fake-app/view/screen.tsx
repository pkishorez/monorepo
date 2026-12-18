import { CameraIcon } from 'lucide-react';
import { GalleryItem } from '@kestack/web-platform/ui/blocks/gallery';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@kestack/web-platform/ui/components/tooltip';
import type { PicturedStory } from '../logic/shared/index.js';
import { CALM_CLASS } from './progress.js';

const SIZES = {
  mobile: { width: 390, height: 844 },
  desktop: { width: 1440, height: 900 },
} as const;

export function Screen({
  story,
  size,
  isTaking,
  onTake,
}: {
  readonly story: PicturedStory;
  readonly size: keyof typeof SIZES;
  readonly isTaking: boolean;
  readonly onTake: () => void;
}) {
  const { width, height } = SIZES[size];
  const { [size]: shot, name } = story;
  const isWaiting = shot._tag === 'Waiting';
  const picture = isWaiting
    ? shot.before
    : shot._tag === 'Taken'
      ? shot.url
      : null;
  return (
    <figure className="flex flex-col gap-1">
      <div
        className="overflow-hidden rounded-surface bg-muted/40 outline outline-border"
        style={{ aspectRatio: width / height }}
      >
        {picture !== null && (
          <GalleryItem
            aria-label={name}
            caption={name}
            className="size-full"
            view={
              <img src={picture} alt={name} width={width} height={height} />
            }
          >
            <img
              src={picture}
              alt=""
              width={width}
              height={height}
              loading="lazy"
              className="size-full object-cover object-top transition-opacity duration-300 ease-out starting:opacity-0"
            />
          </GalleryItem>
        )}
        {isWaiting && picture === null && (
          <Skeleton className="size-full rounded-none" />
        )}
        {shot._tag === 'Missed' && (
          <p className="size-full overflow-y-auto p-3 text-caption text-pretty break-words text-destructive">
            {shot.reason}
          </p>
        )}
        {shot._tag === 'Absent' && (
          <p className="grid size-full place-items-center p-3 text-center text-caption text-muted-foreground">
            Not taken yet
          </p>
        )}
      </div>
      <figcaption className="flex items-start justify-between gap-1">
        <span className="min-w-0 py-2 text-label font-normal text-pretty first-letter:uppercase inline-block">
          {name}
        </span>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={`Take the screenshot of “${name}”`}
                disabled={isTaking}
                onClick={onTake}
                className={`text-muted-foreground ${CALM_CLASS}`}
              />
            }
          >
            {isWaiting ? <Spinner aria-hidden /> : <CameraIcon aria-hidden />}
          </TooltipTrigger>
          <TooltipContent>
            {shot._tag === 'Absent' ? 'Take screenshot' : 'Take again'}
          </TooltipContent>
        </Tooltip>
      </figcaption>
    </figure>
  );
}
