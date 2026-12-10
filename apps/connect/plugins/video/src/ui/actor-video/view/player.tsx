import { HardDriveDownloadIcon, XIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { Shown } from '../logic/shared/index.ts';
import { durationOf, percentOf } from './format.ts';

function Keep({
  video,
  onKeep,
  onForget,
}: {
  readonly video: Shown;
  readonly onKeep: () => void;
  readonly onForget: () => void;
}) {
  if (video.copy?.state === 'keeping')
    return (
      <Button variant="secondary" disabled>
        <Spinner aria-hidden />
        Keeping {percentOf(video.copy.progress)}
      </Button>
    );
  if (video.copy?.state === 'kept')
    return (
      <Button variant="secondary" onClick={onForget}>
        <XIcon aria-hidden />
        Remove from this device
      </Button>
    );
  return (
    <Button variant="secondary" disabled={!video.writable} onClick={onKeep}>
      <HardDriveDownloadIcon aria-hidden />
      Keep on this device
    </Button>
  );
}

export function Player({
  video,
  src,
  onClose,
  onKeep,
  onForget,
}: {
  readonly video: Shown | null;
  readonly src: string | null;
  readonly onClose: () => void;
  readonly onKeep: () => void;
  readonly onForget: () => void;
}) {
  const about = [video?.channel ?? null, durationOf(video?.duration ?? null)]
    .filter((part) => part !== null)
    .join(' · ');
  return (
    <Drawer
      open={video !== null}
      onOpenChange={(open: boolean) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent>
        <div className="-mx-1 overflow-hidden rounded-xl bg-black">
          {src === null ? (
            <div className="grid aspect-video place-items-center text-white/70">
              <Spinner aria-label="Opening the video" />
            </div>
          ) : (
            <video
              key={src}
              src={src}
              controls
              autoPlay
              playsInline
              preload="metadata"
              className="aspect-video w-full"
            />
          )}
        </div>
        <DrawerTitle className="line-clamp-2">
          {video?.title ?? video?.url ?? ''}
        </DrawerTitle>
        {about !== '' && <DrawerDescription>{about}</DrawerDescription>}
        <DrawerActions>
          {video !== null && (
            <Keep video={video} onKeep={onKeep} onForget={onForget} />
          )}
          <DrawerClose render={<Button />}>Done</DrawerClose>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
