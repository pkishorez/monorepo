import { HardDriveDownloadIcon, Maximize2Icon, XIcon } from 'lucide-react';
import type { ReactNode, RefObject } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { Shown } from '../logic/shared/index.ts';
import { durationOf, percentOf, savedOf } from './format.ts';

export type Version = 'original' | 'trimmed';

function Keep({
  video,
  version,
  onKeep,
  onForget,
}: {
  readonly video: Shown;
  readonly version: Version;
  readonly onKeep: () => void;
  readonly onForget: () => void;
}) {
  const copy = version === 'trimmed' ? video.trimmedCopy : video.copy;
  const what = version === 'trimmed' ? 'trimmed video' : 'video';
  if (copy?.state === 'keeping')
    return (
      <Button variant="secondary" disabled>
        <Spinner aria-hidden />
        Keeping {percentOf(copy.progress)}
      </Button>
    );
  if (copy?.state === 'kept')
    return (
      <Button
        variant="secondary"
        aria-label={`Remove the ${what} from this device`}
        onClick={onForget}
      >
        <XIcon aria-hidden />
        Remove from this device
      </Button>
    );
  return (
    <Button
      variant="secondary"
      aria-label={`Keep the ${what} on this device`}
      disabled={!video.writable}
      onClick={onKeep}
    >
      <HardDriveDownloadIcon aria-hidden />
      Keep on this device
    </Button>
  );
}

export function Versions({
  video,
  version,
  onVersion,
}: {
  readonly video: Shown;
  readonly version: Version;
  readonly onVersion: (version: Version) => void;
}) {
  if (!video.trimmed) return null;
  const length = video.edit?.length ?? null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <SegmentedControl<Version>
        aria-label="Which video plays"
        size="sm"
        value={version}
        onValueChange={(next) => next !== null && onVersion(next)}
      >
        <SegmentedControlItem value="original">
          Original
          <span className="text-muted-foreground tabular-nums">
            {durationOf(video.duration)}
          </span>
        </SegmentedControlItem>
        <SegmentedControlItem value="trimmed">
          Trimmed
          <span className="text-muted-foreground tabular-nums">
            {durationOf(length)}
          </span>
        </SegmentedControlItem>
      </SegmentedControl>
      {video.saved !== null && (
        <span className="text-caption text-muted-foreground tabular-nums">
          {savedOf(video.saved)} shorter
        </span>
      )}
    </div>
  );
}

export function Screen({
  src,
  at,
  playerRef,
  onTime,
  className,
}: {
  readonly src: string | null;
  readonly at: RefObject<number>;
  readonly playerRef?: RefObject<HTMLVideoElement | null>;
  readonly onTime: (seconds: number) => void;
  readonly className?: string;
}) {
  return (
    <div className={`overflow-hidden bg-black ${className ?? ''}`}>
      {src === null ? (
        <div className="grid aspect-video size-full place-items-center text-white/70">
          <Spinner aria-label="Opening the video" />
        </div>
      ) : (
        <video
          key={src}
          ref={playerRef}
          src={src}
          controls
          autoPlay
          playsInline
          preload="metadata"
          onLoadedMetadata={(event) => {
            const start = at.current;
            if (start > 0 && start < event.currentTarget.duration)
              event.currentTarget.currentTime = start;
          }}
          onTimeUpdate={(event) => onTime(event.currentTarget.currentTime)}
          className="size-full"
        />
      )}
    </div>
  );
}

export function Player({
  video,
  open,
  version,
  screen,
  trim,
  onClose,
  onVersion,
  onWatch,
  onKeep,
  onForget,
}: {
  readonly video: Shown | null;
  readonly open: boolean;
  readonly version: Version;
  readonly screen: ReactNode;
  readonly trim: ReactNode;
  readonly onClose: () => void;
  readonly onVersion: (version: Version) => void;
  readonly onWatch: () => void;
  readonly onKeep: () => void;
  readonly onForget: () => void;
}) {
  const about = [video?.channel ?? null, durationOf(video?.duration ?? null)]
    .filter((part) => part !== null)
    .join(' · ');
  return (
    <Drawer
      open={open}
      onOpenChange={(next: boolean) => {
        if (!next) onClose();
      }}
    >
      <DrawerContent>
        <div className="relative -mx-1 shrink-0">
          {screen}
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Watch full screen, with the transcript"
            onClick={onWatch}
            className="absolute top-2 right-2 bg-black/55 text-white backdrop-blur-sm hover:bg-black/70 hover:text-white"
          >
            <Maximize2Icon aria-hidden />
          </Button>
        </div>
        <DrawerTitle className="line-clamp-2 shrink-0">
          {video?.title ?? video?.url ?? ''}
        </DrawerTitle>
        {about !== '' && <DrawerDescription>{about}</DrawerDescription>}
        {video !== null && (
          <Versions video={video} version={version} onVersion={onVersion} />
        )}
        {trim}
        <DrawerActions>
          {video !== null && (
            <Keep
              video={video}
              version={version}
              onKeep={onKeep}
              onForget={onForget}
            />
          )}
          <DrawerClose render={<Button />}>Done</DrawerClose>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
