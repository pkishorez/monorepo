import { useMemo } from 'react';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { Gallery, GalleryItem } from '@kestack/web-platform/ui/blocks/gallery';
import { cn } from '@kestack/web-platform/ui/foundations';
import { CheckIcon, ChevronRightIcon, XIcon } from 'lucide-react';

import type {
  Run,
  ShotSize,
  StoryShots,
} from '../../../../../../server/rpc/shots/contract/index.js';
import {
  groupsOf,
  isWaiting,
  picturedIn,
  type Model,
} from '../logic/shared/index.js';

const shapes: Readonly<Record<ShotSize, string>> = {
  mobile: 'aspect-[390/844]',
  desktop: 'aspect-[1440/900]',
};

const columns: Readonly<Record<ShotSize, string>> = {
  mobile: 'grid-cols-2 @md/page:grid-cols-3 @2xl/page:grid-cols-4',
  desktop: 'grid-cols-1 @md/page:grid-cols-2',
};

export function Pictures({
  model,
  stories,
  onOpen,
  onOutput,
}: {
  readonly model: Model;
  readonly stories: ReadonlyArray<StoryShots>;
  readonly onOpen: (story: string | null) => void;
  readonly onOutput: (story: string) => void;
}) {
  const { size, opened } = model;
  const pictured = picturedIn({ stories, size });
  const at = opened === null ? -1 : pictured.indexOf(opened);
  const groups = useMemo(() => groupsOf(stories), [stories]);
  return (
    <Gallery
      index={at === -1 ? null : at}
      onIndexChange={(index) =>
        onOpen(index === null ? null : (pictured[index] ?? null))
      }
    >
      {groups.map((group) => (
        <section key={group.opening.id} aria-label={group.opening.name}>
          <h2 className="pt-6 pb-3 text-control font-medium">
            {group.opening.name}
          </h2>
          <ul className={cn('grid gap-x-4 gap-y-5', columns[size])}>
            {group.stories.map((story) => (
              <li key={story.id} className="min-w-0">
                <Picture
                  story={story}
                  size={size}
                  waiting={isWaiting(model, story.id, size)}
                />
                <button
                  type="button"
                  className="flex min-h-11 w-full items-center gap-1.5 text-left text-caption outline-none focus-visible:underline pointer-fine:min-h-8"
                  aria-label={`What playing “${story.name}” said`}
                  onClick={() => onOutput(story.id)}
                >
                  <Mark run={story.runs[size]} />
                  <span className="min-w-0 flex-1 truncate">{story.name}</span>
                  <ChevronRightIcon
                    aria-hidden
                    className="size-3.5 shrink-0 text-muted-foreground"
                  />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Gallery>
  );
}

function Mark({ run }: { readonly run: Run | null }) {
  if (run === null) return null;
  return run.failure === null ? (
    <CheckIcon
      aria-label="It worked"
      className="size-3.5 shrink-0 text-added"
    />
  ) : (
    <XIcon
      aria-label="It failed"
      className="size-3.5 shrink-0 text-destructive"
    />
  );
}

function Picture({
  story: { name, pictures, runs },
  size,
  waiting,
}: {
  readonly story: StoryShots;
  readonly size: ShotSize;
  readonly waiting: boolean;
}) {
  const picture = pictures[size];
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-surface bg-muted ring-1 ring-border/70',
        shapes[size],
      )}
    >
      {picture === null ? (
        <p className="grid h-full place-items-center p-3 text-center text-caption text-pretty text-muted-foreground">
          {waiting ? null : (runs[size]?.failure ?? 'No picture')}
        </p>
      ) : (
        <GalleryItem
          aria-label={name}
          caption={name}
          className="h-full"
          view={
            <img
              src={picture}
              alt={name}
              draggable={false}
              className="max-h-full max-w-full object-contain"
            />
          }
        >
          <img
            src={picture}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className={cn(
              'size-full object-cover object-top transition-opacity duration-200 ease-out',
              waiting && 'opacity-40',
            )}
          />
        </GalleryItem>
      )}
      {waiting ? (
        <span
          role="status"
          aria-label={`Taking ${name}`}
          className="pointer-events-none absolute inset-0 grid place-items-center"
        >
          <Spinner />
        </span>
      ) : null}
    </div>
  );
}
