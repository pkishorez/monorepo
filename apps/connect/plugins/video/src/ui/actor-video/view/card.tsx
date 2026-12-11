import {
  CircleAlertIcon,
  EllipsisIcon,
  FilmIcon,
  HardDriveDownloadIcon,
  PlayIcon,
  RotateCcwIcon,
  ScissorsIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { NotSaved } from '@kestack/connect-plugin/ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import type { Change, Shown } from '../logic/shared/index.ts';
import {
  durationOf,
  percentOf,
  savedOf,
  sizeOf,
  trimDoneOf,
  trimLineOf,
} from './format.ts';

const EASE_OUT = [0.32, 0.72, 0, 1] as const;

const lineOf = (video: Shown) => {
  if (video.state === 'queued') return 'Waiting to download';
  if (video.state === 'downloading')
    return `Downloading ${percentOf(video.progress)}`;
  if (video.state === 'failed') return video.error ?? 'Couldn’t download';
  if (video.copy?.state === 'keeping')
    return `Keeping on this device ${percentOf(video.copy.progress)}`;
  if (video.trimmedCopy?.state === 'keeping')
    return `Keeping the trimmed video ${percentOf(video.trimmedCopy.progress)}`;
  const edit = video.edit ?? null;
  if (edit !== null && video.trimming) return trimLineOf(edit);
  if (edit?.state === 'failed') return `Couldn’t trim: ${edit.error ?? ''}`;
  return [
    video.channel,
    video.saved === null
      ? sizeOf(video.size)
      : `Trimmed, ${savedOf(video.saved)} shorter`,
  ]
    .filter((part) => part !== null)
    .join(' · ');
};

const SAYS: Readonly<Record<Change['_tag'], string>> = {
  Save: 'Not saved',
  Again: 'Didn’t start again',
  Remove: 'Not removed',
  Trim: 'The trim didn’t start',
  Untrim: 'The trim goes on',
  Keep: 'Not kept on this device',
};

export function Under({
  video,
  online,
  onChangeRetried,
}: {
  readonly video: Shown;
  readonly online: boolean;
  readonly onChangeRetried: () => void;
}) {
  const { unsaved } = video;
  if (unsaved !== null)
    return (
      <NotSaved
        text={
          unsaved.why === null
            ? SAYS[unsaved.change._tag]
            : `${SAYS[unsaved.change._tag]}: ${unsaved.why}`
        }
        about={video.title ?? video.url}
        online={online}
        onRetry={onChangeRetried}
      />
    );
  if (video.lost)
    return (
      <p
        role="alert"
        className="truncate text-caption text-(--failed-foreground,var(--destructive))"
      >
        No longer on this device
      </p>
    );
  return (
    <p
      className={`truncate text-caption ${video.state === 'failed' ? 'text-(--failed-foreground,var(--destructive))' : 'text-muted-foreground'}`}
    >
      {lineOf(video)}
    </p>
  );
}

function Picture({ video }: { readonly video: Shown }) {
  const [broken, setBroken] = useState(false);
  const duration = durationOf(video.duration);
  const busy = video.state === 'queued' || video.state === 'downloading';
  return (
    <span className="relative block aspect-video w-full overflow-hidden rounded-xl bg-foreground/[0.055]">
      {video.thumbnail !== null && !broken ? (
        <img
          src={video.thumbnail}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className={`size-full object-cover transition-opacity duration-200 ease-out ${video.state === 'ready' ? '' : 'opacity-60'}`}
        />
      ) : (
        <span className="grid size-full place-items-center text-muted-foreground">
          <FilmIcon aria-hidden strokeWidth={1.5} className="size-8" />
        </span>
      )}
      {video.state === 'ready' && video.playable && (
        <span className="absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-150 ease-out group-hover/card:opacity-100 pointer-coarse:hidden">
          <span className="grid size-12 place-items-center rounded-full bg-black/55 text-white backdrop-blur-sm">
            <PlayIcon
              aria-hidden
              className="size-5 translate-x-px fill-current"
            />
          </span>
        </span>
      )}
      {video.state === 'failed' && (
        <span className="absolute inset-0 grid place-items-center bg-black/45 text-white">
          <CircleAlertIcon aria-hidden className="size-7" />
        </span>
      )}
      {duration !== null && (
        <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-caption text-white tabular-nums">
          {video.trimmed &&
          video.edit?.length !== null &&
          video.edit?.length !== undefined ? (
            <>
              <ScissorsIcon aria-label="Trimmed to" className="size-3" />
              {durationOf(video.edit.length)}
            </>
          ) : (
            duration
          )}
        </span>
      )}
      {(video.copy?.state === 'kept' ||
        video.trimmedCopy?.state === 'kept') && (
        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-caption text-white">
          <HardDriveDownloadIcon aria-hidden className="size-3.5" />
          On this device
        </span>
      )}
      {video.trimming && !busy && (
        <span
          role="progressbar"
          aria-label="Trim"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(trimDoneOf(video.edit!) * 100)}
          className="absolute inset-x-0 bottom-0 h-1 bg-black/25"
        >
          <span
            className="block h-full bg-primary transition-[width] duration-300 ease-out"
            style={{
              width: `${Math.max(trimDoneOf(video.edit!), 0.02) * 100}%`,
            }}
          />
        </span>
      )}
      {busy && (
        <span
          role="progressbar"
          aria-label="Download"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(video.progress * 100)}
          className="absolute inset-x-0 bottom-0 h-1 bg-black/25"
        >
          <span
            className={`block h-full bg-primary transition-[width] duration-300 ease-out ${video.state === 'queued' ? 'animate-pulse' : ''}`}
            style={{ width: `${Math.max(video.progress, 0.02) * 100}%` }}
          />
        </span>
      )}
    </span>
  );
}

function Actions({
  video,
  onKeep,
  onForget,
  onKeepTrimmed,
  onForgetTrimmed,
  onRetry,
  onRemove,
}: {
  readonly video: Shown;
  readonly onKeep: () => void;
  readonly onForget: () => void;
  readonly onKeepTrimmed: () => void;
  readonly onForgetTrimmed: () => void;
  readonly onRetry: () => void;
  readonly onRemove: () => void;
}) {
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Actions for ${video.title ?? video.url}`}
            className="-mr-2 shrink-0 text-muted-foreground"
          />
        }
      >
        <EllipsisIcon aria-hidden />
      </MenuTrigger>
      <MenuContent>
        {video.trimmed &&
          (video.trimmedCopy === null ? (
            <MenuItem disabled={!video.writable} onClick={onKeepTrimmed}>
              <HardDriveDownloadIcon aria-hidden />
              Keep trimmed on this device
            </MenuItem>
          ) : (
            <MenuItem onClick={onForgetTrimmed}>
              <XIcon aria-hidden />
              Remove trimmed from this device
            </MenuItem>
          ))}
        {video.copy === null ? (
          <MenuItem
            disabled={!video.writable || video.state !== 'ready'}
            onClick={onKeep}
          >
            <HardDriveDownloadIcon aria-hidden />
            Keep on this device
          </MenuItem>
        ) : (
          <MenuItem onClick={onForget}>
            <XIcon aria-hidden />
            Remove from this device
          </MenuItem>
        )}
        {video.state === 'failed' && (
          <MenuItem disabled={!video.writable} onClick={onRetry}>
            <RotateCcwIcon aria-hidden />
            Try again
          </MenuItem>
        )}
        <MenuSeparator />
        <MenuItem destructive disabled={!video.writable} onClick={onRemove}>
          <Trash2Icon aria-hidden />
          Remove
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

export function Card({
  video,
  online,
  onChangeRetried,
  onPlay,
  onKeep,
  onForget,
  onKeepTrimmed,
  onForgetTrimmed,
  onRetry,
  onRemove,
}: {
  readonly video: Shown;
  readonly online: boolean;
  readonly onChangeRetried: () => void;
  readonly onPlay: () => void;
  readonly onKeep: () => void;
  readonly onForget: () => void;
  readonly onKeepTrimmed: () => void;
  readonly onForgetTrimmed: () => void;
  readonly onRetry: () => void;
  readonly onRemove: () => void;
}) {
  const title = video.title ?? video.url;
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.15, ease: EASE_OUT } }}
      transition={{ duration: 0.24, ease: EASE_OUT }}
      className="group/card flex flex-col gap-2.5"
    >
      <button
        type="button"
        disabled={!video.playable}
        aria-label={video.playable ? `Play ${title}` : title}
        onClick={onPlay}
        className="block w-full rounded-xl outline-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-transform duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring enabled:active:scale-[0.985] disabled:cursor-default"
      >
        <Picture video={video} />
      </button>
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="line-clamp-2 text-control font-medium wrap-anywhere text-pretty">
            {title}
          </p>
          <Under
            video={video}
            online={online}
            onChangeRetried={onChangeRetried}
          />
        </div>
        <Actions
          video={video}
          onKeep={onKeep}
          onForget={onForget}
          onKeepTrimmed={onKeepTrimmed}
          onForgetTrimmed={onForgetTrimmed}
          onRetry={onRetry}
          onRemove={onRemove}
        />
      </div>
    </motion.li>
  );
}
