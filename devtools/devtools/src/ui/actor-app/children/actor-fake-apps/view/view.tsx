import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { readOf, runningOf } from '../logic/shared/index.js';
import type { FakeAppsShape } from '../logic/shared/index.js';
import { StartDialog } from './start-dialog.js';

type Self = ViewPropsOf<typeof FakeAppsShape>;

export function Body(self: Self) {
  const { root, model, state, send } = self;
  const read = readOf(self);
  const running = runningOf(self);
  const problem = read._tag === 'Failure' ? read.error.message : model.problem;

  return (
    <div {...root} className="flex flex-col gap-4 pt-5">
      {problem !== null && (
        <p role="alert" className="text-label text-destructive">
          {problem}
        </p>
      )}
      {state._tag === 'Failed' && (
        <Failure
          state={state}
          onRetry={() => send({ _tag: 'FolderChosen', folder: state.folder })}
          onDismiss={() => send({ _tag: 'Dismissed' })}
        />
      )}
      {read._tag === 'Pending' ? (
        <Loading />
      ) : running.length === 0 && state._tag !== 'Building' ? (
        state._tag === 'Failed' ? null : (
          <Empty>
            <EmptyTitle>No Fake App is running</EmptyTitle>
            <EmptyDescription>
              Start one from its folder, and it is listed here until you stop
              it.
            </EmptyDescription>
          </Empty>
        )
      ) : (
        <List aria-label="Fake Apps">
          {state._tag === 'Building' && (
            <ListItem>
              <div className={rowClass({ lines: 2, press: false })}>
                <ListText>
                  <ListTitle>Building…</ListTitle>
                  <ListCaption>{state.line || state.folder}</ListCaption>
                </ListText>
                <Button
                  size="sm"
                  variant="quiet"
                  onClick={() => send({ _tag: 'Dismissed' })}
                >
                  Cancel
                </Button>
              </div>
            </ListItem>
          )}
          {running.map(({ id, name, folder, url }) => (
            <ListItem key={id}>
              <div className={rowClass({ lines: 2, press: false })}>
                <ListText>
                  <ListTitle>{name}</ListTitle>
                  <ListCaption>{folder}</ListCaption>
                </ListText>
                <Button
                  size="sm"
                  variant="quiet"
                  disabled={model.stopping.includes(folder)}
                  aria-label={`Stop ${name}`}
                  onClick={() => send({ _tag: 'StopAsked', folder })}
                >
                  {model.stopping.includes(folder) ? 'Stopping…' : 'Stop'}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={`Open ${name} in a new tab`}
                  render={<a href={url} target="_blank" rel="noreferrer" />}
                >
                  Open
                </Button>
              </div>
            </ListItem>
          ))}
        </List>
      )}
      <StartDialog
        open={state._tag === 'Choosing'}
        onDismiss={() => send({ _tag: 'Dismissed' })}
        onChoose={(folder) => send({ _tag: 'FolderChosen', folder })}
      />
    </div>
  );
}

function Failure({
  state,
  onRetry,
  onDismiss,
}: {
  readonly state: Extract<Self['state'], { readonly _tag: 'Failed' }>;
  readonly onRetry: () => void;
  readonly onDismiss: () => void;
}) {
  return (
    <section
      role="alert"
      className="flex flex-col gap-3 rounded-card border border-border p-4"
    >
      <div className="min-w-0">
        <h2 className="text-control">Couldn’t start it</h2>
        <p className="truncate text-caption text-muted-foreground">
          {state.folder}
        </p>
      </div>
      <pre className="max-h-72 overflow-auto text-caption whitespace-pre-wrap text-destructive">
        {state.message}
      </pre>
      <div className="flex gap-2">
        <Button size="sm" onClick={onRetry}>
          Try again
        </Button>
        <Button size="sm" variant="quiet" onClick={onDismiss}>
          Dismiss
        </Button>
      </div>
    </section>
  );
}

function Loading() {
  return (
    <List aria-label="Fake Apps">
      {[0, 1].map((key) => (
        <ListItem key={key}>
          <div className={rowClass({ lines: 2, press: false })}>
            <ListText>
              <Skeleton className="h-4 w-32" />
              <Skeleton className="mt-1 h-3 w-56" />
            </ListText>
          </div>
        </ListItem>
      ))}
    </List>
  );
}
