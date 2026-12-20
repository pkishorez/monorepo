import { FileSearchIcon, SearchIcon } from 'lucide-react';
import { useShortcut } from '@kestack/web-platform/ui/blocks/page';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  Input,
  InputClear,
  InputGroup,
} from '@kestack/web-platform/ui/components/input';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { useLarge } from '@kestack/web-platform/ui/foundations';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { TreeShape } from '../shape.js';
import { emptyOf, failureOf, loadingOf, rowsIn } from '../shared/index.js';
import { Row } from './row.js';

type Self = ViewPropsOf<typeof TreeShape>;

const SKELETON = [0, 1, 2, 2, 2, 1, 2, 2, 1, 0, 1, 1, 0];

export function Body(self: Self) {
  const { root, model, send } = self;
  const failure = failureOf(self);
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 px-2 py-2">
        <InputGroup className="min-w-0 flex-1">
          <SearchIcon aria-hidden />
          <Input
            type="search"
            aria-label="Filter files"
            placeholder="Filter files"
            value={model.filter}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            onValueChange={(filter: string) =>
              send({ _tag: 'FilterChanged', filter })
            }
          />
          <InputClear aria-label="Clear the filter" />
        </InputGroup>
        <Button
          size="sm"
          variant={model.hideReviewed ? 'secondary' : 'quiet'}
          aria-pressed={model.hideReviewed}
          onClick={() =>
            send({ _tag: 'HideReviewedChosen', hidden: !model.hideReviewed })
          }
        >
          Hide reviewed
        </Button>
      </div>
      {failure?.kept === true && (
        <div className="px-2 pb-2">
          <StaleBanner variant="failed">
            {failure.message} This is what it said last.
          </StaleBanner>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-8">
        {loadingOf(self) ? (
          <Loading />
        ) : failure !== null && !failure.kept ? (
          <Nothing title="Can’t read the changes">{failure.message}</Nothing>
        ) : emptyOf(self) ? (
          <Nothing title="No changes">
            Nothing differs here. Choose another source on the Project.
          </Nothing>
        ) : (
          <Rows {...self} />
        )}
      </div>
    </div>
  );
}

function Rows(self: Self) {
  const { props, model, send } = self;
  const rows = rowsIn(self);
  const swipe = !useLarge();
  const selected = rows.find((row) => row.path === model.selected);
  useShortcut(
    'ArrowRight',
    () =>
      selected?.kind === 'folder' &&
      send({ _tag: 'FolderToggled', path: selected.path, open: true }),
    selected?.kind === 'folder',
  );
  useShortcut(
    'ArrowLeft',
    () =>
      selected?.kind === 'folder' &&
      send({ _tag: 'FolderToggled', path: selected.path, open: false }),
    selected?.kind === 'folder',
  );
  useShortcut(
    'Enter',
    () =>
      selected === undefined
        ? undefined
        : selected.kind === 'folder'
          ? selected.total > 0 &&
            send({ _tag: 'ReviewChosen', path: selected.path })
          : send({ _tag: 'FileChosen', path: selected.path }),
    selected !== undefined,
  );
  if (rows.length === 0)
    return (
      <p className="px-4 py-6 text-caption text-muted-foreground">
        No file matches.
      </p>
    );
  return (
    <div role="tree" aria-label="Changed files">
      {rows.map((row) => (
        <Row
          key={row.path}
          kind={row.kind}
          path={row.path}
          name={row.name}
          depth={row.depth}
          colour={row.colour}
          open={row.kind === 'folder' && row.open}
          done={row.kind === 'folder' ? row.done : 0}
          total={row.kind === 'folder' ? row.total : 0}
          state={row.kind === 'file' ? row.state : null}
          opened={props.opened === row.path}
          selected={model.selected === row.path}
          swipe={swipe}
          send={send}
        />
      ))}
    </div>
  );
}

function Loading() {
  return (
    <div aria-busy aria-label="Loading the files" className="flex flex-col">
      {SKELETON.map((depth, at) => (
        <div
          key={at}
          className="flex h-6 items-center gap-1.5 pr-2 pl-1 pointer-coarse:h-9"
        >
          <span style={{ width: depth * 12 + 16 }} className="shrink-0" />
          <Skeleton
            className="h-3"
            style={{ width: `${30 + ((at * 37) % 40)}%` }}
          />
        </div>
      ))}
    </div>
  );
}

function Nothing({
  title,
  children,
}: {
  readonly title: string;
  readonly children: string;
}) {
  return (
    <Empty>
      <EmptyIcon>
        <FileSearchIcon />
      </EmptyIcon>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>{children}</EmptyDescription>
    </Empty>
  );
}
