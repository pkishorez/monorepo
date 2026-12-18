import {
  CopyIcon,
  EllipsisIcon,
  ExternalLinkIcon,
  SquareIcon,
} from 'lucide-react';
import {
  ListCaption,
  ListDot,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import {
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { toast } from '@kestack/web-platform/ui/components/toast';
import type { runningOf } from '../logic/shared/index.js';
import { shortFolder } from './place.js';

const copy = (folder: string) => {
  void navigator.clipboard.writeText(folder).then(
    () => toast.success('Folder copied'),
    () => toast.error('Couldn’t copy the folder'),
  );
};

export function AppRow({
  app: { name, folder, url },
  stale,
  stopping,
  onStop,
}: {
  readonly app: ReturnType<typeof runningOf>[number];
  readonly stale: boolean;
  readonly stopping: boolean;
  readonly onStop: () => void;
}) {
  return (
    <ListItem divider="dot">
      <ContextMenu
        label={name}
        disabled={stopping}
        items={
          <>
            <MenuItem
              render={<a href={url} target="_blank" rel="noreferrer" />}
            >
              <ExternalLinkIcon aria-hidden /> Open in a new tab
            </MenuItem>
            <MenuItem onClick={() => copy(folder)}>
              <CopyIcon aria-hidden /> Copy folder
            </MenuItem>
            <MenuSeparator />
            <MenuItem destructive onClick={onStop}>
              <SquareIcon aria-hidden /> Stop
            </MenuItem>
          </>
        }
      >
        <div className={rowClass({ lines: 2, press: false })}>
          <ListDot tone={stopping ? 'busy' : 'ready'} stale={stale} />
          <ListText>
            <ListTitle>{name}</ListTitle>
            <ListCaption>
              {stopping ? 'Stopping…' : shortFolder(folder)}
            </ListCaption>
          </ListText>
          {!stopping && (
            <span className="-mr-2 flex shrink-0 items-center gap-1">
              <Button
                size="sm"
                variant="secondary"
                aria-label={`Open ${name} in a new tab`}
                render={<a href={url} target="_blank" rel="noreferrer" />}
              >
                Open
              </Button>
              <MenuTrigger
                aria-label={`More for ${name}`}
                render={<Button size="icon-sm" variant="ghost" />}
              >
                <EllipsisIcon aria-hidden />
              </MenuTrigger>
            </span>
          )}
        </div>
      </ContextMenu>
    </ListItem>
  );
}
