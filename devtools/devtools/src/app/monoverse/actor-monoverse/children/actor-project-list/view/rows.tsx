import { Button } from '@kestack/web-platform/ui/components/button';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import {
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import {
  ListCaption,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { EllipsisIcon, FolderTreeIcon, XIcon } from 'lucide-react';

import { shortenHome } from '../../../../server/rpc/contract/index.js';
import type { ProjectEntry } from '../../../../server/rpc/projects/contract/index.js';

export function ProjectRow({
  project,
  problem,
  onOpen,
  onRemove,
}: {
  readonly project: ProjectEntry;
  readonly problem: string | null;
  readonly onOpen: () => void;
  readonly onRemove: () => void;
}) {
  return (
    <ContextMenu
      label={project.name}
      className="flex items-center"
      items={
        <MenuItem destructive onClick={onRemove}>
          <XIcon />
          Remove from the list
        </MenuItem>
      }
    >
      <button
        type="button"
        onClick={onOpen}
        className={`${rowClass({ lines: 2 })} min-w-0 flex-1 text-left`}
      >
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-control bg-muted text-muted-foreground"
        >
          <FolderTreeIcon className="size-4" />
        </span>
        <ListText>
          <ListTitle>{project.name}</ListTitle>
          <ListCaption>
            {problem === null ? (
              shortenHome(project.path)
            ) : (
              <span className="text-destructive">{problem}</span>
            )}
          </ListCaption>
        </ListText>
      </button>
      <MenuTrigger
        render={
          <Button
            size="icon"
            variant="ghost"
            aria-label={`More for ${project.name}`}
          >
            <EllipsisIcon />
          </Button>
        }
      />
    </ContextMenu>
  );
}

export function RemovedRow({
  project,
  problem,
  onUndo,
}: {
  readonly project: ProjectEntry;
  readonly problem: string | null;
  readonly onUndo: () => void;
}) {
  return (
    <div
      role="status"
      className="flex min-h-16 items-center gap-3 pr-1 pl-3 text-body text-muted-foreground"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate">Removed {project.name}</span>
        {problem === null ? null : (
          <span className="block text-caption text-destructive">{problem}</span>
        )}
      </span>
      <Button variant="ghost" onClick={onUndo}>
        Undo
      </Button>
    </div>
  );
}
