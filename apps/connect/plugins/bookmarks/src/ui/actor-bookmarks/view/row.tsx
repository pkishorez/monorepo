import {
  CircleCheckIcon,
  CircleDotIcon,
  EllipsisIcon,
  PlayIcon,
  TagIcon,
  Trash2Icon,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { NotSaved } from '@kestack/connect-plugin/ui';
import { SwipeRow } from '@kestack/web-platform/recipes/swipe-row';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import type { Shown } from '../logic/shared/index.ts';

const EASE_OUT = [0.32, 0.72, 0, 1] as const;

const SAVED_ON = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
});

function Icon({ bookmark }: { readonly bookmark: Shown }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="mt-0.5 grid size-9 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-foreground/[0.055] text-label text-muted-foreground uppercase select-none pointer-fine:size-8">
      {bookmark.icon !== null && !broken ? (
        <img
          src={bookmark.icon}
          alt=""
          width={20}
          height={20}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="size-5 object-contain"
        />
      ) : (
        bookmark.site.charAt(0)
      )}
    </span>
  );
}

function Tags({
  tags,
  onTag,
}: {
  readonly tags: ReadonlyArray<string>;
  readonly onTag: (tag: string) => void;
}) {
  if (tags.length === 0) return null;
  return (
    <ul aria-label="Tags" className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <li key={tag}>
          <button
            type="button"
            aria-label={`Show only links tagged ${tag}`}
            onClick={() => onTag(tag)}
            className="relative inline-flex h-6 items-center rounded-full bg-foreground/[0.055] px-2 text-caption text-muted-foreground outline-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-colors duration-150 ease-out after:absolute after:-inset-1.5 hover:bg-foreground/10 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/10"
          >
            {tag}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Actions({
  bookmark,
  onRead,
  onTags,
  onVideo,
  onRemove,
}: {
  readonly bookmark: Shown;
  readonly onRead: (read: boolean) => void;
  readonly onTags: () => void;
  readonly onVideo: () => void;
  readonly onRemove: () => void;
}) {
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Actions for ${bookmark.title}`}
            className="-mr-1 shrink-0 text-muted-foreground"
          />
        }
      >
        <EllipsisIcon aria-hidden />
      </MenuTrigger>
      <MenuContent>
        <MenuItem
          disabled={!bookmark.writable}
          onClick={() => onRead(!bookmark.read)}
        >
          {bookmark.read ? (
            <CircleDotIcon aria-hidden />
          ) : (
            <CircleCheckIcon aria-hidden />
          )}
          {bookmark.read ? 'Mark as unread' : 'Mark as read'}
        </MenuItem>
        <MenuItem disabled={!bookmark.writable} onClick={onTags}>
          <TagIcon aria-hidden />
          Edit tags
        </MenuItem>
        {bookmark.video && (
          <MenuItem onClick={onVideo}>
            <PlayIcon aria-hidden />
            Save to Video
          </MenuItem>
        )}
        <MenuSeparator />
        <MenuItem destructive disabled={!bookmark.writable} onClick={onRemove}>
          <Trash2Icon aria-hidden />
          Remove
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

function Under({
  bookmark,
  noVideo,
  online,
  onRetry,
}: {
  readonly bookmark: Shown;
  readonly noVideo: boolean;
  readonly online: boolean;
  readonly onRetry: () => void;
}) {
  if (bookmark.unsaved !== null)
    return (
      <NotSaved
        text="Change not saved"
        about={bookmark.title}
        online={online}
        onRetry={onRetry}
      />
    );
  if (noVideo)
    return (
      <span
        role="alert"
        className="truncate text-caption text-(--failed-foreground,var(--destructive))"
      >
        The Video app can’t be reached from here
      </span>
    );
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-caption text-muted-foreground">
      <span className="truncate">{bookmark.site}</span>
      <span aria-hidden>·</span>
      <span className="shrink-0 tabular-nums">
        {SAVED_ON.format(bookmark.savedAt)}
      </span>
      {bookmark.metaFetchedAt === null && (
        <span className="shrink-0 animate-pulse">· Reading page…</span>
      )}
    </span>
  );
}

export function Row({
  bookmark,
  noVideo,
  online,
  onOpen,
  onRead,
  onTags,
  onTag,
  onVideo,
  onRemove,
  onRetry,
}: {
  readonly bookmark: Shown;
  readonly noVideo: boolean;
  readonly online: boolean;
  readonly onOpen: () => void;
  readonly onRead: (read: boolean) => void;
  readonly onTags: () => void;
  readonly onTag: (tag: string) => void;
  readonly onVideo: () => void;
  readonly onRemove: () => void;
  readonly onRetry: () => void;
}) {
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.15, ease: EASE_OUT } }}
      transition={{ duration: 0.24, ease: EASE_OUT }}
    >
      <SwipeRow
        direction="left"
        enabled={bookmark.writable}
        sounds={false}
        onSwipe={onRemove}
        className="rounded-2xl"
      >
        <div
          data-read={bookmark.read || undefined}
          className="group/row flex w-full items-start gap-3 px-2 py-3 pointer-fine:py-2.5"
        >
          <span
            aria-hidden
            className="mt-[15px] size-2 shrink-0 rounded-full bg-primary transition-opacity duration-200 ease-out group-data-read/row:opacity-0 pointer-fine:mt-[13px]"
          />
          <Icon bookmark={bookmark} />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="relative flex min-w-0 flex-col gap-0.5">
              <a
                href={bookmark.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onOpen}
                className="line-clamp-2 text-control font-medium wrap-anywhere text-pretty text-foreground outline-none transition-colors duration-200 ease-out [-webkit-tap-highlight-color:transparent] group-data-read/row:font-normal group-data-read/row:text-muted-foreground after:absolute after:-inset-1 after:rounded-lg focus-visible:after:outline-2 focus-visible:after:outline-ring"
              >
                {!bookmark.read && <span className="sr-only">Unread: </span>}
                {bookmark.title}
              </a>
              <Under
                bookmark={bookmark}
                noVideo={noVideo}
                online={online}
                onRetry={onRetry}
              />
            </div>
            <Tags tags={bookmark.tags} onTag={onTag} />
            {bookmark.video && (
              <Button
                variant="secondary"
                size="sm"
                onClick={onVideo}
                className="w-fit"
              >
                <PlayIcon aria-hidden />
                Save to Video
              </Button>
            )}
          </div>
          <Actions
            bookmark={bookmark}
            onRead={onRead}
            onTags={onTags}
            onVideo={onVideo}
            onRemove={onRemove}
          />
        </div>
      </SwipeRow>
    </motion.li>
  );
}
