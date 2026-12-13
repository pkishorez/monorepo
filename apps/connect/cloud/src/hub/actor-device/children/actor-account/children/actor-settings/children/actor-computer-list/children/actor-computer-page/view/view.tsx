import { CloudOffIcon, PlusIcon, SparklesIcon, XIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { ListSection } from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  appsOf,
  type ComputerPageShape,
  pageOf,
} from '../logic/shared/index.ts';
import {
  ConnectCommand,
  Failure,
} from '../../../../../../../view/shared/index.ts';
import { COLUMN_CLASS } from '../../../../../view/shared/index.ts';
import { Agents } from './agents.tsx';
import { Apps } from './apps.tsx';
import { Keys } from './keys.tsx';
import { Models } from './models.tsx';
import { RowsSkeleton } from './rows-skeleton.tsx';

type Self = ViewPropsOf<typeof ComputerPageShape>;

function Note({
  title,
  children,
}: {
  readonly title: string;
  readonly children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-muted/60 p-4">
      <p className="text-bar text-pretty">{title}</p>
      {children}
    </div>
  );
}

function Away({
  text,
  checking,
  onCheck,
}: {
  readonly text: string;
  readonly checking: boolean;
  readonly onCheck: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-surface bg-muted/60 py-1.5 pr-1.5 pl-3">
      <CloudOffIcon
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground"
      />
      <p className="min-w-0 flex-1 text-caption text-pretty text-muted-foreground">
        {text}
      </p>
      <Button variant="quiet" size="sm" disabled={checking} onClick={onCheck}>
        {checking ? 'Checking…' : 'Check again'}
      </Button>
    </div>
  );
}

function AddLater() {
  return (
    <Button variant="quiet" size="sm" disabled>
      <PlusIcon aria-hidden />
      Add
    </Button>
  );
}

function Banner({
  found,
  onTurnOn,
  onDismiss,
}: {
  readonly found: ReadonlyArray<string>;
  readonly onTurnOn: () => void;
  readonly onDismiss: () => void;
}) {
  return (
    <div className="flex animate-arrive items-start gap-3 rounded-xl bg-muted/60 py-2 pr-1 pl-3 motion-reduce:animate-none">
      <SparklesIcon
        aria-hidden
        className="mt-2 size-4 shrink-0 text-muted-foreground"
      />
      <p className="min-w-0 flex-1 py-1.5 text-label text-pretty">
        {`Found ${found.join(', ')}, signed in and ready. Turn ${found.length === 1 ? 'it' : 'them'} on for apps?`}
      </p>
      <Button size="sm" onClick={onTurnOn}>
        Turn on
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Not now"
        onClick={onDismiss}
      >
        <XIcon aria-hidden />
      </Button>
    </div>
  );
}

function Setup({ self }: { readonly self: Self }) {
  const page = pageOf(self);
  const { send } = self;
  switch (page._tag) {
    case 'Gone':
      return <Note title="This Computer is no longer on your Account." />;
    case 'Offline':
      return (
        <Note title={`${page.name} is offline`}>
          <p className="flex items-center gap-2 text-caption text-pretty text-muted-foreground">
            <CloudOffIcon aria-hidden className="size-4 shrink-0" />
            Its agents, models and keys show here when it is back.
          </p>
        </Note>
      );
    case 'TooOld':
      return (
        <Note title={`Update ke-connect on ${page.name} to use agents`}>
          <p className="text-caption text-pretty text-muted-foreground">
            Run this on {page.name}; it updates in place.
          </p>
          <ConnectCommand />
          <Button
            variant="secondary"
            className="self-start"
            onClick={() => send({ _tag: 'Retried' })}
          >
            Check again
          </Button>
        </Note>
      );
    case 'Unreachable':
      return (
        <Failure
          attempt={`Couldn’t reach ${page.name}.`}
          reason={page.why}
          onRetry={() => send({ _tag: 'Retried' })}
        />
      );
    case 'Ready': {
      const check = () => send({ _tag: 'Retried' });
      const notes =
        page.away !== null || page.failed !== null || page.found.length > 0;
      return (
        <div className="flex flex-col">
          {notes && (
            <div className="mb-6 flex flex-col gap-3">
              {page.away !== null && (
                <Away
                  text={page.away}
                  checking={page.checking}
                  onCheck={check}
                />
              )}
              {page.failed !== null && (
                <Failure
                  attempt={page.failed.attempt}
                  reason={page.failed.why}
                  onDismiss={() => send({ _tag: 'FailureDismissed' })}
                />
              )}
              {page.found.length > 0 && (
                <Banner
                  found={page.found}
                  onTurnOn={() => send({ _tag: 'FoundTurnedOn' })}
                  onDismiss={() => send({ _tag: 'FoundDismissed' })}
                />
              )}
            </div>
          )}
          {page.agents === null ? (
            <ListSection
              title="Agents"
              className="mt-0"
              end={
                <Button variant="quiet" size="sm" disabled>
                  Checking…
                </Button>
              }
            >
              <RowsSkeleton
                rows={4}
                lead
                end="switch"
                label={`Asking ${page.name} for its agents`}
              />
            </ListSection>
          ) : (
            <Agents
              name={page.name}
              agents={page.agents}
              checking={page.checking && page.away === null}
              onTurn={(provider, on) =>
                send({ _tag: 'AgentTurned', provider, on })
              }
              onCheck={check}
            />
          )}
          {page.models === null ? (
            <ListSection title="Models" end={<AddLater />}>
              <RowsSkeleton
                rows={2}
                end="menu"
                label={`Asking ${page.name} for its models`}
              />
            </ListSection>
          ) : (
            <Models
              name={page.name}
              models={page.models}
              options={page.options}
              busy={page.modelsBusy}
              onAdd={(model) => send({ _tag: 'ModelAdded', model })}
              onSort={(models) => send({ _tag: 'ModelsSorted', models })}
              onEffort={(model, effort) =>
                send({ _tag: 'ModelEffortSet', model, effort })
              }
              onRemove={(model) => send({ _tag: 'ModelRemoved', model })}
            />
          )}
          {page.keys === null ? (
            <ListSection title="Keys" end={<AddLater />}>
              <RowsSkeleton
                rows={1}
                end="menu"
                label={`Asking ${page.name} for its keys`}
              />
            </ListSection>
          ) : (
            <Keys
              name={page.name}
              keys={page.keys}
              onSave={(name, value) => send({ _tag: 'KeySaved', name, value })}
              onRemove={(name) => send({ _tag: 'KeyRemoved', name })}
            />
          )}
        </div>
      );
    }
  }
}

export function Body(self: Self) {
  const name = self.props.computer?.name ?? 'This Computer';
  return (
    <div
      className={cn(
        COLUMN_CLASS,
        'flex flex-col pt-3 pb-[calc(2rem+env(safe-area-inset-bottom))]',
      )}
    >
      <Setup self={self} />
      <Apps name={name} apps={appsOf(self)} />
    </div>
  );
}
