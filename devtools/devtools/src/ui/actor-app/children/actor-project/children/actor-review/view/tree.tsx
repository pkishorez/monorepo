import { ChevronDownIcon, ChevronRightIcon } from 'lucide-react';
import { List, ListItem, rowClass } from '@kestack/web-platform/ui/blocks/list';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import { cn } from '@kestack/web-platform/ui/foundations';
import { Lines } from '../../../../../view/shared/index.js';
import { checkOf, doneOf, rowsIn } from '../shared/index.js';
import type { FileRow, FolderRow } from '../shared/index.js';
import type { Self } from './self.js';
import { CHECK } from './styles.js';
import { Tag } from './tag.js';

const indent = (depth: number) => ({ paddingInlineStart: `${depth}rem` });

const ROW =
  'transition-colors duration-150 ease-out hover:bg-foreground/5 has-focus-visible:bg-foreground/5';

const UNCHANGED = 'min-h-8 py-1 opacity-50 pointer-fine:py-1';

export function Tree(self: Self) {
  return (
    <List aria-label="Changed files">
      {rowsIn(self).map((row) =>
        row.kind === 'folder' ? (
          <Folder key={`d:${row.folder.path}`} {...self} row={row} />
        ) : (
          <File key={`f:${row.leaf.path}`} {...self} row={row} />
        ),
      )}
    </List>
  );
}

function Folder(self: Self & { readonly row: FolderRow }) {
  const { send, row } = self;
  const check = checkOf(row);
  const done = doneOf(row);
  const changed = row.paths.length > 0;
  return (
    <ListItem divider="none">
      <div
        className={cn(rowClass({ press: false }), changed ? ROW : UNCHANGED)}
      >
        <span style={indent(row.depth)} className="flex shrink-0">
          {changed ? (
            <Checkbox
              className={CHECK}
              aria-label={`Reviewed every file in ${row.folder.name}`}
              checked={check === 'some' ? 'indeterminate' : check === 'all'}
              onCheckedChange={() =>
                send({
                  _tag: 'Marked',
                  paths: row.paths,
                  reviewed: check !== 'all',
                })
              }
            />
          ) : (
            <span className="size-4" />
          )}
        </span>
        <button
          type="button"
          aria-expanded={changed ? row.open : undefined}
          disabled={!changed}
          onClick={() => send({ _tag: 'FolderToggled', path: row.folder.path })}
          className="flex min-w-0 flex-1 items-center gap-1.5 self-stretch text-left outline-none focus-visible:outline-2 focus-visible:outline-ring"
        >
          {changed &&
            (row.open ? (
              <ChevronDownIcon aria-hidden className="size-4 shrink-0" />
            ) : (
              <ChevronRightIcon aria-hidden className="size-4 shrink-0" />
            ))}
          <span className="truncate font-mono text-label">
            {row.folder.name}/
          </span>
          {row.badge !== null && (
            <Badge
              variant={row.badge === 'removed' ? 'destructive' : 'outline'}
            >
              {row.badge}
            </Badge>
          )}
        </button>
        {done !== '' && (
          <span className="min-w-14 shrink-0 text-right text-caption text-muted-foreground tabular-nums">
            {done}
          </span>
        )}
        {changed && (
          <span className="max-sm:hidden">
            <Lines added={row.added} removed={row.removed} />
          </span>
        )}
        {changed && (
          <Button
            size="sm"
            variant="secondary"
            aria-label={`Diff of the folder ${row.folder.path}`}
            onClick={() =>
              send({ _tag: 'FolderDiffOpened', path: row.folder.path })
            }
          >
            Diff
          </Button>
        )}
      </div>
    </ListItem>
  );
}

function File(self: Self & { readonly row: FileRow }) {
  const { send, model, row } = self;
  const { leaf, state } = row;
  const file = leaf.file;
  if (file === null)
    return (
      <ListItem divider="none">
        <div className={cn(rowClass({ press: false }), UNCHANGED)}>
          <span style={indent(row.depth)} className="flex shrink-0">
            <span className="size-4" />
          </span>
          <span className="min-w-0 flex-1 truncate font-mono text-label">
            {leaf.name}
          </span>
        </div>
      </ListItem>
    );
  return (
    <ListItem divider="none">
      <div
        className={cn(
          rowClass({ press: false }),
          ROW,
          model.opened === leaf.path && 'bg-foreground/8',
        )}
      >
        <span style={indent(row.depth)} className="flex shrink-0">
          <Checkbox
            className={CHECK}
            aria-label={`Reviewed ${leaf.path}`}
            checked={state === 'reviewed'}
            onCheckedChange={(checked) =>
              send({
                _tag: 'Marked',
                paths: [leaf.path],
                reviewed: checked === true,
              })
            }
          />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span
            className={cn(
              'truncate font-mono text-label',
              file.status === 'deleted' && 'line-through',
            )}
          >
            {leaf.name}
          </span>
          <Tag state={state} />
        </span>
        <span className="max-sm:hidden">
          <Lines added={file.added} removed={file.removed} />
        </span>
        <Button
          size="sm"
          variant="secondary"
          aria-label={`Diff of ${leaf.path}`}
          onClick={() => send({ _tag: 'FileOpened', path: leaf.path })}
        >
          Diff
        </Button>
      </div>
    </ListItem>
  );
}
