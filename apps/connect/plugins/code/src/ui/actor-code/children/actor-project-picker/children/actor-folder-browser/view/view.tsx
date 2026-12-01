import type { FormEvent } from 'react';
import {
  ArrowUpIcon,
  ChevronLeftIcon,
  FolderIcon,
  FolderPlusIcon,
} from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Input } from '@kestack/web-platform/ui/components/input';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  canOpen,
  childPathOf,
  isListing,
  shownPathOf,
  type FolderBrowserShape,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof FolderBrowserShape>;

const NAME = 'name';

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  const listing = model.listing;
  const shown = shownPathOf(self);
  const create = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get(NAME);
    if (typeof name === 'string') send({ _tag: 'CreateAsked', name });
  };
  return (
    <div className="flex flex-col gap-4 pt-2">
      <div className="flex min-w-0 items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Back to Projects"
          onClick={() => send({ _tag: 'BackAsked' })}
        >
          <ChevronLeftIcon aria-hidden />
        </Button>
        <p className="min-w-0 flex-1 truncate text-body" title={shown ?? ''}>
          {shown ?? props.place}
        </p>
      </div>
      <Input
        type="search"
        aria-label="Filter folders"
        placeholder="Filter folders"
        value={model.query}
        onChange={(event) =>
          send({ _tag: 'QueryChanged', query: event.currentTarget.value })
        }
      />
      {isListing(self) ? (
        <div aria-hidden className="flex flex-col gap-3 py-2">
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-2/5" />
        </div>
      ) : model.unlisted !== null && listing === null ? (
        <p role="alert" className="text-body text-pretty text-destructive">
          {model.unlisted}
        </p>
      ) : (
        listing !== null && (
          <List aria-label={`Folders in ${listing.path}`} navigable>
            {listing.parent !== null && (
              <ListItem>
                <button
                  type="button"
                  {...ROW_DATA}
                  className={rowClass()}
                  onClick={() =>
                    listing.parent !== null &&
                    send({ _tag: 'FolderEntered', path: listing.parent })
                  }
                >
                  <ArrowUpIcon aria-hidden className="size-4 shrink-0" />
                  <ListText>
                    <ListTitle>Up</ListTitle>
                  </ListText>
                </button>
              </ListItem>
            )}
            {listing.folders.map((folder) => (
              <ListItem key={folder.name}>
                <button
                  type="button"
                  {...ROW_DATA}
                  className={rowClass()}
                  onClick={() =>
                    send({
                      _tag: 'FolderEntered',
                      path: childPathOf(listing.path, folder.name),
                    })
                  }
                >
                  <FolderIcon aria-hidden className="size-4 shrink-0" />
                  <ListText>
                    <ListTitle>{folder.name}</ListTitle>
                  </ListText>
                </button>
              </ListItem>
            ))}
          </List>
        )
      )}
      {listing !== null && listing.folders.length === 0 && (
        <p className="text-caption text-muted-foreground">
          {model.query === '' ? 'No folders in here.' : 'No folder matches.'}
        </p>
      )}
      {listing?.truncated === true && (
        <p className="text-caption text-muted-foreground">
          Only the first folders show. Filter to find the rest.
        </p>
      )}
      {model.naming ? (
        <form onSubmit={create} className="flex items-center gap-2">
          <Input
            name={NAME}
            aria-label="New folder’s name"
            placeholder="New folder’s name"
            autoFocus
            className="flex-1"
            disabled={model.busy !== 'none'}
          />
          <Button
            variant="ghost"
            onClick={() => send({ _tag: 'NamingClosed' })}
          >
            Cancel
          </Button>
          <Button type="submit" variant="secondary" disabled={!canOpen(self)}>
            Create
          </Button>
        </form>
      ) : (
        <Button
          variant="secondary"
          disabled={!canOpen(self)}
          onClick={() => send({ _tag: 'NamingOpened' })}
          className="self-start"
        >
          <FolderPlusIcon aria-hidden /> Create folder
        </Button>
      )}
      {model.problem !== null && (
        <p role="alert" className="text-body text-pretty text-destructive">
          {model.problem}
        </p>
      )}
      {!props.writable && (
        <p className="text-caption text-muted-foreground">
          {props.place} can’t be reached right now.
        </p>
      )}
      <Button
        disabled={!canOpen(self)}
        onClick={() => send({ _tag: 'OpenAsked' })}
      >
        Open this folder
      </Button>
    </div>
  );
}
